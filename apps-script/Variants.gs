// "Variants" tab: prottek rong + size (ba boyosh) combination er alada stock.
//
// Tab er column:  product_id | rong | size | stock | baki
//   product_id : Products tab er id
//   rong       : jemon  সাদা   (product e rong na thakle khali rakho)
//   size       : jemon  ০–৬ মাস  ba  M   (product e size na thakle khali rakho)
//   stock      : ei combination e mot koyta chhilo (number). 0 = স্টক শেষ
//   baki       : AUTO. Eta nijer hate likho na (stock - bikri)
//
// Niyom:
//  - Je product er Variants e kono row ache, tar stock ekhon theke Variants tab theke ashbe
//    (Products tab er "stock" column gnore kora hoy; shob combination er jog-i product er mot stock).
//  - Rong/size Products tab er "rong" ar "size" er lekha-r hubohu mile hote hobe.
//  - Variants e na thaka combination = স্টক শেষ. stock khali = ekhono set kora hoyni = stock 0.
//  - Je product er Variants e kono row nai, tar ager moto Products tab er ekta "stock" number-i chole.

const VARIANT_HEADERS = ["product_id", "rong", "size", "stock", "baki"];
const VARIANT_SHEET = "Variants";

/** Ekbar Run koro: Variants tab toiri kore (rong/size column text format e, jeno "1-2" tarikh na hoy). */
function setupVariants() {
  const sh = sheet_(VARIANT_SHEET, VARIANT_HEADERS);
  sh.getRange("A2:C2000").setNumberFormat("@");
  Logger.log("Variants tab ready. Ekhon generateVariants() Run korte paro (optional).");
}

/**
 * Optional: Products tab e jar rong/size ache kintu Variants e row nai, tar shob rong x size
 * combination row hisebe boshiye dey. stock khali thake, tumi number boshabe.
 * (Stock na boshale site e kono bodol hoy na; porjonto product ager moto cholbe.)
 */
function generateVariants() {
  const sh = sheet_(VARIANT_SHEET, VARIANT_HEADERS);
  sh.getRange("A2:C2000").setNumberFormat("@");
  const psh = ss_().getSheetByName("Products");
  if (!psh || psh.getLastRow() < 2) throw new Error("Products tab khali.");
  const values = psh.getDataRange().getDisplayValues();
  const head = values.shift().map((h) => h.trim().toLowerCase());
  const col = (n) => head.indexOf(n);
  const have = {};
  sh.getDataRange().getDisplayValues().slice(1).forEach((r) => { if (String(r[0]).trim()) have[String(r[0]).trim()] = true; });
  const split = (v) => String(v || "").split(/[,\n]+/).map((x) => x.trim()).filter(String);
  const rows = [];
  values.forEach((r) => {
    const id = String(r[col("id")]).trim();
    if (!id || have[id]) return;
    const colors = split(r[col("rong")]), sizes = split(r[col("size")]);
    if (!colors.length && !sizes.length) return;
    (colors.length ? colors : [""]).forEach((c) => (sizes.length ? sizes : [""]).forEach((s) => rows.push([id, c, s, "", ""])));
  });
  if (!rows.length) { Logger.log("Notun kono combination nai."); return; }
  const start = Math.max(sh.getLastRow(), 1) + 1;
  sh.getRange(start, 1, rows.length, VARIANT_HEADERS.length).setNumberFormat("@").setValues(rows);
  Logger.log(rows.length + " ta combination row boshano holo. Ekhon stock column e number dao.");
}

/** { productId: [ {color, size, stock} ] }  (stock number nai emon row bad) */
function sheetVariants_(book) {
  const sh = (book || ss_()).getSheetByName(VARIANT_SHEET);
  const out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  const values = sh.getDataRange().getDisplayValues();
  const head = values.shift().map((h) => h.trim().toLowerCase());
  const iId = head.indexOf("product_id"), iC = head.indexOf("rong"), iS = head.indexOf("size"), iK = head.indexOf("stock");
  if (iId < 0 || iK < 0) return out;
  const num = (v) => {
    const s = String(v).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[,\s]/g, "");
    return s === "" || isNaN(s) ? null : Number(s);
  };
  const seen = {};
  values.forEach((r) => {
    const id = num(r[iId]), stock = num(r[iK]);
    if (id === null || stock === null) return;
    const color = iC < 0 ? "" : String(r[iC]).trim(), size = iS < 0 ? "" : String(r[iS]).trim();
    const k = id + "|" + color + "|" + size;
    if (seen[k]) return;                          // ek-i combination dubar thakle prothom ta
    seen[k] = true;
    (out[id] = out[id] || []).push({ color: color, size: size, stock: Math.max(0, Math.floor(stock)) });
  });
  return out;
}

/** Variants tab er "baki" column = stock - bikri (Cancelled/বাতিল bad) */
function updateVariantBaki_(ssheet, sold) {
  const sh = ssheet.getSheetByName(VARIANT_SHEET);
  if (!sh || sh.getLastRow() < 2) return;
  const values = sh.getDataRange().getDisplayValues();
  const head = values.shift().map((h) => h.trim().toLowerCase());
  const iId = head.indexOf("product_id"), iC = head.indexOf("rong"), iS = head.indexOf("size"), iK = head.indexOf("stock");
  let col = head.indexOf("baki");
  if (iId < 0 || iK < 0) return;
  if (col < 0) {
    col = head.length;
    if (col >= sh.getMaxColumns()) sh.insertColumnAfter(sh.getMaxColumns());
    sh.getRange(1, col + 1).setValue("baki");
  }
  const num = (v) => {
    const s = String(v).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[,\s]/g, "");
    return s === "" || isNaN(s) ? null : Number(s);
  };
  const out = values.map((r) => {
    const id = num(r[iId]), stock = num(r[iK]);
    if (id === null || stock === null) return [""];
    const k = id + "|" + (iC < 0 ? "" : String(r[iC]).trim()) + "|" + (iS < 0 ? "" : String(r[iS]).trim());
    return [Math.max(0, stock - (Number(sold[k]) || 0))];
  });
  sh.getRange(2, col + 1, out.length, 1).setNumberFormat("0").setValues(out);
}
