const crypto = require("crypto");
const { db, isAdmin, send, fail } = require("./_lib");

const isHttpsUrl = (u) => !u || /^https:\/\/[^\s]+$/.test(u);

// Checks the product data sent by the admin. Returns a clean object or throws a 400 error.
function cleanProduct(b) {
  const name = String(b.name || "").trim();
  const description = String(b.description || "").trim();
  const price = Number(b.price);
  const image_url = String(b.image_url || "").trim() || null;
  const is_active = b.is_active !== false;
  if (!name || name.length > 120) throw Object.assign(new Error("Enter a product name (up to 120 characters)."), { status: 400 });
  if (!Number.isInteger(price) || price < 0) throw Object.assign(new Error("Price must be a whole number of shillings."), { status: 400 });
  if (!isHttpsUrl(image_url)) throw Object.assign(new Error("The image address must start with https://"), { status: 400 });
  const sizes = Array.isArray(b.sizes) ? b.sizes : [];
  if (!sizes.length) throw Object.assign(new Error("Add at least one size."), { status: 400 });
  const seen = new Set();
  const clean = sizes.map((s) => {
    const size = String(s.size || "").trim();
    const stock = Number(s.stock);
    if (!size || size.length > 20) throw Object.assign(new Error("Each size needs a name."), { status: 400 });
    if (seen.has(size.toLowerCase())) throw Object.assign(new Error("Size names must be different."), { status: 400 });
    seen.add(size.toLowerCase());
    if (!Number.isInteger(stock) || stock < 0) throw Object.assign(new Error("Stock must be a whole number, 0 or more."), { status: 400 });
    return { size, stock };
  });
  return { name, description, price, image_url, is_active, sizes: clean };
}

module.exports = async function handler(req, res) {
  try {
    const sql = db();
    const admin = isAdmin(req);

    if (req.method === "GET") {
      // Shoppers see active products only. The admin can ask for all products.
      const all = admin && req.query && req.query.all === "1";
      const rows = await sql`
        select p.id, p.name, p.description, p.price, p.image_url, p.is_active,
               coalesce(json_agg(json_build_object('id', s.id, 'size', s.size, 'stock', s.stock) order by s.id)
                        filter (where s.id is not null), '[]') as sizes
        from products p
        left join product_sizes s on s.product_id = p.id
        where ${all} or p.is_active
        group by p.id
        order by p.created_at desc`;
      return send(res, 200, { products: rows });
    }

    if (!admin) return send(res, 401, { error: "Please sign in as admin." });

    if (req.method === "POST") {
      const p = cleanProduct(req.body || {});
      const id = crypto.randomUUID();
      await sql.transaction([
        sql`insert into products (id, name, description, price, image_url, is_active)
            values (${id}, ${p.name}, ${p.description}, ${p.price}, ${p.image_url}, ${p.is_active})`,
        ...p.sizes.map((s) => sql`insert into product_sizes (product_id, size, stock) values (${id}, ${s.size}, ${s.stock})`),
      ]);
      return send(res, 201, { id });
    }

    const id = String((req.query && req.query.id) || "");
    if (!/^[0-9a-f-]{36}$/i.test(id)) return send(res, 400, { error: "Missing product id." });

    if (req.method === "PUT") {
      const p = cleanProduct(req.body || {});
      await sql.transaction([
        sql`update products set name=${p.name}, description=${p.description}, price=${p.price},
            image_url=${p.image_url}, is_active=${p.is_active} where id=${id}`,
        sql`delete from product_sizes where product_id=${id}`,
        ...p.sizes.map((s) => sql`insert into product_sizes (product_id, size, stock) values (${id}, ${s.size}, ${s.stock})`),
      ]);
      return send(res, 200, { ok: true });
    }

    if (req.method === "DELETE") {
      await sql`delete from products where id=${id}`;
      return send(res, 200, { ok: true });
    }

    return send(res, 405, { error: "Method not allowed" });
  } catch (err) {
    return fail(res, err);
  }
};
