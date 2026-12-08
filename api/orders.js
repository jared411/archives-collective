const crypto = require("crypto");
const { db, isAdmin, send, fail } = require("./_lib");

const STATUSES = ["pending", "confirmed", "completed", "cancelled"];

module.exports = async function handler(req, res) {
  try {
    const sql = db();

    // Shoppers place orders here. Prices and stock are checked on the server, never trusted from the browser.
    if (req.method === "POST") {
      const b = req.body || {};
      const customer_name = String(b.customer_name || "").trim();
      const customer_whatsapp = String(b.customer_whatsapp || "").replace(/\s+/g, "");
      const notes = String(b.notes || "").trim().slice(0, 500) || null;
      if (!customer_name || customer_name.length > 80) return send(res, 400, { error: "Please enter your name." });
      if (!/^\+?\d{9,15}$/.test(customer_whatsapp)) return send(res, 400, { error: "Enter a WhatsApp number, for example 0712345678." });
      const items = Array.isArray(b.items) ? b.items : [];
      if (!items.length || items.length > 30) return send(res, 400, { error: "Your cart is empty." });

      const wanted = new Map();
      for (const it of items) {
        const sizeId = Number(it.size_id);
        const qty = Number(it.quantity);
        if (!Number.isInteger(sizeId) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
          return send(res, 400, { error: "One of the items in your cart is invalid." });
        }
        wanted.set(sizeId, (wanted.get(sizeId) || 0) + qty);
      }

      const ids = [...wanted.keys()];
      const rows = await sql`
        select s.id, s.size, s.stock, p.name, p.price, p.is_active
        from product_sizes s join products p on p.id = s.product_id
        where s.id = any(${ids})`;
      if (rows.length !== ids.length) return send(res, 400, { error: "Some items are no longer available. Please refresh the shop." });

      let total = 0;
      const lines = rows.map((r) => {
        const qty = wanted.get(r.id);
        if (!r.is_active) throw Object.assign(new Error(`${r.name} is no longer available.`), { status: 400 });
        if (qty > r.stock) throw Object.assign(new Error(`Only ${r.stock} left in ${r.name} (${r.size}).`), { status: 400 });
        total += qty * r.price;
        return { size_id: r.id, product_name: r.name, size: r.size, quantity: qty, unit_price: r.price };
      });

      const orderId = crypto.randomUUID();
      await sql.transaction([
        sql`insert into orders (id, customer_name, customer_whatsapp, status, total, notes)
            values (${orderId}, ${customer_name}, ${customer_whatsapp}, 'pending', ${total}, ${notes})`,
        ...lines.map((l) => sql`insert into order_items (order_id, size_id, product_name, size, quantity, unit_price)
            values (${orderId}, ${l.size_id}, ${l.product_name}, ${l.size}, ${l.quantity}, ${l.unit_price})`),
        // The stock check in the table (stock >= 0) cancels the whole order if another buyer took the last piece
        ...lines.map((l) => sql`update product_sizes set stock = stock - ${l.quantity} where id = ${l.size_id}`),
      ]);
      return send(res, 201, { id: orderId, total });
    }

    // Everything below is for the admin only
    if (!isAdmin(req)) return send(res, 401, { error: "Please sign in as admin." });

    if (req.method === "GET") {
      const rows = await sql`
        select o.id, o.customer_name, o.customer_whatsapp, o.status, o.total, o.notes, o.created_at,
               coalesce(json_agg(json_build_object('product_name', i.product_name, 'size', i.size,
                 'quantity', i.quantity, 'unit_price', i.unit_price)) filter (where i.id is not null), '[]') as items
        from orders o left join order_items i on i.order_id = o.id
        group by o.id order by o.created_at desc limit 200`;
      // Completed sales only, for the totals on the dashboard
      const [totals] = await sql`select coalesce(sum(total),0)::int as sales, count(*)::int as completed
        from orders where status = 'completed'`;
      return send(res, 200, { orders: rows, totals });
    }

    if (req.method === "PATCH") {
      const id = String((req.query && req.query.id) || "");
      const status = String((req.body || {}).status || "");
      if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: "Missing order id." });
      if (!STATUSES.includes(status)) return send(res, 400, { error: "Unknown status." });
      const [current] = await sql`select status from orders where id = ${id}`;
      if (!current) return send(res, 404, { error: "Order not found." });
      const restock = status === "cancelled" && current.status !== "cancelled";
      const unrestock = current.status === "cancelled" && status !== "cancelled";
      const queries = [sql`update orders set status = ${status} where id = ${id}`];
      if (restock || unrestock) {
        // Cancelling gives the stock back; reopening an order takes it again
        const items = await sql`select size_id, quantity from order_items where order_id = ${id} and size_id is not null`;
        for (const it of items) {
          const delta = restock ? it.quantity : -it.quantity;
          queries.push(sql`update product_sizes set stock = stock + ${delta} where id = ${it.size_id}`);
        }
      }
      await sql.transaction(queries);
      return send(res, 200, { ok: true });
    }

    return send(res, 405, { error: "Method not allowed" });
  } catch (err) {
    return fail(res, err);
  }
};
