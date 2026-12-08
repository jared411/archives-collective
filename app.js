// Archives prototype: products come from products.json (no database).
(function () {
  var WHATSAPP = ["254115015610", "254758336210"];
  var INSTAGRAM = "https://www.instagram.com/archives._collective/";
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function waLink(num, text) { return "https://wa.me/" + num + "?text=" + encodeURIComponent(text); }

  $("ig").href = INSTAGRAM;
  $("wa").innerHTML = WHATSAPP.map(function (n, i) {
    return '<a class="button red" style="display:inline-block;margin:6px 8px 6px 0" target="_blank" rel="noopener" href="' +
      waLink(n, "Hi Archives Collective! I'd like to enquire about your tops.") + '">WhatsApp ' + (i + 1) + ': ' + n.replace(/^254/, "0") + ' ↗</a>';
  }).join("");

  fetch("products.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (data) {
    var list = (data.products || []).filter(function (p) { return p.active !== false && p.sizes.some(function (s) { return s.stock > 0; }); });
    if (!list.length) { $("products").innerHTML = '<div class="msg">The next drop is on its way. Follow us on Instagram for new finds.</div>'; return; }
    $("products").innerHTML = list.map(function (p) {
      var qty = p.sizes.reduce(function (s, v) { return s + (+v.stock || 0); }, 0);
      var sizes = p.sizes.filter(function (v) { return v.stock > 0; }).map(function (v) { return v.size; }).join(", ");
      var msg = "Hi Archives Collective! I'm interested in " + p.name + ". Please confirm price and available sizes (" + sizes + ").";
      var links = WHATSAPP.map(function (n, i) { return '<a target="_blank" rel="noopener" href="' + waLink(n, msg) + '">WhatsApp ' + (i + 1) + ' ↗</a>'; }).join(" ");
      var photo = p.image ? '<img loading="lazy" src="' + esc(p.image) + '" alt="' + esc(p.name) + '">' : "";
      return '<article class="card"><div class="photo">' + photo + '<span class="tag">' + (qty <= 2 ? "LAST PIECES" : "CURATED FIND") + '</span></div>' +
        '<div class="info"><div><h3>' + esc(p.name) + '</h3><p>' + esc(p.description || "A pre-loved find, ready for a new story.") + '</p><p style="margin-top:7px">Sizes: ' + esc(sizes) + '</p></div>' +
        '<span class="price">' + (+p.price ? data.currency + " " + (+p.price).toLocaleString("en-KE") : "Ask for price") + '</span></div>' +
        '<div class="cardfoot"><span>' + qty + ' in stock</span><div>' + links + '</div></div></article>';
    }).join("");
  }).catch(function () {
    $("products").innerHTML = '<div class="msg">The collection is being updated. Message us on WhatsApp for available tops.</div>';
  });
})();
