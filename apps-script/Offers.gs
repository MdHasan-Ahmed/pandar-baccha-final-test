// Google Sheet er "Offers" tab theke home page er Offer Zone er offer pora + timer onujayi Status auto bodlano.
// Setup (ekbar): editor theke  setupOffers  Run koro. Test offer boshate:  sampleOffers  Run koro.
// Notun file hishebe Apps Script e add koro (Products.gs er moto), tarpor Deploy > Manage deployments > Edit > New version.
const OFFER_HEADERS = ["ProductID", "ProductName", "Title", "Message", "Benefit", "Badge", "Start", "End", "Status", "Order"];
/*
  ProductID   Products tab er id (dropdown theke select koro). Chhobi, dam, ager dam ashbe oi product theke
  ProductName auto bose jay (shudhu dekhar jonno, kichu likho na)
  Title       offer er heading (khali rakhle product er nam)
  Message     "ajker offer" er chhoto barta, jemon: "শুধু আজকের জন্য বিশেষ ছাড়!"
  Benefit     offer nile ki ki lav. Ekta ekta kore alada line e (Alt+Enter) ba "|" diye
  Badge       chhobir upor er level, jemon: "ফ্ল্যাশ সেল" (khali = 🔥 ধামাকা অফার)

  Start       Offer KOKHON CHALU HOBE. Status = Paused thakle ei somoy ashle nijei Active hoye jabe.
              Tar age card e "Coming Soon" + ei somoy porjonto timer dekhabe. Khali = timer chhara Coming Soon
  End         Offer KOKHON SHESH HOBE. Ei somoy ashle Status nijei Ended hoye jabe, site theke sore jabe.
              Chalu offer e countdown dekhabe. Khali = shesh hobe na
  Status      Active  = chalu (customer kinte parbe)
              Paused  = Coming Soon (card er upor kalo overlay + timer, kena jabe na)
              Ended   = shesh (site e dekhabe na)
              Sob offer Paused hole pura Offer Zone e boro "Coming Soon" + timer dekhabe.
  Order       1 e sobar age. Khali = niche

  Somoy likhbe ei format e (Bangladesh somoy):  2026-12-25 22:00   (ba shudhu 2026-12-25 hole din er shuru/shesh dhora hobe)
  Dam: product er nijer dam/ager dam e ja ache ta-i dekhabe, tai billing e kono gorbor hobe na.
*/

function setupOffers() { setupZone_("Offers", "autoOfferStatus"); }

/** Offers ar Combos, dui tab er jonno ek-i setup (Combos.gs theke o dak hoy) */
function setupZone_(tabName, triggerFn) {
  const sh = sheet_(tabName, OFFER_HEADERS);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, OFFER_HEADERS.length).setFontWeight("bold").setBackground("#fde9dc");
  const prod = ss_().getSheetByName("Products");
  if (prod) {
    sh.getRange("A2:A200").setDataValidation(SpreadsheetApp.newDataValidation()
      .requireValueInRange(prod.getRange("A2:A500"), true).setAllowInvalid(false)
      .setHelpText("Products tab er id select koro").build());
  }
  sh.getRange("B2").setFormula('=ARRAYFORMULA(IF(A2:A200="","",IFERROR(VLOOKUP(A2:A200,Products!A:B,2,FALSE),"ID thik nai")))');
  sh.getRange("B2:B200").setFontColor("#7c5c4e");
  sh.getRange("I2:I200").setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(["Active", "Paused", "Ended"], true).setAllowInvalid(false).build());
  sh.getRange("G2:H200").setNumberFormat("yyyy-mm-dd hh:mm");
  sh.getRange("A2:A200").setNumberFormat("0");
  sh.getRange("D2:E200").setWrap(true);
  sh.setColumnWidths(3, 1, 200); sh.setColumnWidths(4, 2, 260); sh.setColumnWidths(7, 2, 130);

  // timer shesh hole Status nijei bodlabe: protit minute e check kore
  const has = ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === triggerFn);
  if (!has) ScriptApp.newTrigger(triggerFn).timeBased().everyMinutes(1).create();

  const tz = ss_().getSpreadsheetTimeZone();
  Logger.log(tabName + " tab ready + auto status trigger on. Sheet er timezone: " + tz + (tz === "Asia/Dhaka" ? "" : "  <-- File > Settings > Time zone e Asia/Dhaka (Dhaka) dao, noile Start/End somoy bhul hobe"));
}

/** Test er jonno 5 ta product boshay. SOB PURONO OFFER MUCHE DEY, tai real offer thakle Run korio na. */
function sampleOffers() {
  setupOffers();
  const sh = ss_().getSheetByName("Offers");
  sh.getRange("A2:A200").clearContent();
  sh.getRange("C2:J200").clearContent();
  const H = 3600000, D = 24 * H, now = Date.now();
  // [productId, title, message, benefit, badge, start, end, status, order]
  const rows = [
    [1, "টেডি বেয়ার ধামাকা", "শুধু আজকের জন্য বিশেষ ছাড়! 🎉", "ক্যাশ অন ডেলিভারি: পণ্য হাতে পেয়ে টাকা দিন\n৭ দিনে রিটার্ন বা বদলের সুযোগ\nউপহারের জন্য দারুণ", "ফ্ল্যাশ সেল", "", new Date(now + 3 * D), "Active", 1],
    [13, "পিঙ্ক টেডি স্পেশাল", "সীমিত স্টক, আগে এলে আগে পাবেন!", "নরম ও আদুরে, ছোট্ট মেয়েদের প্রিয়\nক্যাশ অন ডেলিভারি", "", "", new Date(now + 3 * D), "Active", 2],
    [12, "মোজা কম্বো ডিল", "৩ জোড়া মোজা এখন বিশেষ দামে", "রঙিন কার্টুন ডিজাইন\n৭ দিনে রিটার্ন সুবিধা", "সুপার ডিল", new Date(now + 3 * H), new Date(now + 5 * D), "Paused", 3],
    [14, "রেইনবো টেডি অফার", "নতুন অফার আসছে, চোখ রাখুন!", "রঙিন ও নরম\nক্যাশ অন ডেলিভারি", "", new Date(now + 1 * D), new Date(now + 5 * D), "Paused", 4],
    [7, "পান্ডা টি-শার্ট ধামাকা", "সোনামণির আরামদায়ক পোশাক, এখন কম দামে", "সাইজ ও রঙ বেছে নেওয়ার সুযোগ\n৭ দিনে রিটার্ন সুবিধা", "", new Date(now + 2 * D), new Date(now + 6 * D), "Paused", 5]
  ];
  rows.forEach((r, i) => {
    sh.getRange(i + 2, 1).setValue(r[0]);
    sh.getRange(i + 2, 3, 1, 8).setValues([r.slice(1)]);
  });
  sh.getRange("G2:H200").setNumberFormat("yyyy-mm-dd hh:mm");
  CacheService.getScriptCache().remove("sheet_offers");
  Logger.log("5 ta sample offer boshano holo. 2 ta Active, 3 ta Paused (timer shesh hole nijei Active hobe).");
}

function toMs_(v, endOfDay) {
  if (v === "" || v === null || v === undefined) return 0;
  let d = v instanceof Date ? v : null;
  if (!d) {
    const m = String(v).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
    if (!m) { const t = new Date(String(v)); d = isNaN(t) ? null : t; }
    else {
      const hasTime = m[4] !== undefined;
      return Date.UTC(+m[1], +m[2] - 1, +m[3], hasTime ? +m[4] : (endOfDay ? 23 : 0), hasTime ? +m[5] : (endOfDay ? 59 : 0), endOfDay && !hasTime ? 59 : 0) - 6 * 3600000;   // Bangladesh = UTC+6
    }
  }
  if (!d) return 0;
  const ms = d.getTime();
  if (endOfDay && Utilities.formatDate(d, "Asia/Dhaka", "HH:mm") === "00:00") return ms + 86400000 - 1000;   // shudhu date dile oi diner shesh
  return ms;
}

/** Protit minute e (trigger) cholbe: Start somoy ashle Paused -> Active, End somoy ashle -> Ended */
function autoOfferStatus() { autoZoneStatus_("Offers", "sheet_offers"); }
function autoZoneStatus_(tabName, cacheKey) {
  const sh = ss_().getSheetByName(tabName);
  if (!sh || sh.getLastRow() < 2) return;
  const values = sh.getDataRange().getValues();
  const head = values.shift().map((h) => String(h).trim().toLowerCase());
  const iS = head.indexOf("status"), iStart = head.indexOf("start"), iEnd = head.indexOf("end"), iP = head.indexOf("productid");
  if (iS < 0) return;
  const now = Date.now();
  let changed = false;
  values.forEach((r, k) => {
    if (String(r[iP]).trim() === "") return;
    const st = String(r[iS]).trim().toLowerCase();
    if (st === "ended" || st === "শেষ") return;
    const start = iStart < 0 ? 0 : toMs_(r[iStart], false), end = iEnd < 0 ? 0 : toMs_(r[iEnd], true);
    let next = null;
    if (end && now > end) next = "Ended";
    else if ((st === "paused" || st === "" || st === "বন্ধ") && start && now >= start) next = "Active";
    if (next) { sh.getRange(k + 2, iS + 1).setValue(next); changed = true; }
  });
  if (changed) CacheService.getScriptCache().remove(cacheKey);
}

/** Site er jonno offer list. Trigger na cholleo somoy onujayi ThikThak state dey (live / soon) */
function offersLive_() { return zoneLive_("Offers", "sheet_offers"); }
function zoneLive_(tabName, cacheKey) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(cacheKey);
  if (hit) return JSON.parse(hit);
  const sh = ss_().getSheetByName(tabName);
  if (!sh || sh.getLastRow() < 2) return [];

  const values = sh.getDataRange().getValues();
  const head = values.shift().map((h) => String(h).trim().toLowerCase());
  const col = (r, name) => { const i = head.indexOf(name); return i < 0 ? "" : r[i]; };
  const txt = (v) => String(v === null || v === undefined ? "" : v).trim();
  const now = Date.now(), list = [];

  values.forEach((r) => {
    const st = txt(col(r, "status")).toLowerCase();
    if (st === "ended" || st === "শেষ") return;
    const id = Number(String(col(r, "productid")).replace(/[^\d]/g, ""));
    if (!id) return;
    const start = toMs_(col(r, "start"), false), end = toMs_(col(r, "end"), true);
    if (end && now > end) return;
    const wantLive = st === "active" || st === "চালু";
    const live = wantLive ? !(start && now < start) : !!(start && now >= start);
    list.push({
      id: id, title: txt(col(r, "title")).slice(0, 120), message: txt(col(r, "message")).slice(0, 200),
      benefit: txt(col(r, "benefit")).slice(0, 600), badge: txt(col(r, "badge")).slice(0, 40),
      state: live ? "live" : "soon", start: start || 0, end: end || 0, order: Number(col(r, "order")) || 999
    });
  });

  list.sort((a, b) => a.order - b.order);
  list.forEach((o) => delete o.order);
  try { cache.put(cacheKey, JSON.stringify(list), 60); } catch (e) {}
  return list;
}
