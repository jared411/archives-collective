// Archives Collective admin: sign in, products (add, edit, hide, delete), orders and sales totals.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var money = function (n) { return "KSh " + Number(n || 0).toLocaleString("en-KE"); };
  var products = [];

  // "Show / Hide" button on password boxes
  document.querySelectorAll('input[type="password"]').forEach(function (inp) {
    var wrap = document.createElement("div"); wrap.style.position = "relative";
    inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp); inp.style.paddingRight = "62px";
    var b = document.createElement("button"); b.type = "button"; b.textContent = "Show";
    b.style.cssText = "position:absolute;right:6px;top:50%;transform:translateY(-50%);background:none;border:0;color:#b8862b;font:700 12px sans-serif;cursor:pointer;padding:6px 8px;width:auto";
    b.onclick = function () { var show = inp.type === "password"; inp.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show"; };
    wrap.appendChild(b);
  });

  function notice(text, bad) { var m = $("msg"); m.textContent = text; m.className = "notice" + (bad ? " err" : ""); window.scrollTo(0, 0); }
  async function api(path, opts) {
    var res = await fetch(path, Object.assign({ headers: { "Content-Type": "application/json" } }, opts || {}));
    var data = await res.json().catch(function () { return {}; });
    if (res.status === 401) { showLogin(); throw new Error("Please sign in again."); }
    if (!res.ok) throw new Error(data.error || "Something went wrong.");
    return data;
  }

  function showLogin() { $("login").classList.remove("hidden"); $("app").classList.add("hidden"); $("logout").classList.add("hidden"); $("who").textContent = ""; }
  function showApp() { $("login").classList.add("hidden"); $("app").classList.remove("hidden"); $("logout").classList.remove("hidden"); }

  $("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var m = $("loginMsg"); m.classList.add("hidden");
    try {
      await api("/api/login", { method: "POST", body: JSON.stringify({ password: $("password").value }) });
      $("password").value = "";
      await boot();
    } catch (err) { m.textContent = err.message; m.className = "notice err"; }
  });
  $("logout").addEventListener("click", async function () { await fetch("/api/logout", { method: "POST" }); location.reload(); });

  async function boot() {
    try { await api("/api/me"); } catch (e) { showLogin(); return; }
    showApp(); $("who").textContent = "Signed in";
    await refresh();
  }

  async function refresh() { await loadProducts(); await loadOrders(); }

  // ---------- Products ----------
  async function loadProducts() {
    var data = await api("/api/products?all=1");
    products = data.products || [];
    $("products").innerHTML = products.map(function (p) {
      var stock = p.sizes.reduce(function (s, v) { return s + (+v.stock || 0); }, 0);
      var sizes = p.sizes.map(function (v) { return esc(v.size) + ": " + v.stock; }).join(" · ");
      return '<tr><td>' + (p.image_url ? '<img class="thumb" src="' + esc(p.image_url) + '" alt="">' : "—") + '</td>' +
        '<td><b>' + esc(p.name) + '</b><br><small>' + sizes + '</small></td><td>' + money(p.price) + '</td>' +
        '<td>' + (p.is_active ? "Shown" : "Hidden") + '<br><small>' + stock + ' in stock</small></td>' +
        '<td><button class="btn ghost" data-edit="' + p.id + '" type="button">Edit</button> <button class="btn red" data-del="' + p.id + '" type="button">Delete</button></td></tr>';
    }).join("") || '<tr><td colspan="5">No products yet. Tap “Add product”.</td></tr>';
    $("nproducts").textContent = products.filter(function (p) { return p.is_active; }).length;
    $("nstock").textContent = products.reduce(function (s, p) { return s + p.sizes.reduce(function (a, v) { return a + (+v.stock || 0); }, 0); }, 0);
  }

  function sizeRow(size, stock) {
    var d = document.createElement("div"); d.className = "row";
    d.innerHTML = '<div class="field"><label>Size</label><input class="sz" required maxlength="20" value="' + esc(size || "") + '"></div>' +
      '<div class="field"><label>Stock</label><input class="sq" type="number" min="0" step="1" required value="' + (stock == null ? 1 : stock) + '"></div>' +
      '<button class="btn red" type="button">×</button>';
    d.querySelector("button").onclick = function () { d.remove(); };
    $("sizes").appendChild(d);
  }

  function openForm(p) {
    $("pf").reset(); $("pid").value = p ? p.id : ""; $("sizes").innerHTML = "";
    $("name").value = p ? p.name : ""; $("desc").value = p ? (p.description || "") : "";
    $("price").value = p ? p.price : ""; $("image").value = p ? (p.image_url || "") : "";
    $("active").value = p ? String(p.is_active) : "true";
    if (p && p.sizes.length) p.sizes.forEach(function (v) { sizeRow(v.size, v.stock); }); else sizeRow("", 1);
    $("pf").classList.remove("hidden"); $("pf").scrollIntoView({ behavior: "smooth" });
  }

  $("new").addEventListener("click", function () { openForm(null); });
  $("cancel").addEventListener("click", function () { $("pf").classList.add("hidden"); });
  $("addsize").addEventListener("click", function () { sizeRow("", 1); });
  $("products").addEventListener("click", async function (e) {
    var t = e.target;
    if (t.dataset.edit) openForm(products.find(function (p) { return p.id === t.dataset.edit; }));
    if (t.dataset.del) {
      var p = products.find(function (x) { return x.id === t.dataset.del; });
      if (!confirm("Delete " + p.name + "? This cannot be undone.")) return;
      try { await api("/api/products?id=" + p.id, { method: "DELETE" }); notice("Product deleted."); await refresh(); }
      catch (err) { notice(err.message, true); }
    }
  });

  $("pf").addEventListener("submit", async function (e) {
    e.preventDefault();
    var sizes = [].slice.call(document.querySelectorAll("#sizes .row")).map(function (r) {
      return { size: r.querySelector(".sz").value.trim(), stock: Number(r.querySelector(".sq").value) };
    });
    var payload = { name: $("name").value.trim(), description: $("desc").value.trim(), price: Number($("price").value),
      image_url: $("image").value.trim(), is_active: $("active").value === "true", sizes: sizes };
    var id = $("pid").value;
    try {
      await api(id ? "/api/products?id=" + id : "/api/products", { method: id ? "PUT" : "POST", body: JSON.stringify(payload) });
      $("pf").classList.add("hidden");
      notice("Product saved.");
      await refresh();
    } catch (err) { notice(err.message, true); }
  });

  // ---------- Orders ----------
  async function loadOrders() {
    var data = await api("/api/orders");
    var statuses = ["pending", "confirmed", "completed", "cancelled"];
    $("orders").innerHTML = (data.orders || []).map(function (o) {
      var items = (o.items || []).map(function (i) { return esc(i.product_name) + " " + esc(i.size) + " ×" + i.quantity; }).join(", ");
      return '<tr><td>' + new Date(o.created_at).toLocaleDateString("en-KE") + '</td>' +
        '<td><b>' + esc(o.customer_name) + '</b><br><small>' + esc(o.customer_whatsapp) + '</small></td>' +
        '<td><small>' + items + '</small></td><td>' + money(o.total) + '</td>' +
        '<td><select data-status="' + o.id + '">' + statuses.map(function (s) { return '<option' + (o.status === s ? " selected" : "") + '>' + s + '</option>'; }).join("") + '</select></td></tr>';
    }).join("") || '<tr><td colspan="5">No orders yet.</td></tr>';
    $("nsales").textContent = money(data.totals ? data.totals.sales : 0);
  }

  $("orders").addEventListener("change", async function (e) {
    var id = e.target.dataset.status;
    if (!id) return;
    try {
      await api("/api/orders?id=" + id, { method: "PATCH", body: JSON.stringify({ status: e.target.value }) });
      notice("Order updated. Stock is adjusted automatically when an order is cancelled or reopened.");
      await refresh();
    } catch (err) { notice(err.message, true); }
  });

  document.querySelectorAll("[data-tab]").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll("[data-tab]").forEach(function (x) { x.className = "btn " + (x === b ? "dark" : "ghost"); });
      $("tab-products").classList.toggle("hidden", b.dataset.tab !== "products");
      $("tab-orders").classList.toggle("hidden", b.dataset.tab !== "orders");
    });
  });

  boot();
})();
