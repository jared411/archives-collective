// Archives Collective shop: products and orders come from the API (Neon database).
(function () {
  var WHATSAPP = ["254115015610", "254758336210"];
  var INSTAGRAM = "https://www.instagram.com/archives._collective/";
  var CART_KEY = "ac_cart_v1";
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  var money = function (n) { return "KSh " + Number(n || 0).toLocaleString("en-KE"); };
  function waLink(num, text) { return "https://wa.me/" + num + "?text=" + encodeURIComponent(text); }

  $("ig").href = INSTAGRAM;
  $("wa").innerHTML = WHATSAPP.map(function (n, i) {
    return '<a class="button red" style="display:inline-block;margin:6px 8px 6px 0" target="_blank" rel="noopener" href="' +
      waLink(n, "Hi Archives Collective! I'd like to enquire about your tops.") + '">WhatsApp ' + (i + 1) + ': ' + n.replace(/^254/, "0") + ' ↗</a>';
  }).join("");

  var products = [];
  var cart = [];
  try { cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]"); } catch (e) { cart = []; }
  if (!Array.isArray(cart)) cart = [];
  function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }
  function cartCount() { return cart.reduce(function (n, l) { return n + l.qty; }, 0); }
  function toast(t) { var el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.timer); toast.timer = setTimeout(function () { el.classList.remove("show"); }, 2000); }

  // ---------- Products ----------
  function stockOf(sizeId) {
    for (var i = 0; i < products.length; i++) {
      var s = products[i].sizes.find(function (x) { return x.id === sizeId; });
      if (s) return { size: s, product: products[i] };
    }
    return null;
  }

  function renderProducts() {
    var list = products.filter(function (p) { return p.sizes.some(function (s) { return s.stock > 0; }); });
    if (!list.length) { $("products").innerHTML = '<div class="msg">The next drop is on its way. Follow us on Instagram for new finds.</div>'; return; }
    $("products").innerHTML = list.map(function (p) {
      var qty = p.sizes.reduce(function (s, v) { return s + (+v.stock || 0); }, 0);
      var sizeButtons = p.sizes.map(function (s) {
        var out = s.stock <= 0;
        return '<button type="button" class="size" data-size-id="' + s.id + '"' + (out ? " disabled" : "") + ' aria-pressed="false">' + esc(s.size) + (out ? " ·sold" : "") + "</button>";
      }).join(" ");
      var photo = p.image_url ? '<img loading="lazy" src="' + esc(p.image_url) + '" alt="' + esc(p.name) + '">' : "";
      return '<article class="card" data-product-id="' + esc(p.id) + '"><div class="photo">' + photo +
        '<span class="tag">' + (qty <= 2 ? "LAST PIECES" : "CURATED FIND") + '</span></div>' +
        '<div class="info"><div><h3>' + esc(p.name) + '</h3><p>' + esc(p.description || "A pre-loved find, ready for a new story.") + '</p>' +
        '<div class="sizes" style="margin-top:10px">' + sizeButtons + '</div></div>' +
        '<span class="price">' + (p.price ? money(p.price) : "Ask for price") + '</span></div>' +
        '<div class="cardfoot"><span>' + qty + ' in stock</span><button type="button" class="button add-btn" disabled>Add to cart</button></div></article>';
    }).join("");
  }

  $("products").addEventListener("click", function (e) {
    var card = e.target.closest(".card");
    if (!card) return;
    if (e.target.classList.contains("size") && !e.target.disabled) {
      card.querySelectorAll(".size").forEach(function (b) { b.setAttribute("aria-pressed", b === e.target ? "true" : "false"); b.dataset.picked = b === e.target ? "1" : ""; });
      card.querySelector(".add-btn").disabled = false;
    }
    if (e.target.classList.contains("add-btn")) {
      var picked = card.querySelector(".size[data-picked='1']");
      if (!picked) return toast("Choose a size first");
      addToCart(Number(picked.dataset.sizeId));
    }
  });

  function addToCart(sizeId) {
    var hit = stockOf(sizeId);
    if (!hit) return;
    var line = cart.find(function (l) { return l.sizeId === sizeId; });
    var have = line ? line.qty : 0;
    if (have >= hit.size.stock) return toast("No more of that size left");
    if (line) line.qty += 1;
    else cart.push({ sizeId: sizeId, name: hit.product.name, size: hit.size.size, price: hit.product.price, qty: 1 });
    saveCart(); renderCart(); toast(hit.product.name + " (" + hit.size.size + ") added");
  }

  // ---------- Cart ----------
  function renderCart() {
    $("cart-count").textContent = cartCount();
    cart = cart.filter(function (l) { return stockOf(l.sizeId); });
    if (!cart.length) {
      $("cart-lines").innerHTML = '<p class="muted">Your cart is empty. Pick a size on any top and add it.</p>';
      $("cart-total").textContent = money(0);
      $("cart-form").classList.add("hidden");
      return;
    }
    $("cart-form").classList.remove("hidden");
    $("cart-lines").innerHTML = cart.map(function (l) {
      return '<div class="cart-line"><div><strong>' + esc(l.name) + '</strong><br><small>' + esc(l.size) + ' · ' + money(l.price) + '</small></div>' +
        '<div class="qty"><button type="button" data-dec="' + l.sizeId + '" aria-label="Less">−</button><span>' + l.qty + '</span>' +
        '<button type="button" data-inc="' + l.sizeId + '" aria-label="More">+</button><button type="button" data-remove="' + l.sizeId + '">Remove</button></div></div>';
    }).join("");
    var total = cart.reduce(function (s, l) { return s + l.qty * (l.price || 0); }, 0);
    $("cart-total").textContent = money(total);
  }

  $("cart-lines").addEventListener("click", function (e) {
    var t = e.target, id = 0;
    if (t.dataset.inc) { id = Number(t.dataset.inc); var hit = stockOf(id); var l = cart.find(function (x) { return x.sizeId === id; }); if (l && hit && l.qty < hit.size.stock) l.qty++; }
    else if (t.dataset.dec) { id = Number(t.dataset.dec); var l2 = cart.find(function (x) { return x.sizeId === id; }); if (l2) l2.qty--; cart = cart.filter(function (x) { return x.qty > 0; }); }
    else if (t.dataset.remove) { id = Number(t.dataset.remove); cart = cart.filter(function (x) { return x.sizeId !== id; }); }
    else return;
    saveCart(); renderCart();
  });

  $("cart-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    var btn = $("cart-submit"), msg = $("cart-msg");
    var body = {
      customer_name: $("c-name").value.trim(),
      customer_whatsapp: $("c-phone").value.trim(),
      notes: $("c-notes").value.trim(),
      items: cart.map(function (l) { return { size_id: l.sizeId, quantity: l.qty }; })
    };
    msg.className = "msg"; msg.textContent = "";
    btn.disabled = true;
    try {
      var res = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) throw new Error(data.error || "Could not place your order. Please try again.");
      var lines = cart.map(function (l) { return "- " + l.qty + " x " + l.name + " (" + l.size + ")"; });
      var text = "Hello Archives Collective, I've placed an order (ref " + String(data.id).slice(0, 8) + "):\n" + lines.join("\n") + "\nTotal: " + money(data.total) + "\nName: " + body.customer_name;
      cart = []; saveCart(); $("cart-form").reset(); renderCart();
      await loadProducts();
      msg.className = "msg ok";
      msg.innerHTML = "Thank you! Your order is in. Tap below to confirm it with us on WhatsApp.<br><br>" +
        '<a class="button red" target="_blank" rel="noopener" href="' + waLink(WHATSAPP[0], text) + '">Confirm on WhatsApp ↗</a>';
    } catch (err) {
      msg.className = "msg err";
      msg.textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  });

  async function loadProducts() {
    try {
      var res = await fetch("/api/products", { cache: "no-cache" });
      if (!res.ok) throw new Error("bad response");
      var data = await res.json();
      products = (data.products || []).map(function (p) {
        return { id: p.id, name: p.name, description: p.description, price: Number(p.price), image_url: p.image_url, sizes: p.sizes || [] };
      });
      renderProducts(); renderCart();
    } catch (e) {
      $("products").innerHTML = '<div class="msg">The collection is being updated. Message us on WhatsApp for available tops.</div>';
    }
  }

  $("cart-open").addEventListener("click", function () { $("cart").scrollIntoView({ behavior: "smooth" }); });
  loadProducts();
  renderCart();
})();
