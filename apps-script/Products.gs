// Google Sheet er "Products" tab theke product pora.
const PRODUCT_HEADERS = ["id", "nam", "category", "dam", "ager_dam", "stock", "rong", "size", "chobi", "short", "description",
  "boyosh", "badge", "best", "combo", "features", "specs", "related", "emoji", "tint"];

/** Ekbar Run koro: Products tab toiri kore site er ekhonkar product gulo boshiye dey. */
function importProducts() {
  const sh = sheet_("Products", PRODUCT_HEADERS);
  if (sh.getLastRow() > 1) throw new Error("Products tab e age thekei data ache.");
  const txt = UrlFetchApp.fetch(CONFIG.SITE_URL + "products.js?t=" + Date.now()).getContentText();
  const list = new Function(txt + "\n;return PRODUCTS;")();
  const yes = (v) => (v ? "yes" : "");
  const join = (v) => (v || []).join(", ");
  const rows = list.map((p) => [p.id, p.name, p.cat, p.price, p.old || "",
    p.stock === false ? 0 : (typeof p.stock === "number" ? p.stock : ""),
    join(p.colors), join(p.sizes), join(p.images && p.images.length ? p.images : (p.img ? [p.img] : [])),
    p.short || "", p.desc || "", p.age || "", p.badge || "", yes(p.best), yes(p.combo),
    (p.features || []).join("\n"),
    Object.keys(p.specs || {}).map((k) => k + ": " + p.specs[k]).join("\n"),
    join(p.related), p.emoji || "", p.tint || ""]);
  sh.getRange("A2:T1000").setNumberFormat("@");   // size "1-2" jeno tarikh na hoye jay
  sh.getRange(2, 1, rows.length, PRODUCT_HEADERS.length).setValues(rows);
  CacheService.getScriptCache().remove("sheet_products");
  Logger.log(rows.length + " ta product boshano holo.");
}

function sheetProducts_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get("sheet_products");
  if (hit) return JSON.parse(hit);
  const sh = ss_().getSheetByName("Products");
  if (!sh || sh.getLastRow() < 2) return [];

  const values = sh.getDataRange().getDisplayValues();
  const head = values.shift().map((h) => h.trim().toLowerCase());
  const props = PropertiesService.getScriptProperties();
  const num = (v) => {
    const s = String(v).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[,৳\s]/g, "");
    return s === "" || isNaN(s) ? null : Number(s);
  };
  const split = (v, re) => String(v || "").split(re).map((x) => x.trim()).filter(String);

  // delete kora product er id abar use hobe na
  let last = Number(props.getProperty("LAST_PRODUCT_ID")) || 0;
  values.forEach((r) => { last = Math.max(last, num(r[head.indexOf("id")]) || 0); });

  const used = {}, list = [];
  values.forEach((r, i) => {
    const o = {};
    head.forEach((h, c) => { o[h] = String(r[c]).trim(); });
    const price = num(o.dam);
    if (!o.nam || price === null) return;          // adha-lekha row dekhabe na

    let id = num(o.id);
    if (!id || used[id]) {                          // khali ba copy kora row -> notun id
      id = ++last;
      sh.getRange(i + 2, head.indexOf("id") + 1).setValue(id);
    }
    used[id] = true;

    const p = { id: id, name: o.nam, cat: (o.category || "toys").toLowerCase(), price: price,
      emoji: o.emoji || "🧸", tint: o.tint || "#fbe3d3" };
    if (num(o.ager_dam)) p.old = num(o.ager_dam);
    if (num(o.stock) !== null) p.stock = num(o.stock);
    const imgs = split(o.chobi, /\n+|,\s+|,(?=https?:|images\/)/);
    if (imgs.length) { p.img = imgs[0]; p.images = imgs; }
    if (o.rong) p.colors = split(o.rong, /[,\n]+/);
    if (o.size) p.sizes = split(o.size, /[,\n]+/);
    if (o.short) p.short = o.short;
    if (o.description) p.desc = o.description;
    if (o.boyosh) p.age = o.boyosh;
    if (o.badge) p.badge = o.badge;
    if (/^(yes|true|1|হ্যাঁ)$/i.test(o.best)) p.best = true;
    if (/^(yes|true|1|হ্যাঁ)$/i.test(o.combo)) p.combo = true;
    if (o.features) p.features = split(o.features, /\n+/);
    if (o.specs) {
      p.specs = {};
      split(o.specs, /\n+/).forEach((line) => {
        const k = line.indexOf(":");
        if (k > 0) p.specs[line.slice(0, k).trim()] = line.slice(k + 1).trim();
      });
    }
    if (o.related) p.related = split(o.related, /[,\n]+/).map(Number);
    list.push(p);
  });

  // Variants tab: rong x size alada stock. Thakle product er mot stock = shob combination er jog.
  const vmap = sheetVariants_();
  list.forEach((p) => {
    const v = vmap[p.id];
    if (!v || !v.length) return;
    p.variants = v;
    p.stock = v.reduce((t, x) => t + x.stock, 0);
  });

  props.setProperty("LAST_PRODUCT_ID", String(last));
  try { cache.put("sheet_products", JSON.stringify(list), 60); } catch (e) {}
  return list;
}