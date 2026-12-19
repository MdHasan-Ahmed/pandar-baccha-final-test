// Shared cart + stock logic (shob page e). products.js ar config.js er pore load korte hobe.
// Cart = sessionStorage "cart" = key er array (repeat hole quantity).
// Key: "6" (jar color/size nai) ba "6|লাল|M" (id|রঙ|সাইজ).
// Combo key: "6~c3.1" = product 6, combo number 3, set number 1 (ekta combo er 2-6 ta product, prottek ta alada line, shobar ek-i set number).
// Option-wala product combo te thakle: "6~c3.1|লাল|M" (rong/size cart ba checkout e bachai hoy; bachar age khali "6~c3.1" ba "6||" thake = "pending").
// Combo dam shudhu tokhon-i lage jokhon set er shob product cart e ache. Ekta bad dile combo batil, baki gulo regular dam e (remove() dekho).
(function () {
  if (typeof PRODUCTS === "undefined") return;

  const MAX_PER_PRODUCT = 20;
  const BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
  const colorsOf = (p) => (Array.isArray(p.colors) ? p.colors : []);
  const sizesOf = (p) => (Array.isArray(p.sizes) ? p.sizes : []);
  const hasOptions = (p) => colorsOf(p).length > 0 || sizesOf(p).length > 0;
  // Variants tab (Sheet) theke: p.variants = [{color, size, stock}]. Thakle prottek rong x size er alada stock.
  const variantsOf = (p) => (Array.isArray(p.variants) ? p.variants : []);
  const hasVariants = (p) => variantsOf(p).length > 0;

  function keyOf(id, color, size) {
    const p = BY_ID[id];
    if (!p || !hasOptions(p)) return String(id);
    return [id, color || "", size || ""].join("|");
  }
  function parse(key) {
    const cm = String(key).match(/^(\d+)~c(\d+)\.(\d+)(?:\|([^|]*)\|([^|]*))?$/);
    if (cm) {
      const cp = BY_ID[Number(cm[1])];
      return cp ? { key: String(key), id: cp.id, p: cp, color: cm[4] || "", size: cm[5] || "", combo: { no: Number(cm[2]), set: Number(cm[3]) } } : null;
    }
    const [id, color = "", size = ""] = String(key).split("|");
    const p = BY_ID[Number(id)];
    return p ? { key: String(key), id: p.id, p, color, size, combo: null } : null;
  }
  function valid(key) {
    const k = parse(key);
    if (!k) return false;
    const c = colorsOf(k.p), s = sizesOf(k.p);
    // khali = ekhono bachai hoyni (pending). Bachle list er moddhe thakte hobe. Product e option na thakle kichu thakbe na.
    if (k.color ? !c.includes(k.color) : false) return false;
    if (k.size ? !s.includes(k.size) : false) return false;
    return true;
  }
  const comboKey = (id, no, set, color, size) => id + "~c" + no + "." + set + (color || size ? "|" + (color || "") + "|" + (size || "") : "");
  const inSet = (k, no, set) => { const x = parse(k); return !!(x && x.combo && x.combo.no === no && x.combo.set === set); };
  // set er shob line theke combo tag fele regular key (option soho) kore dei
  function stripSet(cart, no, set) {
    for (let j = 0; j < cart.length; j++) if (inSet(cart[j], no, set)) { const x = parse(cart[j]); cart[j] = keyOf(x.id, x.color, x.size); }
  }
  // Je line e rong/size bachte hobe kintu bachai hoyni
  const needsOption = (l) => (colorsOf(l.p).length > 0 && !l.color) || (sizesOf(l.p).length > 0 && !l.size);
  const pending = () => lines().filter(needsOption);
  // Ekta unit er option bodlai (combo line hole combo tag thake). Return: 1 holo, 0 hoyni
  function setOption(key, color, size) {
    const cart = read(), i = cart.indexOf(String(key));
    const k = parse(key);
    if (i < 0 || !k) return 0;
    color = color || ""; size = size || "";
    if (color && !colorsOf(k.p).includes(color)) return 0;
    if (size && !sizesOf(k.p).includes(size)) return 0;
    if (hasVariants(k.p) && selDone(k.p, color, size) && vRemaining(k.p, color, size) <= 0) return 0;   // ei rong x size er stock nai
    cart[i] = k.combo ? comboKey(k.id, k.combo.no, k.combo.set, color, size) : keyOf(k.id, color, size);
    write(cart); changed();
    return 1;
  }
  const escA = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // Rong/size dropdown (combo line ba ekhono na-bachha line e). Onno line e khali string.
  function optionSelects(l) {
    const c = colorsOf(l.p), s = sizesOf(l.p);
    if (!c.length && !s.length) return "";
    if (!l.combo && !needsOption(l)) return "";
    const sel = (kind, arr, cur, ph) => !arr.length ? "" :
      `<select class="opt-sel${cur ? "" : " need"}" data-opt="${kind}" data-key="${escA(l.key)}" aria-label="${ph}"><option value="">${ph}</option>${arr.map((v) => { const o = v !== cur && optionOut(l.p, kind, v, l); return `<option value="${escA(v)}"${v === cur ? " selected" : ""}${o ? " disabled" : ""}>${escA(v)}${o ? " (স্টক শেষ)" : ""}</option>`; }).join("")}</select>`;
    return `<div class="opt-row">${sel("color", c, l.color, "রঙ বাছুন")}${sel("size", s, l.size, "সাইজ বাছুন")}</div>`;
  }
  // dropdown bodlale eta call koro (change event e)
  function applyOption(selectEl) {
    const row = selectEl.closest(".opt-row"); if (!row) return 0;
    const val = (kind) => { const e = row.querySelector('[data-opt="' + kind + '"]'); return e ? e.value : ""; };
    return setOption(selectEl.dataset.key, val("color"), val("size"));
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
  // ---- Variant stock (rong x size) ----
  // SOLD e "id|rong|size" key e alada bikri count ashe. Variants e na thaka combination = stock nai.
  const countOfV = (id, c, s) => read().filter((k) => { const x = parse(k); return x && x.id === id && x.color === (c || "") && x.size === (s || ""); }).length;
  const selDone = (p, c, s) => (!colorsOf(p).length || !!c) && (!sizesOf(p).length || !!s);
  function vRemaining(p, color, size) {
    const v = variantsOf(p).find((x) => x.color === (color || "") && x.size === (size || ""));
    if (!v) return 0;
    return Math.max(0, v.stock - (Number(SOLD[p.id + "|" + v.color + "|" + v.size]) || 0));
  }
  // Rong/size bachai hoye gele oi combination er baki, noile product er mot baki
  function remainingFor(p, color, size) {
    if (hasVariants(p) && selDone(p, color, size)) return vRemaining(p, color, size);
    return remaining(p);
  }
  // Ekta rong ba size button ki disable hobe? (cur = ekhon ja bachai ache {color, size}). Onno option bachai thakle shei onujayi.
  function optionOut(p, kind, value, cur) {
    if (!hasVariants(p)) return false;
    const other = kind === "color" ? "size" : "color", ov = (cur && cur[other]) || "";
    return !variantsOf(p).some((v) => v[kind] === value && (!ov || v[other] === ov) && vRemaining(p, v.color, v.size) > 0);
  }
  function room(p, color, size) {
    let r = Math.max(0, Math.min(MAX_PER_PRODUCT, remaining(p)) - countOf(p.id));
    if (hasVariants(p) && selDone(p, color, size)) r = Math.min(r, Math.max(0, vRemaining(p, color, size) - countOfV(p.id, color, size)));
    return r;
  }

  function changed() {
    if (window.cartUI) window.cartUI.refresh();
    document.dispatchEvent(new CustomEvent("cart:changed"));
  }
  function add(key, n) {
    const k = parse(key);
    if (!k || !valid(key)) return 0;
    const m = Math.max(0, Math.min(n || 1, room(k.p, k.color, k.size)));
    if (!m) return 0;
    const cart = read();
    for (let i = 0; i < m; i++) cart.push(String(key));
    write(cart);
    changed();
    return m;
  }
  // Return: combo batil hole oi combo er number, noile 0
  function remove(key) {
    const cart = read();
    const i = cart.indexOf(String(key));
    if (i < 0) return 0;
    const k = parse(key);
    const wasComplete = !!(k.combo && setComplete(cart, k.combo.no, k.combo.set));
    cart.splice(i, 1);
    let cancelled = 0;
    if (wasComplete) {
      // set er ekta product gelo -> baki gulor combo tag fele regular key te fire jabe (dam regular hobe)
      stripSet(cart, k.combo.no, k.combo.set);
      cancelled = k.combo.no;
      noteCancelled(cancelled);
    }
    write(cart); changed();
    return cancelled;
  }
  // pura set ekbare bad (ei bhabe bad dile "batil" notice dekhabe na)
  function removeSet(no, set) {
    write(read().filter((k) => !inSet(k, no, set)));
    changed();
  }
  function clear() { write([]); try { sessionStorage.removeItem("comboCancelled"); } catch (e) {} changed(); }

  // Cart er line gulo: [{key, id, p, color, size, qty}]
  function lines() {
    const counts = new Map();
    read().forEach((k) => counts.set(k, (counts.get(k) || 0) + 1));
    return [...counts].map(([key, qty]) => ({ ...parse(key), qty }));
  }
  const label = (l) => [l.color && "রঙ: " + l.color, l.size && "সাইজ: " + l.size].filter(Boolean).join(", ");


  // ---- Combo ----
  // DEFS = { no: {no, title, ids:[sorted], price, total} }  (server er ?action=combos theke, 60 sec cache)
  let DEFS = {};
  function normDefs(list) {
    const d = {};
    (Array.isArray(list) ? list : []).forEach((c) => {
      const no = Number(c && c.no), ids = ((c && c.ids) || []).map(Number).sort((a, b) => a - b);
      if (!no || ids.length < 2 || !(Number(c.price) > 0)) return;
      d[no] = { no, title: String(c.title || ""), ids, price: Number(c.price), total: Number(c.total) || 0,
        soon: c.state === "soon" && !(c.start && c.start <= Date.now()), end: Number(c.end) || 0 };
    });
    return d;
  }
  function setCombos(list) {
    DEFS = normDefs(list);
    try { sessionStorage.setItem("comboDefs", JSON.stringify({ t: Date.now(), list: (Array.isArray(list) ? list : []) })); } catch (e) {}
    cleanOrphans();
    changed();
    document.dispatchEvent(new CustomEvent("combos:updated"));
  }
  const isLive = (d) => !!d && !d.soon && !(d.end && d.end <= Date.now());
  // server theke notun list ashar por: jei set er combo ar chalu nai ba set adhura, tar tag fele regular kore dei
  function cleanOrphans() {
    const cart = read(); let ch = false;
    const seen = {};
    cart.forEach((k) => {
      const x = parse(k); if (!x || !x.combo) return;
      const gk = x.combo.no + "." + x.combo.set;
      if (seen[gk]) return; seen[gk] = true;
      if (setComplete(cart, x.combo.no, x.combo.set)) return;
      stripSet(cart, x.combo.no, x.combo.set);
      noteCancelled(x.combo.no); ch = true;
    });
    if (ch) write(cart);
  }
  // combo tag wala line er combo definition ekhono ashe ni (checkout e Confirm ater age dorkar)
  const comboReady = () => read().every((k) => { const x = parse(k); return !x || !x.combo || !!DEFS[x.combo.no]; });
  function loadCombos() {
    let fresh = false;
    try {
      const c = JSON.parse(sessionStorage.getItem("comboDefs") || "null");
      if (c && Array.isArray(c.list)) { DEFS = normDefs(c.list); fresh = Date.now() - c.t < 60000; }
    } catch (e) {}
    if (fresh || typeof SITE === "undefined" || !SITE.orderEndpoint) return;
    fetch(SITE.orderEndpoint + "?action=combos")
      .then((r) => r.json())
      .then((d) => { if (d && d.ok && Array.isArray(d.combos)) setCombos(d.combos); })
      .catch(() => {});
  }
  // cart e oi set er shob product thik ekbar kore ache ki na
  function setComplete(cart, no, set) {
    const d = DEFS[no];
    if (!isLive(d)) return false;
    const ids = cart.filter((k) => inSet(k, no, set)).map((k) => parse(k).id).sort((a, b) => a - b);
    return ids.length === d.ids.length && ids.every((x, i) => x === d.ids[i]);
  }
  function addCombo(no, ids) {
    no = Number(no);
    const d = DEFS[no];
    const want = (ids || []).map(Number).sort((a, b) => a - b);
    if (!isLive(d) || want.length !== d.ids.length || !want.every((x, i) => x === d.ids[i])) return 0;
    const ps = d.ids.map((id) => BY_ID[id]);
    if (ps.some((p) => !p || room(p) < 1)) return 0;     // option-wala product o cholbe, rong/size porer dhape bachbe
    const cart = read(), used = {};
    cart.forEach((k) => { const x = parse(k); if (x && x.combo && x.combo.no === no) used[x.combo.set] = true; });
    let set = 1; while (used[set]) set++;
    d.ids.forEach((id) => cart.push(id + "~c" + no + "." + set));
    write(cart); changed();
    return 1;
  }
  function noteCancelled(no) {
    try {
      const a = JSON.parse(sessionStorage.getItem("comboCancelled") || "[]");
      if (!a.includes(no)) a.push(no);
      sessionStorage.setItem("comboCancelled", JSON.stringify(a));
    } catch (e) {}
  }
  const cancelled = () => { try { const a = JSON.parse(sessionStorage.getItem("comboCancelled") || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const ackCancelled = () => { try { sessionStorage.removeItem("comboCancelled"); } catch (e) {} };

  // Dam hishab: shob line er "unit" (combo hole combo dam bhag kora, noile regular).
  // Return: { lines:[{...line, unit, regular, inCombo}], combos:[{no,set,title,price,total,save,keys}], subtotal, saved }
  function priced() {
    const ls = lines(), cart = read();
    const done = {}, combos = [];
    ls.forEach((l) => { l.unit = l.p.price; l.regular = l.p.price; l.inCombo = false; });
    ls.forEach((l) => {
      if (!l.combo) return;
      const gk = l.combo.no + "." + l.combo.set;
      if (done[gk]) return;
      done[gk] = true;
      if (!setComplete(cart, l.combo.no, l.combo.set)) return;
      const d = DEFS[l.combo.no];
      const g = ls.filter((x) => x.combo && x.combo.no === l.combo.no && x.combo.set === l.combo.set);
      const total = g.reduce((t, x) => t + x.p.price, 0);
      if (!(d.price < total)) return;                       // combo dam regular er cheye kom na hole combo dhorbo na
      let left = d.price;
      g.sort((a, b) => a.id - b.id);                        // server o product id baro-hishab e bhag kore, tai ek-i fol
      g.forEach((x, i) => {
        x.unit = i === g.length - 1 ? left : Math.round((x.p.price * d.price) / total);
        left -= x.unit; x.inCombo = true;
      });
      combos.push({ no: d.no, set: l.combo.set, title: d.title, price: d.price, total, save: total - d.price, keys: g.map((x) => x.key) });
    });
    return {
      lines: ls, combos,
      subtotal: ls.reduce((t, x) => t + x.unit * x.qty, 0),
      saved: combos.reduce((t, c) => t + c.save, 0)
    };
  }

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
    setOption, applyOption, optionSelects, pending, needsOption,
    keyOf, parse, read, add, remove, removeSet, clear, lines, label,
    remaining, isOut, room, loadStock, variantsOf, hasVariants, remainingFor, optionOut,
    setCombos, addCombo, priced, cancelled, ackCancelled, comboReady
  };
  loadStock();
  loadCombos();
})();
