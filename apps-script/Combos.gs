// Google Sheet er "Combos" tab theke home page er "কম্বো অফার" section er combo pora. Offer Zone er hubohu same system (Offers.gs er code-i use hoy).
// Setup (ekbar): editor theke  setupCombos  Run koro. Test combo boshate:  sampleCombos  Run koro.
// Notun file hishebe Apps Script e add koro (Offers.gs er moto), tarpor Deploy > Manage deployments > Edit > New version.
//
// Tab er column gulo Offers tab er moto-i (ProductID, ProductName, Title, Message, Benefit, Badge, Start, End, Status, Order). Details Offers.gs er upore.
// Combo hishebe ekta alada "Combo product" Products tab e add kore tar id ProductID te dao (jemon: "৩ জোড়া মোজা কম্বো", dam = combo dam, ager dam = alada alada kinle jetuku hoto).

function setupCombos() { setupZone_("Combos", "autoComboStatus"); }

function autoComboStatus() { autoZoneStatus_("Combos", "sheet_combos"); }

function combosLive_() { return zoneLive_("Combos", "sheet_combos"); }

/** Test er jonno 3 ta combo boshay. SOB PURONO COMBO MUCHE DEY, tai real combo thakle Run korio na. */
function sampleCombos() {
  setupCombos();
  const sh = ss_().getSheetByName("Combos");
  sh.getRange("A2:A200").clearContent();
  sh.getRange("C2:J200").clearContent();
  const D = 24 * 3600000, now = Date.now();
  // [productId, title, message, benefit, badge, start, end, status, order]
  const rows = [
    [12, "মোজা কম্বো প্যাক", "৩ জোড়া একসাথে নিলে বাড়তি সাশ্রয়!", "আলাদা কিনলে বেশি দাম পড়ত\nরঙিন কার্টুন ডিজাইন\n৭ দিনে রিটার্ন সুবিধা", "কম্বো ডিল", "", new Date(now + 10 * D), "Active", 1],
    [1, "টেডি + গিফট কম্বো", "উপহারের জন্য সেরা কম্বো", "ক্যাশ অন ডেলিভারি\nগিফট র‍্যাপ সুবিধা", "", "", new Date(now + 10 * D), "Active", 2],
    [7, "টি-শার্ট কম্বো", "নতুন কম্বো আসছে, চোখ রাখুন!", "সাইজ ও রঙ বেছে নেওয়ার সুযোগ", "", new Date(now + 2 * D), new Date(now + 9 * D), "Paused", 3]
  ];
  rows.forEach((r, i) => {
    sh.getRange(i + 2, 1).setValue(r[0]);
    sh.getRange(i + 2, 3, 1, 8).setValues([r.slice(1)]);
  });
  sh.getRange("G2:H200").setNumberFormat("yyyy-mm-dd hh:mm");
  CacheService.getScriptCache().remove("sheet_combos");
  Logger.log("3 ta sample combo boshano holo. 2 ta Active, 1 ta Paused (timer shesh hole nijei Active hobe).");
}
