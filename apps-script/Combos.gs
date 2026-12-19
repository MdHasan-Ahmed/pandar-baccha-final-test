// Google Sheet er "Combos" tab theke home page er "কম্বো অফার" section er combo pora.
// NOTUN FORMAT: ekta combo = Products tab er 2 theke 6 ta product, ekta ComboPrice.
//
// Setup (ekbar): editor theke  setupCombos  Run koro. Test combo boshate:  sampleCombos  Run koro.
// Tarpor Deploy > Manage deployments > Edit > New version.
// (Purono format er Combos tab thakle setupCombos oitake "Combos_old" nam e rekhe dey, kichu hariye jay na.)
//
// Column gulo:
//   ComboNo      1, 2, 3 ... (ekta combo r ekta number). Chhobi: images/combo/combo1.jpg, combo2.jpg ... (sheet e path lagbe na)
//   Title        combo er nam, jemon "বেবি গিফট সেট" (khali = product er nam gulo)
//   Message      chhoto barta
//   Benefit      ekta ekta kore alada line e (Alt+Enter) ba "|" diye
//   Badge        chhobir upor er level (khali = 🎁 কম্বো অফার)
//   ProductIDs   Products tab er id, comma diye, minimum 2 ta, maximum 6 ta. Jemon:  1,5,12
//                (color/size option ache emon product combo te dewa jabe na. Check column e error dekhabe)
//   ComboPrice   combo er dam (ekta set er). Shob product er regular dam er jogfol er cheye kom hote hobe
//   Start / End / Status / Order   Offer Zone er moto-i (Active / Paused / Ended; Start somoy ashle Paused -> Active, End somoy ashle -> Ended)
//   Check        AUTO. Kichu likho na. Eikhane "✅ LIVE" ba ki bhul ache ta dekhabe
//
// Stock: combo er kono ekta product stock out hole combo nijei site theke lukiye jabe.
// Dam server e (Code.gs, porer step e) ei tab theke-i verify hobe, browser er dam na.

const COMBO_HEADERS = ["ComboNo", "Title", "Message", "Benefit", "Badge", "ProductIDs", "ComboPrice", "Start", "End", "Status", "Order", "Check"];
const COMBO_MAX_PRODUCTS = 6;
const COMBO_MIN_PRODUCTS = 2;
const COMBO_CACHE = "combos_v2";

function setupCombos() {
  const book = ss_();
  let sh = book.getSheetByName("Combos");

  // purono format (ProductID column wala) hole backup rekhe notun toiri kori
  if (sh) {
    const a1 = String(sh.getRange(1, 1).getValue()).trim().toLowerCase();
    if (a1 === "productid") {
      let name = "Combos_old";
      if (book.getSheetByName(name)) name = "Combos_old_" + Utilities.formatDate(new Date(), "Asia/Dhaka", "yyyyMMdd_HHmm");
      sh.setName(name);
      Logger.log("Purono Combos tab er nam bodle '" + name + "' kora holo (backup).");
      sh = null;
    }
  }
  if (!sh) sh = book.insertSheet("Combos");

  sh.getRange(1, 1, 1, COMBO_HEADERS.length).setValues([COMBO_HEADERS]);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, COMBO_HEADERS.length).setFontWeight("bold").setBackground("#fde9dc");

  sh.getRange("A2:A200").setNumberFormat("0").setDataValidation(SpreadsheetApp.newDataValidation()
    .requireNumberBetween(1, 99).setAllowInvalid(false).setHelpText("1, 2, 3 ... (chhobi: images/combo/combo1.jpg)").build());
  sh.getRange("F2:F200").setNumberFormat("@");                       // "1,5" jeno dosomik shonkha na hoye jay
  sh.getRange("G2:G200").setNumberFormat("0");
  sh.getRange("H2:I200").setNumberFormat("yyyy-mm-dd hh:mm");
  sh.getRange("J2:J200").setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(["Active", "Paused", "Ended"], true).setAllowInvalid(false).build());
  sh.getRange("D2:D200").setWrap(true);
  sh.getRange("L2:L200").setFontColor("#7c5c4e").setWrap(true);
  sh.getRange("F1").setNote("Products tab er id, comma diye. Minimum " + COMBO_MIN_PRODUCTS + " ta, maximum " + COMBO_MAX_PRODUCTS + " ta. Jemon: 1,5,12");
  sh.getRange("L1").setNote("Auto bose. Kichu likho na.");
  sh.setColumnWidths(2, 1, 200); sh.setColumnWidths(3, 2, 240); sh.setColumnWidth(6, 120); sh.setColumnWidths(8, 2, 130); sh.setColumnWidth(12, 320);

  // protit minute e: timer onujayi Status bodlabe + Check column update korbe
  const has = ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === "autoComboStatus");
  if (!has) ScriptApp.newTrigger("autoComboStatus").timeBased().everyMinutes(1).create();

  CacheService.getScriptCache().remove(COMBO_CACHE);
  const tz = book.getSpreadsheetTimeZone();
  Logger.log("Combos tab ready + auto status trigger on. Sheet er timezone: " + tz + (tz === "Asia/Dhaka" ? "" : "  <-- File > Settings > Time zone e Asia/Dhaka (Dhaka) dao, noile Start/End somoy bhul hobe"));
}

/** Test er jonno 3 ta combo boshay (Products tab er option-chhara product niye). SOB PURONO COMBO MUCHE DEY, tai real combo thakle Run korio na. */
function sampleCombos() {
  setupCombos();
  const sh = ss_().getSheetByName("Combos");
  const plain = products_().filter((p) => !(p.colors && p.colors.length) && !(p.sizes && p.sizes.length) && p.stock !== false && !(typeof p.stock === "number" && p.stock <= 0));
  if (plain.length < 3) throw new Error("Option-chhara kompokkhe 3 ta product lagbe (Products tab e).");
  const D = 24 * 3600000, now = Date.now();
  const sum = (l) => l.reduce((s, p) => s + p.price, 0);
  const deal = (l) => { const t = sum(l); let c = Math.round((t * 0.85) / 10) * 10; if (c >= t) c = t - 10; return Math.max(1, c); };
  const sets = [plain.slice(0, 3), plain.length >= 5 ? plain.slice(3, 5) : plain.slice(0, 2), plain.slice(0, 2)];
  // [comboNo, title, message, benefit, badge, productIds, comboPrice, start, end, status, order]
  const rows = [
    [1, "বেবি গিফট সেট", "একসাথে নিলে বাড়তি সাশ্রয়!", "আলাদা কিনলে বেশি দাম পড়ত\n৭ দিনে রিটার্ন সুবিধা", "কম্বো ডিল", sets[0].map((p) => p.id).join(","), deal(sets[0]), "", new Date(now + 10 * D), "Active", 1],
    [2, "উপহার কম্বো", "উপহারের জন্য সেরা কম্বো", "ক্যাশ অন ডেলিভারি", "", sets[1].map((p) => p.id).join(","), deal(sets[1]), "", new Date(now + 10 * D), "Active", 2],
    [3, "নতুন কম্বো আসছে", "চোখ রাখুন!", "", "", sets[2].map((p) => p.id).join(","), deal(sets[2]), new Date(now + 2 * D), new Date(now + 9 * D), "Paused", 3]
  ];
  sh.getRange("A2:L200").clearContent();
  sh.getRange(2, 1, rows.length, 11).setValues(rows);
  CacheService.getScriptCache().remove(COMBO_CACHE);
  autoComboStatus();
  Logger.log("3 ta sample combo boshano holo. L (Check) column e dekho.");
}

// ---------------------------------------------------------------- pora + check
function comboNum_(v) {
  const s = String(v == null ? "" : v).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[,৳\s]/g, "");
  return s === "" || isNaN(s) ? null : Number(s);
}
function comboIds_(v) {
  const s = String(v == null ? "" : v).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d));
  return s.split(/[^\d]+/).filter(Boolean).map(Number);
}

/**
 * Combos tab er shob row pore, prottek ta check kore. Sheet/site/server (porer step e Code.gs) shobai eta-i use kore.
 * Return: [{ row, no, title, message, benefit, badge, ids, items:[{id,name,price}], total, price, save, start, end,
 *           status("active"|"paused"|"ended"), order, state("live"|"soon"), errors:[], soldOut:[nam], maxSets }]
 * errors thakle combo valid na (site e dekhabe na, order o hobe na).
 */
function combosParsed_() {
  const sh = ss_().getSheetByName("Combos");
  if (!sh || sh.getLastRow() < 2) return [];
  const values = sh.getDataRange().getValues();
  const head = values.shift().map((h) => String(h).trim().toLowerCase());
  if (head.indexOf("productids") < 0) return [];           // purono format, setupCombos Run koro
  const col = (r, name) => { const i = head.indexOf(name); return i < 0 ? "" : r[i]; };
  const txt = (v) => String(v === null || v === undefined ? "" : v).trim();

  const byId = {};
  products_().forEach((p) => { byId[p.id] = p; });
  const sold = soldMap_();
  const now = Date.now(), usedNo = {}, out = [];

  values.forEach((r, k) => {
    const idsRaw = txt(col(r, "productids")), noRaw = txt(col(r, "combono")), priceRaw = txt(col(r, "comboprice"));
    if (!idsRaw && !noRaw && !priceRaw && !txt(col(r, "title"))) return;     // faka row

    const errors = [], soldOut = [], items = [];
    const no = comboNum_(noRaw);
    if (!no || no < 1 || no !== Math.floor(no)) errors.push("ComboNo (1, 2, 3...) dao");
    else if (usedNo[no]) errors.push("ComboNo " + no + " age-i onno row e ache");
    else usedNo[no] = true;

    const ids = comboIds_(idsRaw);
    if (ids.length < COMBO_MIN_PRODUCTS) errors.push("kompokkhe " + COMBO_MIN_PRODUCTS + " ta ProductID lagbe");
    if (ids.length > COMBO_MAX_PRODUCTS) errors.push("maximum " + COMBO_MAX_PRODUCTS + " ta product dewa jay (" + ids.length + " ta diyecho)");
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    if (dup.length) errors.push("ek-i product duibar: " + dup.filter((x, i) => dup.indexOf(x) === i).join(","));

    let maxSets = 20;
    ids.forEach((id) => {
      const p = byId[id];
      if (!p) { errors.push("ID " + id + " Products tab e nai"); return; }
      if ((p.colors && p.colors.length) || (p.sizes && p.sizes.length)) errors.push("\"" + p.name + "\" e color/size option ache, combo te dewa jabe na");
      const left = p.stock === false ? 0 : (typeof p.stock === "number" ? Math.max(0, p.stock - (Number(sold[p.id]) || 0)) : 20);
      if (left <= 0) soldOut.push(p.name);
      maxSets = Math.min(maxSets, left);
      items.push({ id: p.id, name: p.name, price: Number(p.price) });
    });

    const total = items.reduce((s, i) => s + i.price, 0);
    const price = comboNum_(priceRaw);
    if (!price || price <= 0) errors.push("ComboPrice dao");
    else if (items.length === ids.length && items.length && price >= total) errors.push("ComboPrice (৳" + price + ") shob product er dam er jogfol (৳" + total + ") er cheye kom hote hobe");

    const st = txt(col(r, "status")).toLowerCase();
    const status = st === "active" || st === "চালু" ? "active" : st === "ended" || st === "শেষ" ? "ended" : "paused";
    const start = toMs_(col(r, "start"), false), end = toMs_(col(r, "end"), true);
    const live = status === "active" ? !(start && now < start) : (status === "paused" && !!(start && now >= start));

    out.push({
      row: k + 2, no: no || 0,
      title: txt(col(r, "title")).slice(0, 120) || items.map((i) => i.name).join(" + ").slice(0, 120),
      message: txt(col(r, "message")).slice(0, 200), benefit: txt(col(r, "benefit")).slice(0, 600), badge: txt(col(r, "badge")).slice(0, 40),
      ids: ids, items: items, total: total, price: price || 0, save: Math.max(0, total - (price || 0)),
      start: start || 0, end: end || 0, status: status, order: Number(col(r, "order")) || 999,
      state: live ? "live" : "soon", errors: errors, soldOut: soldOut, maxSets: maxSets
    });
  });
  return out;
}

/** Site er jonno combo list (GET ?action=combos). Valid + stock ache + shesh hoyni emon combo-i. */
function combosLive_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(COMBO_CACHE);
  if (hit) return JSON.parse(hit);
  const now = Date.now();
  const list = combosParsed_()
    .filter((c) => !c.errors.length && !c.soldOut.length && c.status !== "ended" && !(c.end && now > c.end))
    .sort((a, b) => a.order - b.order)
    .map((c) => ({ no: c.no, title: c.title, message: c.message, benefit: c.benefit, badge: c.badge, ids: c.ids, items: c.items,
      total: c.total, price: c.price, save: c.save, state: c.state, start: c.start, end: c.end, maxSets: c.maxSets }));
  try { cache.put(COMBO_CACHE, JSON.stringify(list), 60); } catch (e) {}
  return list;
}

/** Order nenar shomoy (Code.gs handleOrder_) combo verify korar jonno: cache chhara, ekhon chalu (live) ar error-chhara combo gulo. Stock Code.gs alada check kore. */
function combosForOrder_() {
  const now = Date.now();
  return combosParsed_().filter((c) => !c.errors.length && c.state === "live" && c.status !== "ended" && !(c.end && now > c.end))
    .map((c) => ({ no: c.no, title: c.title, ids: c.ids, price: c.price }));
}

/** Protit minute e (trigger): Start somoy ashle Paused -> Active, End somoy ashle -> Ended, ar Check column likhe dey (change hole-i) */
function autoComboStatus() {
  const sh = ss_().getSheetByName("Combos");
  if (!sh || sh.getLastRow() < 2) return;
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map((h) => String(h).trim().toLowerCase());
  const iS = head.indexOf("status") + 1, iC = head.indexOf("check") + 1;
  if (!iS || !iC) return;

  const now = Date.now();
  let changed = false;
  combosParsed_().forEach((c) => {
    if (c.status !== "ended") {
      let next = null;
      if (c.end && now > c.end) next = "Ended";
      else if (c.status === "paused" && c.start && now >= c.start) next = "Active";
      if (next) { sh.getRange(c.row, iS).setValue(next); c.status = next.toLowerCase(); c.state = next === "Active" ? "live" : "soon"; changed = true; }
    }
    let msg;
    if (c.errors.length) msg = "❌ " + c.errors.join("; ");
    else {
      const money = "মোট ৳" + c.total + " → কম্বো ৳" + c.price + " (সাশ্রয় ৳" + c.save + ")";
      if (c.status === "ended") msg = "⏹ শেষ। " + money;
      else if (c.soldOut.length) msg = "⚠ স্টক শেষ: " + c.soldOut.join(", ") + " (সাইটে লুকানো)। " + money;
      else msg = (c.state === "live" ? "✅ LIVE। " : "⏳ Coming Soon। ") + money;
    }
    const cell = sh.getRange(c.row, iC);
    if (String(cell.getValue()) !== msg) { cell.setValue(msg); changed = true; }
  });
  if (changed) CacheService.getScriptCache().remove(COMBO_CACHE);
}
