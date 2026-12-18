// Google Sheet er "Offers" tab theke home page er Offer Zone er offer pora.
// Ekbar editor theke  setupOffers  Run koro (tab, dropdown, auto product-nam toiri hobe).
// Notun file hishebe Apps Script e add koro (Products.gs er moto), tarpor Deploy > Manage deployments > Edit > New version.
const OFFER_HEADERS = ["ProductID", "ProductName", "Title", "Message", "Benefit", "Badge", "Start", "End", "Status", "Order"];
/*
  ProductID   Products tab er id (dropdown theke select koro). Chhobi, dam, ager dam ashbe oi product theke
  ProductName auto bose jay (shudhu dekhar jonno, kichu likho na)
  Title       offer er heading (khali rakhle product er nam)
  Message     "ajker offer" er chhoto barta, jemon: "শুধু আজকের জন্য ২৫% ছাড়!"
  Benefit     offer nile ki ki lav. Ekta ekta kore alada line e (Alt+Enter) ba "|" diye
  Badge       chhobir upor er level, jemon: "ফ্ল্যাশ সেল" (khali = 🔥 ধামাকা অফার)
  Start/End   optional. End dile countdown dekhabe, somoy shesh hole nijei lukiye jabe. Date likho: 2026-12-25 ba 2026-12-25 22:00
  Status      Active hole dekhabe, Paused hole dekhabe na
  Order       1 e sobar age. Khali = niche
  Dam: product er nijer dam/ager dam e ja ache ta-i dekhabe, tai billing e kono gorbor hobe na.
*/

function setupOffers() {
  const sh = sheet_("Offers", OFFER_HEADERS);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, OFFER_HEADERS.length).setFontWeight("bold").setBackground("#fde9dc");
  // ProductID dropdown (Products tab er id)
  const prod = ss_().getSheetByName("Products");
  if (prod) {
    sh.getRange("A2:A200").setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInRange(prod.getRange("A2:A500"), true).setAllowInvalid(false)
      .setHelpText("Products tab er id select koro").build());
  }
  // ProductName auto
  sh.getRange("B2").setFormula('=ARRAYFORMULA(IF(A2:A200="","",IFERROR(VLOOKUP(A2:A200,Products!A:B,2,FALSE),"ID thik nai")))');
  sh.getRange("B2:B200").setFontColor("#7c5c4e");
  // Status dropdown
  sh.getRange("I2:I200").setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(["Active", "Paused"], true).setAllowInvalid(false).build());
  sh.getRange("A2:A200").setNumberFormat("0");
  sh.getRange("D2:E200").setWrap(true);
  sh.setColumnWidths(3, 1, 200); sh.setColumnWidths(4, 2, 260);
  Logger.log("Offers tab ready. Ekhon A column e product select kore, Title/Message/Benefit likho, Status = Active.");
}

/** Optional: prothom 5 ta product diye sample offer boshay (test korar jonno) */
function sampleOffers() {
  setupOffers();
  const sh = ss_().getSheetByName("Offers");
  if (sh.getLastRow() > 1 && sh.getRange("A2").getValue() !== "") throw new Error("Offers tab e age thekei data ache.");
  const prod = ss_().getSheetByName("Products");
  const ids = prod.getRange("A2:A6").getValues().map((r) => r[0]).filter(String);
  const sample = [
    ["আজই কিনুন, বেশি সাশ্রয়!", "শুধু আজকের জন্য বিশেষ ছাড় 🎉", "ঢাকায় ফ্রি ডেলিভারির সুযোগ\n৭ দিনে রিটার্ন সুবিধা\nউপহার দেওয়ার জন্য দারুণ", "ফ্ল্যাশ সেল"],
    ["সোনামণির জন্য সেরা ডিল", "সীমিত স্টক, আগে এলে আগে পাবেন!", "নরম ও নিরাপদ উপাদান\nবাচ্চার বয়সের জন্য উপযুক্ত", ""],
    ["সপ্তাহের স্পেশাল", "এই দামে আর পাবেন না", "টেকসই ও মানসম্পন্ন\nক্যাশ অন ডেলিভারি", "সুপার ডিল"],
    ["নতুন বছরের অফার", "আজকের ধামাকা দাম", "আকর্ষণীয় ডিজাইন", ""],
    ["লাস্ট চান্স!", "আজ রাতেই শেষ", "সীমিত সময়ের অফার", "শেষ সুযোগ"]
  ];
  ids.forEach((id, i) => {
    const s = sample[i];
    sh.getRange(i + 2, 1).setValue(id);
    sh.getRange(i + 2, 3, 1, 1).setValue(s[0]);
    sh.getRange(i + 2, 4, 1, 3).setValues([[s[1], s[2], s[3]]]);
    sh.getRange(i + 2, 9, 1, 2).setValues([["Active", i + 1]]);
  });
  CacheService.getScriptCache().remove("sheet_offers");
}

function toMs_(v, endOfDay) {
  if (v === "" || v === null || v === undefined) return 0;
  let d = v instanceof Date ? v : null;
  if (!d) {
    const m = String(v).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
    if (!m) { const t = new Date(String(v)); d = isNaN(t) ? null : t; }
    else {
      const hasTime = m[4] !== undefined;
      const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], hasTime ? +m[4] : (endOfDay ? 23 : 0), hasTime ? +m[5] : (endOfDay ? 59 : 0), endOfDay && !hasTime ? 59 : 0) - 6 * 3600000;   // Bangladesh = UTC+6
      return ms;
    }
  }
  if (!d) return 0;
  const ms = d.getTime();
  // sheet e shudhu date (00:00) thakle End = oi diner shesh
  if (endOfDay && Utilities.formatDate(d, "Asia/Dhaka", "HH:mm") === "00:00") return ms + 86400000 - 1000;
  return ms;
}

function offersLive_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get("sheet_offers");
  if (hit) return JSON.parse(hit);
  const sh = ss_().getSheetByName("Offers");
  if (!sh || sh.getLastRow() < 2) return [];

  const values = sh.getDataRange().getValues();
  const head = values.shift().map((h) => String(h).trim().toLowerCase());
  const col = (r, name) => { const i = head.indexOf(name); return i < 0 ? "" : r[i]; };
  const txt = (v) => String(v === null || v === undefined ? "" : v).trim();
  const now = Date.now(), list = [];

  values.forEach((r) => {
    const st = txt(col(r, "status")).toLowerCase();
    if (st !== "active" && st !== "চালু") return;
    const id = Number(String(col(r, "productid")).replace(/[^\d]/g, ""));
    if (!id) return;
    const start = toMs_(col(r, "start"), false), end = toMs_(col(r, "end"), true);
    if (start && now < start) return;
    if (end && now > end) return;
    list.push({
      id: id, title: txt(col(r, "title")).slice(0, 120), message: txt(col(r, "message")).slice(0, 200),
      benefit: txt(col(r, "benefit")).slice(0, 600), badge: txt(col(r, "badge")).slice(0, 40),
      end: end || 0, order: Number(col(r, "order")) || 999
    });
  });

  list.sort((a, b) => a.order - b.order);
  list.forEach((o) => delete o.order);
  try { cache.put("sheet_offers", JSON.stringify(list), 60); } catch (e) {}
  return list;
}
