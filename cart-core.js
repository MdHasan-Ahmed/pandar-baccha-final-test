// Shared cart + stock logic (shob page e). products.js ar config.js er pore load korte hobe.
// Cart = sessionStorage "cart" = key er array (repeat hole quantity).
// Key: "6" (jar color/size nai) ba "6|লাল|M" (id|রঙ|সাইজ).
(function () {
  if (typeof PRODUCTS === "undefined") return;

  const MAX_PER_PRODUCT = 20;
  const BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
  const colorsOf = (p) => (Array.isArray(p.colors) ? p.colors : []);
  const sizesOf = (p) => (Array.isArray(p.sizes) ? p.sizes : []);
  const hasOptions = (p) => colorsOf(p).length > 0 || sizesOf(p).length > 0;

  function keyOf(id, color, size) {
    const p = BY_ID[id];
    if (!p || !hasOptions(p)) return String(id);
    return [id, color || "", size || ""].join("|");
  }
  function parse(key) {
    const [id, color = "", size = ""] = String(key).split("|");
    const p = BY_ID[Number(id)];
    return p ? { key: String(key), id: p.id, p, color, size } : null;
  }
  function valid(key) {
    const k = parse(key);
    if (!k) return false;
    const c = colorsOf(k.p), s = sizesOf(k.p);
    if (c.length && !c.includes(k.color)) return false;
    if (s.length && !s.includes(k.size)) return false;
    return true;
  }

  function read() {
    try {
      const a = JSON.parse(sessionStorage.getItem("cart") || "[]");
      return Array.isArray(a) ? a.map(String).filter(valid) : [];
    } catch (e) { return []; }
  }
  function write(a) {
    try { sessionStorage.setItem("cart", JSON.stringify(a)); } catch (e) {}
  }

  // ---- Stock ----
  // products.js e stock: 10  -> mot 10 ta. Server (Apps Script) theke "sold" ashle: baki = stock - sold.
  let SOLD = {};
  function remaining(p) {
    if (p.stock === false) return 0;
    if (typeof p.stock === "number") return Math.max(0, p.stock - (Number(SOLD[p.id]) || 0));
    return Infinity;
  }
  const isOut = (p) => remaining(p) <= 0;
  const countOf = (id) => read().filter((k) => parse(k).id === id).length;
  const room = (p) => Math.max(0, Math.min(MAX_PER_PRODUCT, remaining(p)) - countOf(p.id));

  function changed() {
    if (window.cartUI) window.cartUI.refresh();
    document.dispatchEvent(new CustomEvent("cart:changed"));
  }
  function add(key, n) {
    const k = parse(key);
    if (!k || !valid(key)) return 0;
    const m = Math.max(0, Math.min(n || 1, room(k.p)));
    if (!m) return 0;
    const cart = read();
    for (let i = 0; i < m; i++) cart.push(String(key));
    write(cart);
    changed();
    return m;
  }
  function remove(key) {
    const cart = read();
    const i = cart.indexOf(String(key));
    if (i > -1) { cart.splice(i, 1); write(cart); changed(); }
  }
  function clear() { write([]); changed(); }

  // Cart er line gulo: [{key, id, p, color, size, qty}]
  function lines() {
    const counts = new Map();
    read().forEach((k) => counts.set(k, (counts.get(k) || 0) + 1));
    return [...counts].map(([key, qty]) => ({ ...parse(key), qty }));
  }
  const label = (l) => [l.color && "রঙ: " + l.color, l.size && "সাইজ: " + l.size].filter(Boolean).join(", ");

  // Server theke sold count anle stock:updated event jabe (config.js e orderEndpoint thakle)
  function loadStock() {
    if (typeof SITE === "undefined" || !SITE.orderEndpoint) return;
    try {
      const c = JSON.parse(sessionStorage.getItem("stockCache") || "null");
      if (c && Date.now() - c.t < 60000) { SOLD = c.sold || {}; return; }
    } catch (e) {}
    fetch(SITE.orderEndpoint + "?action=stock")
      .then((r) => r.json())
      .then((d) => {
        if (!d || !d.ok || !d.sold) return;
        SOLD = d.sold;
        try { sessionStorage.setItem("stockCache", JSON.stringify({ t: Date.now(), sold: SOLD })); } catch (e) {}
        document.dispatchEvent(new CustomEvent("stock:updated"));
      })
      .catch(() => {});
  }

  window.Store = {
    MAX: MAX_PER_PRODUCT, BY_ID, colorsOf, sizesOf, hasOptions,
    keyOf, parse, read, add, remove, clear, lines, label,
    remaining, isOut, room, loadStock
  };
  loadStock();
})();
