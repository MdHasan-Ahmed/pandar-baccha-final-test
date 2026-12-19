/**
 * pandar Baccha: Google Apps Script (Web app)
 * Ei file Apps Script editor e paste hobe. Site e push korar dorkar nai.
 *
 * Ki kore:
 *  - POST (order)   : Turnstile + honeypot check, price/stock server e verify, Sheet e save, email
 *  - POST (contact) : Turnstile check, Sheet e save, email
 *  - POST (review)  : customer review Reviews sheet e "Pending" hishebe joma hoy. Tumi Status e "Approved" likhle site e dekhabe
 *  - GET ?action=stock   : kon product koto bikri hoyeche (site stock komate use kore)
 *  - GET ?action=reviews : Approved review gulo (product page ar home page e dekhabe)
 *  - GET ?action=offers  : Offers tab er Active offer gulo (home page er Offer Zone, Offers.gs)
 *  - GET ?action=combos  : Combos tab er Active combo gulo (home page er Combo Offer, Combos.gs)
 *  - POST (auth_*) : customer account — Sign Up / Sign In (OTP), Continue with Google, account er order list
 *                    Setup er niyom: ACCOUNT-SETUP.txt dekho
 *
 * Price, delivery charge ar stock ashe site er products.js ar site.config.json theke
 * (SITE_URL theke fetch kore), tai customer browser theke fake dam pathate parbe na.
 */

const CONFIG = {
  SITE_URL: "https://pandarbaccha.com/",
  OWNER_EMAIL: "pandarbacchabd@gmail.com",        // site.config.json fetch na hole eta use hobe
  FEES: { dhaka: 60, outside: 120 },               // site.config.json fetch na hole eta use hobe
  SHEET_ORDERS: "Orders",
  SHEET_ITEMS: "Items",
  SHEET_MESSAGES: "Messages",
  SHEET_REVIEWS: "Reviews",
  SHEET_CUSTOMERS: "Customers",
  SHEET_COUPONS: "Coupons",
  OTP_MINUTES: 10,                                 // OTP code koto minute thakbe
  OTP_PER_HOUR: 5,                                 // ek phone e ghontay max koyta code
  LOGIN_DAYS: 60,                                  // sign in koto din thakbe
  FIRST_SERIAL: 1001,                              // invoice/order serial PB-1001 theke shuru hobe
  MAX_LINES: 30,
  MAX_QTY_PER_PRODUCT: 20,
  RATE_LIMIT_PER_10MIN: 3                          // ek phone number theke 10 minute e max order
};

const ORDER_HEADERS = ["Time", "OrderID", "Name", "Phone", "Address", "Area", "Payment", "TrxID", "Note", "Items", "Subtotal", "Delivery", "Total", "Status", "CustomerID", "Coupon", "Discount"];
const ITEM_HEADERS = ["OrderID", "ProductID", "Product", "Color", "Size", "Qty", "UnitPrice", "ComboNo", "ComboSet"];   // ComboNo/ComboSet: combo order e, noile khali
const MSG_HEADERS = ["Time", "Name", "Phone", "Message"];
const CUSTOMER_HEADERS = ["Created", "CustomerID", "Name", "Phone", "Email", "Address", "Via", "PhoneVerified", "LastLogin", "PasswordHash"];
const COUPON_HEADERS = ["Code", "Type", "Value", "Min", "Max", "Expires", "MaxUses", "Status", "UsedBy", "OrderID"];   // Status: Active / Used / Disabled
const REVIEW_HEADERS = ["Time", "ReviewID", "ProductID", "Name", "Place", "Rating", "Text", "Status", "Reply"];   // Status: Pending / Approved / Rejected
const APPROVED = ["Approved", "অনুমোদিত"];
const CANCELLED = ["Cancelled", "বাতিল"];            // Orders sheet er Status e eta likhle stock ferot ashe
const RECEIVED = ["সম্পন্ন", "Delivered", "Received", "Completed"];   // customer order peye geche

// ---------------------------------------------------------------- setup
/** Prothombar editor theke ekbar Run koro: permission chaibe, sheet gulo toiri hobe. */
function setup() {
  ss_();
  sheet_(CONFIG.SHEET_ORDERS, ORDER_HEADERS);
  sheet_(CONFIG.SHEET_ITEMS, ITEM_HEADERS);
  sheet_(CONFIG.SHEET_MESSAGES, MSG_HEADERS);
  sheet_(CONFIG.SHEET_REVIEWS, REVIEW_HEADERS);
  sheet_(CONFIG.SHEET_CUSTOMERS, CUSTOMER_HEADERS);
  setupVariants();
  couponSetup_();
  secret_();
  UrlFetchApp.fetch(CONFIG.SITE_URL, { muteHttpExceptions: true });
  MailApp.getRemainingDailyQuota();
  Logger.log("Setup thik ache. TURNSTILE_SECRET: " + (prop_("TURNSTILE_SECRET") ? "dewa ache" : "DEWA NAI (Project Settings > Script properties e dao)"));
  Logger.log("OTP jabe: " + otpChannel_() + " | GOOGLE_CLIENT_ID: " + (prop_("GOOGLE_CLIENT_ID") ? "dewa ache" : "dewa nai (Continue with Google bondho thakbe)"));
}

// ---------------------------------------------------------------- web app
function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  if (action === "products") return json_({ ok: true, products: sheetProducts_() });
  if (action === "stock") return json_({ ok: true, sold: soldMap_() });
  if (action === "reviews") return json_({ ok: true, reviews: approvedReviews_() });
  if (action === "offers") return json_({ ok: true, offers: offersLive_() });
  if (action === "combos") return json_({ ok: true, combos: combosLive_() });
  if (action === "authcfg") return json_({ ok: true, channel: otpChannel_() });
  return json_({ ok: true });
}

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // Honeypot: bot bhore dile chupchap "ok" dekhai, kichu save kori na
    if (d.website) return json_({ ok: true });

    // Account: shudhu code pathanor shomoy captcha lage (onno gulo OTP/Google/token diye surokkhito)
    if (typeof d.type === "string" && d.type.indexOf("auth_") === 0) {
      if ((d.type === "auth_otp" || d.type === "auth_login") && !verifyTurnstile_(d.token)) return json_({ ok: false, error: "captcha" });
      return json_(handleAuth_(d));
    }

    // Coupon check e captcha lage na (captcha token ekbar-i cholte pare, order er jonno rakhi). Rate limit ache.
    if (d.type === "coupon_check") return json_(handleCouponCheck_(d));

    if (!verifyTurnstile_(d.token)) return json_({ ok: false, error: "captcha" });

    if (d.type === "contact") return json_(handleContact_(d));
    if (d.type === "review") return json_(handleReview_(d));
    if (d.type === "track") return json_(handleTrack_(d));
    return json_(handleOrder_(d));
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "server" });
  }
}

// ---------------------------------------------------------------- track
/** OrderID ar phone duto milleo shudhu status, item ar total ferot dei (nam/thikana na) */
function handleTrack_(d) {
  const id = clean_(d.id, 20).toUpperCase();
  const last10 = (v) => String(v).replace(/\D/g, "").slice(-10);   // Sheet shurur 0 fele dileo milbe
  const phone = last10(d.phone);
  const sh = ss_().getSheetByName(CONFIG.SHEET_ORDERS);
  const r = sh && phone.length === 10 && sh.getDataRange().getValues().slice(1)
    .filter((x) => String(x[1]).toUpperCase() === id && last10(x[3]) === phone)[0];
  if (!r) return { ok: false, error: "not_found" };
  return { ok: true, order: {
    id: id,
    date: r[0] instanceof Date ? Utilities.formatDate(r[0], "Asia/Dhaka", "dd-MM-yyyy") : "",
    items: String(r[9]).split(" | "),
    total: Number(r[12]) || 0,
    status: String(r[13]).trim()
  } };
}

/** Editor theke ekbar Run koro: Status column e dropdown boshbe */
function statusDropdown() {
  const rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["নতুন", "ডেলিভারি ম্যানের কাছে", "সম্পন্ন", "বাতিল"], true).build();
  sheet_(CONFIG.SHEET_ORDERS, ORDER_HEADERS).getRange("N2:N2000").setDataValidation(rule);
}

// ---------------------------------------------------------------- contact
function handleContact_(d) {
  const name = clean_(d.name, 100), phone = clean_(d.phone, 30), message = clean_(d.message, 2000);
  if (!name || !phone || !message) return { ok: false, error: "invalid" };
  sheet_(CONFIG.SHEET_MESSAGES, MSG_HEADERS).appendRow([new Date(), safe_(name), safe_(phone), safe_(message)]);
  MailApp.sendEmail({
    to: cfg_().email,
    subject: "New message: " + name,
    body: "Name: " + name + "\nPhone: " + phone + "\n\n" + message
  });
  return { ok: true };
}

// ---------------------------------------------------------------- review
function handleReview_(d) {
  const res = validateReview_(d, products_());
  if (!res.ok) return res;
  const r = res.review;

  // Spam atkate: sob mile 10 minute e max 8 ta notun review
  const cache = CacheService.getScriptCache();
  const n = Number(cache.get("rate_review") || 0);
  if (n >= 8) return { ok: false, error: "rate" };
  cache.put("rate_review", String(n + 1), 600);

  const sh = sheet_(CONFIG.SHEET_REVIEWS, REVIEW_HEADERS);
  // Same lekha dubar na
  const dup = sh.getDataRange().getValues().slice(1).some((x) => String(x[2]) === String(r.product) && String(x[3]) === r.name && String(x[6]) === r.text);
  if (dup) return { ok: true };                       // dubar dile chupchap ok, abar save kori na

  const id = "RV-" + Utilities.getUuid().slice(0, 6).toUpperCase();
  sh.appendRow([new Date(), id, r.product, safe_(r.name), safe_(r.place), r.rating, safe_(r.text), "Pending"]);
  MailApp.sendEmail({
    to: cfg_().email,
    subject: "New review (Pending): " + r.productName,
    body: r.productName + "\n" + "★".repeat(r.rating) + "\n" + r.name + (r.place ? ", " + r.place : "") + "\n\n" + r.text +
      "\n\nApprove korte Reviews sheet e Status e Approved likho."
  });
  return { ok: true };
}

/** Pure function. Return { ok:true, review } ba { ok:false, error } */
function validateReview_(d, products) {
  const p = products.filter((x) => x.id === Number(d.product))[0];
  const name = clean_(d.name, 60), place = clean_(d.place, 60), text = clean_(d.text, 600);
  const rating = Number(d.rating);
  if (!p) return { ok: false, error: "invalid" };
  if (!name || text.length < 10) return { ok: false, error: "invalid" };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, error: "invalid" };
  if (/https?:\/\/|www\./i.test(text + " " + name + " " + place)) return { ok: false, error: "invalid" };   // link dile spam dhora hobe
  return { ok: true, review: { product: p.id, productName: p.name, name: name, place: place, rating: rating, text: text } };
}

/** Approved review gulo, notun age. 60 sec cache. */
function approvedReviews_() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get("reviews_json");
  if (hit) return JSON.parse(hit);
  const sh = ss_().getSheetByName(CONFIG.SHEET_REVIEWS);
  let list = [];
  if (sh) {
    list = sh.getDataRange().getValues().slice(1)
      .filter((r) => APPROVED.includes(String(r[7]).trim()))
      .map((r) => ({
        id: String(r[1]), product: Number(r[2]) || 0, name: String(r[3]), place: String(r[4]),
        rating: Number(r[5]) || 5, text: String(r[6]), reply: String(r[8] || ""),
        date: r[0] instanceof Date ? Utilities.formatDate(r[0], "Asia/Dhaka", "yyyy-MM-dd") : ""
      }))
      .reverse().slice(0, 100);
  }
  try { cache.put("reviews_json", JSON.stringify(list), 60); } catch (e) {}
  return list;
}

// ---------------------------------------------------------------- order
function handleOrder_(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);                               // ek shathe duto order hole stock bhul na hoy
  try {
    const cfg = cfg_();
    if (d.coupon) cfg.coupons = couponsFromSheet_();     // lock er bhitore fresh poro, tai duto order ek code pabe na
    const products = products_();
    const sold = soldMap_(true);
    if (Array.isArray(d.items) && d.items.some((i) => i && Number(i.combo))) cfg.combos = combosForOrder_();   // combo thakle Combos tab theke ekhon-ei verify

    const res = validateOrder_(d, products, sold, cfg);
    if (!res.ok) return res;
    const o = res.order;

    const orders = sheet_(CONFIG.SHEET_ORDERS, ORDER_HEADERS);
    const items = sheet_(CONFIG.SHEET_ITEMS, ITEM_HEADERS);

    // Ager-i save hoye gele (customer abar chaple) ager Order No-i ferot dei, notun order hoy na
    const cache = CacheService.getScriptCache();
    const prev = cache.get("ref_" + o.ref);
    if (prev) return JSON.parse(prev);

    // Same TrxID dubar na
    const existing = orders.getDataRange().getValues().slice(1);
    if (o.trxid && existing.some((r) => String(r[7]).toUpperCase() === o.trxid.toUpperCase())) return { ok: false, error: "trx_used" };

    // Rate limit (phone onujayi)
    const rk = "rate_" + o.phone;
    const n = Number(cache.get(rk) || 0);
    if (n >= CONFIG.RATE_LIMIT_PER_10MIN) return { ok: false, error: "rate" };
    cache.put(rk, String(n + 1), 600);

    o.id = nextOrderId_(orders);                       // serial: PB-1001, PB-1002 ...
    const now = new Date();
    const itemsText = o.items.map((i) => i.name + variantText_(i) + " x " + i.qty + comboTag_(i)).join(" | ");
    orders.appendRow([now, o.id, safe_(o.name), safe_(o.phone), safe_(o.address), o.area === "dhaka" ? "ঢাকার ভিতরে" : "ঢাকার বাইরে",
      o.pay, o.trxid, safe_(o.note), itemsText, o.subtotal, o.fee, o.total, "নতুন", customerFromToken_(d.auth), o.coupon, o.discount]);
    o.items.forEach((i) => items.appendRow([o.id, i.id, i.name, i.color, i.size, i.qty, i.price, i.combo || "", i.combo ? i.set : ""]));
    if (o.coupon) { try { markCouponUsed_(o.coupon, o.phone, o.id); } catch (err) { console.error(err); } }

    CacheService.getScriptCache().remove("sold_map");   // stock notun kore hishab hobe
    CacheService.getScriptCache().remove(COMBO_CACHE);  // combo er "baki set" o bodle jay
    SpreadsheetApp.flush();
    try { updateBaki(); } catch (err) { console.error(err); }   // Products tab er "baki" column

    MailApp.sendEmail({ to: cfg.email, subject: "New order " + o.id, body: orderText_(o) });
    const result = { ok: true, id: o.id, date: Utilities.formatDate(now, "Asia/Dhaka", "dd-MM-yyyy hh:mm a") };
    cache.put("ref_" + o.ref, JSON.stringify(result), 21600);
    return result;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Prottek notun order e ekta kore serial number: PB-1001, PB-1002 ...
 * Lock (handleOrder_) er bhitore chale, tai duto order kokhono ek number pabe na.
 * Prothombar Orders sheet e jotodur PB-<number> ache tar porer number theke shuru hoy.
 */
function nextOrderId_(ordersSheet) {
  const props = PropertiesService.getScriptProperties();
  let n = Number(props.getProperty("ORDER_SEQ"));
  if (!n) {
    n = CONFIG.FIRST_SERIAL - 1;
    ordersSheet.getDataRange().getValues().slice(1).forEach((r) => {
      const m = /^PB-(\d+)$/.exec(String(r[1]));
      if (m && Number(m[1]) > n) n = Number(m[1]);
    });
  }
  n += 1;
  props.setProperty("ORDER_SEQ", String(n));
  return "PB-" + n;
}

/**
 * Pure function (Sheet/mail chhuye na). Client er pathano dam/total gnore kore server er data diye hishab kore.
 * Return: { ok:true, order } ba { ok:false, error, product? }
 */
function validateOrder_(d, products, sold, cfg) {
  const name = clean_(d.name, 100), phone = clean_(d.phone, 30), address = clean_(d.address, 500), note = clean_(d.note, 500);
  if (!name || !address) return { ok: false, error: "invalid" };
  if (!/^(\+?88)?01[3-9][0-9]{8}$/.test(phone)) return { ok: false, error: "invalid_phone" };
  // ref = browser er toiri ekta ek-bar-er key (network fail hoye abar chaple notun order na hoy). Asol Order No server dei.
  const ref = String(d.ref || d.id || "").replace(/[^A-Z0-9]/g, "");
  if (!/^[A-Z0-9]{6,16}$/.test(ref)) return { ok: false, error: "invalid" };
  if (!["dhaka", "outside"].includes(d.area)) return { ok: false, error: "invalid" };
  if (!["cod", "bkash", "nagad"].includes(d.pay)) return { ok: false, error: "invalid" };

  let trxid = "";
  if (d.pay !== "cod") {
    trxid = clean_(d.trxid, 20);
    if (!/^[A-Za-z0-9]{6,20}$/.test(trxid)) return { ok: false, error: "invalid_trx" };
  }

  if (!Array.isArray(d.items) || !d.items.length || d.items.length > CONFIG.MAX_LINES) return { ok: false, error: "invalid" };

  const byId = {};
  products.forEach((p) => { byId[p.id] = p; });

  const wanted = {};                                   // product id -> mot qty (alada color/size mile)
  const lines = [];
  for (const it of d.items) {
    const p = byId[Number(it.id)];
    const qty = Number(it.qty);
    if (!p || !Number.isInteger(qty) || qty < 1 || qty > CONFIG.MAX_QTY_PER_PRODUCT) return { ok: false, error: "invalid" };

    const colors = Array.isArray(p.colors) ? p.colors : [], sizes = Array.isArray(p.sizes) ? p.sizes : [];
    // Combo line: ekta line = 1 pcs, option-chhara product, combo number + set number thakte hobe
    const cno = Number(it.combo) || 0, cset = Number(it.set) || 0;
    if (cno && (!Number.isInteger(cno) || !Number.isInteger(cset) || cset < 1 || cset > CONFIG.MAX_QTY_PER_PRODUCT || qty !== 1)) return { ok: false, error: "combo", product: p.name };
    const color = String(it.color || ""), size = String(it.size || "");
    if (colors.length ? !colors.includes(color) : color) return { ok: false, error: "invalid_option", product: p.name };
    if (sizes.length ? !sizes.includes(size) : size) return { ok: false, error: "invalid_option", product: p.name };

    wanted[p.id] = (wanted[p.id] || 0) + qty;
    if (wanted[p.id] > CONFIG.MAX_QTY_PER_PRODUCT) return { ok: false, error: "invalid" };
    lines.push({ id: p.id, name: p.name, color: color, size: size, qty: qty, price: Number(p.price), combo: cno, set: cno ? cset : 0 });
  }

  // Combo set gulo: combo ekhon chalu ache? set e thik shob product (ekbar kore) ache? Tahole combo dam shob product e bhag kori.
  // Bhag korar niyom (browser er cart-core.js priced() er sathe hubohu ek): product id baro-hishab e sajiye, prottek ta = round(dam * combo dam / mot), shesh ta baki ta.
  const groups = {};
  lines.forEach((l) => { if (l.combo) (groups[l.combo + "." + l.set] = groups[l.combo + "." + l.set] || []).push(l); });
  for (const gk in groups) {
    const g = groups[gk], def = (cfg.combos || []).find((c) => c.no === g[0].combo);
    if (!def) return { ok: false, error: "combo", product: g[0].name };
    const have = g.map((l) => l.id).sort((a, b) => a - b), want = def.ids.slice().sort((a, b) => a - b);
    if (have.length !== want.length || have.some((x, i) => x !== want[i])) return { ok: false, error: "combo", product: def.title };
    g.sort((a, b) => a.id - b.id);
    const sum = g.reduce((s, l) => s + l.price, 0);
    if (!(def.price > 0 && def.price < sum)) return { ok: false, error: "combo", product: def.title };
    let left = def.price;
    g.forEach((l, i) => {
      l.regular = l.price;
      l.price = i === g.length - 1 ? left : Math.round((l.price * def.price) / sum);
      left -= l.price;
    });
  }

  // Variant stock check: product e Variants tab er row thakle prottek rong x size er alada stock
  const wantedV = {};
  lines.forEach((l) => { const k = l.id + "|" + l.color + "|" + l.size; wantedV[k] = (wantedV[k] || 0) + l.qty; });
  for (const k in wantedV) {
    const p = byId[k.split("|")[0]];
    if (!p || !Array.isArray(p.variants) || !p.variants.length) continue;
    const parts = k.split("|");
    const v = p.variants.find((x) => x.color === parts[1] && x.size === parts[2]);
    const left = v ? v.stock - (Number(sold[k]) || 0) : 0;
    if (wantedV[k] > left) return { ok: false, error: "stock", product: p.name };
  }

  // Stock check (server er sold hishab diye)
  for (const id in wanted) {
    const p = byId[id];
    if (p.stock === false) return { ok: false, error: "stock", product: p.name };
    if (typeof p.stock === "number" && wanted[id] > p.stock - (Number(sold[id]) || 0)) return { ok: false, error: "stock", product: p.name };
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const fee = Number(cfg.fees[d.area]);
  let discount = 0, couponCode = "", couponDef = null;
  const rawCoupon = clean_(d.coupon, 30).toUpperCase();
  if (rawCoupon) {
    const cr = applyCoupon_(cfg.coupons, rawCoupon, subtotal, cfg.today || new Date().toISOString().slice(0, 10), phone);
    if (!cr.ok) return { ok: false, error: "coupon_" + cr.error };
    discount = cr.discount; couponCode = cr.code; couponDef = cr.coupon;
  }
  const total = subtotal - discount + fee;

  // Browser e customer ja dekhechhe tar sathe mile na? (dam bodle gele)
  if (Number(d.total) !== total) return { ok: false, error: "price" };

  return { ok: true, order: { ref: ref, name: name, phone: phone, address: address, note: note, area: d.area, pay: d.pay, trxid: trxid, items: lines, subtotal: subtotal, fee: fee, total: total, coupon: couponCode, discount: discount } };
}

function orderText_(o) {
  const AREA = { dhaka: "ঢাকার ভিতরে", outside: "ঢাকার বাইরে" };
  const PAY = { cod: "Cash on Delivery", bkash: "bKash", nagad: "Nagad" };
  const tk = (n) => "৳" + n;
  return [
    "Order " + o.id, "",
    "Name: " + o.name,
    "Phone: " + o.phone,
    "Address: " + o.address,
    "Area: " + AREA[o.area],
    "Payment: " + PAY[o.pay],
    o.trxid ? "TrxID: " + o.trxid : null,
    o.note ? "Note: " + o.note : null,
    ""
  ].concat(o.items.map((i) => i.name + variantText_(i) + " x " + i.qty + " = " + tk(i.price * i.qty) + comboTag_(i)))
   .concat(["", "Subtotal: " + tk(o.subtotal), o.discount ? "Coupon " + o.coupon + ": -" + tk(o.discount) : null, "Delivery: " + tk(o.fee), "Total: " + tk(o.total)])
   .filter((l) => l !== null).join("\n");
}

function comboTag_(i) { return i.combo ? "  [কম্বো " + i.combo + ", সেট " + i.set + "]" : ""; }

function variantText_(i) {
  const v = [i.color && "রঙ: " + i.color, i.size && "সাইজ: " + i.size].filter(Boolean).join(", ");
  return v ? " (" + v + ")" : "";
}

// ---------------------------------------------------------------- stock (sold count)
/** { productId: koyta bikri } (Cancelled order bad). 60 sec cache. */
function soldMap_(fresh, book) {
  const cache = CacheService.getScriptCache();
  if (!fresh) {
    const c = cache.get("sold_map");
    if (c) return JSON.parse(c);
  }
  const ssheet = book || ss_();
  const oSheet = ssheet.getSheetByName(CONFIG.SHEET_ORDERS), iSheet = ssheet.getSheetByName(CONFIG.SHEET_ITEMS);
  const map = {};
  if (oSheet && iSheet) {
    const status = {};
    oSheet.getDataRange().getValues().slice(1).forEach((r) => { status[String(r[1])] = String(r[13]).trim(); });
    iSheet.getDataRange().getValues().slice(1).forEach((r) => {
      if (CANCELLED.includes(status[String(r[0])])) return;
      const q = Number(r[5] || 0);
      map[r[1]] = (map[r[1]] || 0) + q;
      const vk = r[1] + "|" + String(r[3]).trim() + "|" + String(r[4]).trim();   // rong x size er alada hishab
      map[vk] = (map[vk] || 0) + q;
    });
  }
  cache.put("sold_map", JSON.stringify(map), 60);
  return map;
}

// ---------------------------------------------------------------- baki (Products tab e koto pcs ache)
/** baki = stock - bikri (Cancelled/বাতিল bad). Editor theke Run korleo hoy. */
function updateBaki(book) {
  const ssheet = book && book.getSheetByName ? book : ss_();
  const sh = ssheet.getSheetByName("Products");
  if (!sh || sh.getLastRow() < 2) return;
  const values = sh.getDataRange().getDisplayValues();
  const head = values.shift().map((h) => h.trim().toLowerCase());
  const idCol = head.indexOf("id"), stockCol = head.indexOf("stock");
  if (idCol < 0 || stockCol < 0) return;
  const sold = soldMap_(true, ssheet);
  try { updateVariantBaki_(ssheet, sold); } catch (err) { console.error(err); }
  const vmap = sheetVariants_(ssheet);           // Variants thakle product er stock = combination gulor jog
  let col = head.indexOf("baki");
  if (col < 0) {                                  // column na thakle sheshe toiri kore
    col = head.length;
    if (col >= sh.getMaxColumns()) sh.insertColumnAfter(sh.getMaxColumns());
    sh.getRange(1, col + 1).setValue("baki");
  }
  const num = (v) => {
    const s = String(v).replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).replace(/[,\s]/g, "");
    return s === "" || isNaN(s) ? null : Number(s);
  };
  const out = values.map((r) => {
    const id = num(r[idCol]);
    const vs = vmap[id];
    const stock = vs && vs.length ? vs.reduce((t, x) => t + x.stock, 0) : num(r[stockCol]);
    return [id === null || stock === null ? "" : Math.max(0, stock - (sold[id] || 0))];
  });
  sh.getRange(2, col + 1, out.length, 1).setNumberFormat("0").setValues(out);
}

/** Sheet e hate kichu bodlale (Status, stock) baki nije nije update hoy */
function onEdit(e) {
  const name = e.range.getSheet().getName();
  if (name === CONFIG.SHEET_ORDERS || name === CONFIG.SHEET_ITEMS || name === "Products" || name === "Variants") updateBaki(e.source);
}

// ---------------------------------------------------------------- site data (price, stock, fee)
function products_() {
  const list = sheetProducts_();
  if (list.length) return list;               // Sheet khali thakle purono products.js
  const txt = fetchCached_("products.js", "products_js", 300);
  // products.js er bhitore `const PRODUCTS = [...]` ache; sheta chalie array ferot ani
  return new Function(txt + "\n;return PRODUCTS;")();
}

function cfg_() {
  try {
    const c = JSON.parse(fetchCached_("site.config.json", "site_cfg", 300));
    return { email: c.email || CONFIG.OWNER_EMAIL, fees: { dhaka: c.deliveryDhaka, outside: c.deliveryOutside }, today: todayBD_() };
  } catch (e) {
    return { email: CONFIG.OWNER_EMAIL, fees: CONFIG.FEES, today: todayBD_() };
  }
}

function todayBD_() { return Utilities.formatDate(new Date(), "Asia/Dhaka", "yyyy-MM-dd"); }

// ---------------------------------------------------------------- coupon (Google Sheet er "Coupons" tab)
function couponSetup_() {
  const sh = sheet_(CONFIG.SHEET_COUPONS, COUPON_HEADERS);
  sh.getRange("I2:J2000").setNumberFormat("@");                      // phone er shuru r 0 jate na jay
  sh.getRange("H2:H2000").setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(["Active", "Used", "Disabled"], true).build());
  if (sh.getLastRow() < 2) sh.appendRow(["SAMPLE100", "flat", 100, 500, "", "2027-12-31", 1, "Disabled", "", ""]);   // namuna: Status Active korle kaj korbe
}

function expiryStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, "Asia/Dhaka", "yyyy-MM-dd");
  const s = String(v == null ? "" : v).trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const t = new Date(s);
  return isNaN(t.getTime()) ? "0000-00-00" : Utilities.formatDate(t, "Asia/Dhaka", "yyyy-MM-dd");   // bujhte na parle meyad shesh dhora hoy (surokkhito dik)
}

/** Sheet er shob coupon: [{ code, type, value, min, max, expires, maxUses, status: ACTIVE|USED|DISABLED, phones, uses }] */
function couponsFromSheet_() {
  const rows = sheet_(CONFIG.SHEET_COUPONS, COUPON_HEADERS).getDataRange().getValues().slice(1);
  const list = (v) => String(v == null ? "" : v).split(/[,\s]+/).filter(Boolean);
  return rows.filter((r) => String(r[0]).trim()).map((r) => {
    const st = String(r[7] || "").trim().toUpperCase();
    const ty = String(r[1] || "").trim().toLowerCase();
    return {
      code: String(r[0]).trim().toUpperCase(),
      type: (ty === "percent" || ty === "percentage" || ty === "%") ? "percent" : "flat",
      value: Number(r[2]) || 0,
      min: Number(r[3]) || 0,
      max: Number(r[4]) || 0,
      expires: expiryStr_(r[5]),
      maxUses: Number(r[6]) > 0 ? Number(r[6]) : 1,
      status: st === "" || st === "ACTIVE" ? "ACTIVE" : st === "USED" ? "USED" : "DISABLED",
      phones: list(r[8]).map(last10_),
      uses: Math.max(list(r[9]).length, list(r[8]).length)
    };
  });
}

/** Coupon hishab. Return { ok, code, discount, coupon } ba { ok:false, error: invalid|used|expired|min } */
function applyCoupon_(coupons, code, subtotal, today, phone) {
  const c = (coupons || []).filter((x) => x.code === code)[0];
  if (!c) return { ok: false, error: "invalid" };
  if (c.status === "USED") return { ok: false, error: "used" };
  if (c.status !== "ACTIVE") return { ok: false, error: "invalid" };
  if (c.expires && today > c.expires) return { ok: false, error: "expired" };
  if (c.min && subtotal < c.min) return { ok: false, error: "min", min: c.min };
  if (phone && c.maxUses > 1 && c.phones.indexOf(last10_(phone)) >= 0) return { ok: false, error: "used" };   // ek jon ek coupon ekbar-i
  let d = c.type === "percent" ? Math.floor(subtotal * c.value / 100) : c.value;
  if (c.max) d = Math.min(d, c.max);
  d = Math.max(0, Math.min(d, subtotal));
  return { ok: true, code: c.code, discount: d, coupon: c };
}

function handleCouponCheck_(d) {
  const cache = CacheService.getScriptCache();
  const rk = "cprate_" + Math.floor(Date.now() / 60000);          // code guess thekano: minute e max 60 ta check
  const n = Number(cache.get(rk) || 0);
  if (n >= 60) return { ok: false, error: "rate" };
  cache.put(rk, String(n + 1), 120);
  const code = clean_(d.code, 30).toUpperCase(), subtotal = Number(d.subtotal);
  if (!code || !(subtotal >= 0)) return { ok: false, error: "invalid" };
  const r = applyCoupon_(couponsFromSheet_(), code, subtotal, todayBD_(), "");
  if (!r.ok) return { ok: false, error: r.error, min: r.min };
  const c = r.coupon;
  return { ok: true, code: r.code, discount: r.discount, type: c.type, value: c.value, max: c.max, min: c.min };
}

/** Order save hoye gele: coupon e phone + OrderID likhe, limit sesh hole Status = Used */
function markCouponUsed_(code, phone, orderId) {
  const sh = sheet_(CONFIG.SHEET_COUPONS, COUPON_HEADERS);
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]).trim().toUpperCase() !== code) continue;
    const add = (old, v) => String(old == null ? "" : old).split(/[,\s]+/).filter(Boolean).concat(String(v)).join(", ");
    const phones = add(rows[i][8], phone), ids = add(rows[i][9], orderId);
    const uses = ids.split(", ").length, max = Number(rows[i][6]) > 0 ? Number(rows[i][6]) : 1;
    sh.getRange(i + 1, 9, 1, 2).setNumberFormat("@").setValues([[phones, ids]]);
    if (uses >= max) sh.getRange(i + 1, 8).setValue("Used");
    return;
  }
}

function fetchCached_(file, key, seconds) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(key);
  if (hit) return hit;
  const res = UrlFetchApp.fetch(CONFIG.SITE_URL + file + "?t=" + Date.now(), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) throw new Error(file + " fetch hoy ni: " + res.getResponseCode());
  const txt = res.getContentText();
  try { cache.put(key, txt, seconds); } catch (e) {}   // 100KB er boro hole cache hobe na, tate kono khoti nai
  return txt;
}

// ---------------------------------------------------------------- helpers
function verifyTurnstile_(token) {
  const secret = prop_("TURNSTILE_SECRET");
  if (!secret || !token) return false;
  const res = UrlFetchApp.fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "post",
    payload: { secret: secret, response: token },
    muteHttpExceptions: true
  });
  try { return JSON.parse(res.getContentText()).success === true; } catch (e) { return false; }
}

function ss_() {
  const id = prop_("SHEET_ID");
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
}

function sheet_(name, headers) {
  const s = ss_();
  let sh = s.getSheetByName(name);
  if (!sh) {
    sh = s.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    return sh;
  }
  const first = sh.getRange(1, 1, 1, headers.length).getValues()[0].map(String);
  // Notun column (jemon CustomerID) sheshe jog hole purono sheet e nije nije header boshiye dei
  let k = 0;
  while (k < headers.length && first[k] === headers[k]) k++;
  if (k > 0 && k < headers.length && first.slice(k).every((x) => x === "")) {
    sh.getRange(1, k + 1, 1, headers.length - k).setValues([headers.slice(k)]);
    return sh;
  }
  if (first.join("|") !== headers.join("|")) {
    throw new Error("Sheet '" + name + "' er column gulo alada. CONFIG e sheet er notun nam dao ba purono sheet er nam bodlao.");
  }
  return sh;
}

function prop_(k) { return PropertiesService.getScriptProperties().getProperty(k); }
function clean_(v, max) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max); }
/** Sheet e = + - @ diye shuru hole formula hishebe chalte pare, tai ' diye ageh dei */
function safe_(v) { return /^[=+\-@]/.test(String(v)) ? "'" + v : v; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }


// ================================================================ customer account
/*
 * Sign Up : nam + phone + thikana (+ email jotokkhon OTP email e jay) -> OTP -> Customers sheet e notun row
 * Sign In : phone + email + password -> login (password bhule gele / na thakle: phone + email -> OTP -> login, sathe notun password dewa jay)
 * Google  : Google account verify kore; prothombar phone + thikana chay
 * Login token: HMAC diye sign kora (AUTH_SECRET), server e kono session save hoy na
 *
 * OTP kothay jabe (Script property OTP_CHANNEL):
 *   "email"    (default) : customer er email e (free, MailApp)
 *   "textbee"  : nijer Android phone er SIM theke SMS  -> TEXTBEE_API_KEY, TEXTBEE_DEVICE_ID
 *   "smsnetbd" : sms.net.bd theke SMS                   -> SMSNETBD_API_KEY
 */
function handleAuth_(d) {
  switch (d.type) {
    case "auth_otp": return authSendOtp_(d);
    case "auth_login": return authLogin_(d);
    case "auth_verify": return authVerify_(d);
    case "auth_google": return authGoogle_(d);
    case "auth_google_finish": return authGoogleFinish_(d);
    case "auth_me": return authMe_(d);
  }
  return { ok: false, error: "invalid" };
}

function otpChannel_() {
  const c = String(prop_("OTP_CHANNEL") || "email").trim().toLowerCase();
  return ["email", "textbee", "smsnetbd"].indexOf(c) >= 0 ? c : "email";
}
const isSms_ = () => otpChannel_() !== "email";

function authSendOtp_(d) {
  const mode = d.mode === "signup" ? "signup" : "signin";
  const phone = normPhone_(d.phone);
  if (!phone) return { ok: false, error: "invalid_phone" };

  // Sign Up ar Sign In duto te-i phone + email dutoi lagbe
  const email = clean_(d.email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "invalid_email" };

  const cust = findCustomer_((r) => last10_(r[3]) === last10_(phone));
  if (mode === "signup") {
    if (cust) return { ok: false, error: "exists" };
    if (findCustomer_((r) => String(r[4]).toLowerCase() === email)) return { ok: false, error: "email_exists" };
  } else {
    if (!cust) return { ok: false, error: "no_account" };
    const saved = String(cust.row[4] || "").toLowerCase();
    // ager SMS-only account e email na thakle prothom sign in e dewa email ta save hobe (OTP phone e jay)
    if (saved && saved !== email) return { ok: false, error: "mismatch" };
    if (!saved && !isSms_()) return { ok: false, error: "no_email" };
    if (!saved && findCustomer_((r) => String(r[4]).toLowerCase() === email)) return { ok: false, error: "email_exists" };
  }

  const cache = CacheService.getScriptCache();
  const nk = "otpn_" + last10_(phone);
  const n = Number(cache.get(nk) || 0);
  if (n >= CONFIG.OTP_PER_HOUR) return { ok: false, error: "rate" };
  cache.put(nk, String(n + 1), 3600);

  const code = otpCode_();
  cache.put(otpKey_(mode, phone), JSON.stringify({ h: hash_(code + phone), email: email, tries: 0 }), CONFIG.OTP_MINUTES * 60);

  const msg = "pandar Baccha ভেরিফিকেশন কোড: " + code + "। " + CONFIG.OTP_MINUTES + " মিনিট পর্যন্ত কাজ করবে। কাউকে এই কোড দেবেন না।";
  try {
    if (isSms_()) sendSms_(phone, msg);
    else MailApp.sendEmail({ to: email, name: "pandar Baccha", subject: "আপনার ভেরিফিকেশন কোড: " + code, body: msg });
  } catch (err) {
    console.error(err);
    cache.remove(otpKey_(mode, phone));
    return { ok: false, error: "send_failed" };
  }
  return { ok: true, channel: isSms_() ? "sms" : "email", to: isSms_() ? maskPhone_(phone) : maskEmail_(email) };
}

function authVerify_(d) {
  const mode = d.mode === "signup" ? "signup" : "signin";
  const phone = normPhone_(d.phone);
  const code = String(d.code || "").replace(/\D/g, "");
  if (!phone || code.length !== 6) return { ok: false, error: "wrong_code" };
  const pw = String(d.password || "");
  // Sign Up e password lagbe; Sign In (OTP) e dile notun password set hobe
  if ((mode === "signup" || pw) && (pw.length < 6 || pw.length > 64)) return { ok: false, error: "weak_password" };

  const cache = CacheService.getScriptCache();
  const key = otpKey_(mode, phone);
  let rec = null;
  try { rec = JSON.parse(cache.get(key) || "null"); } catch (e) {}
  if (!rec) return { ok: false, error: "expired" };
  if (rec.h !== hash_(code + phone)) {
    rec.tries++;
    if (rec.tries >= 5) cache.remove(key); else cache.put(key, JSON.stringify(rec), CONFIG.OTP_MINUTES * 60);
    return { ok: false, error: rec.tries >= 5 ? "expired" : "wrong_code" };
  }

  if (mode === "signup") {
    const name = clean_(d.name, 60), address = clean_(d.address, 300);
    if (name.length < 2 || address.length < 8) return { ok: false, error: "invalid" };
    const res = createCustomer_({ name: name, phone: phone, email: rec.email, address: address, via: "Phone", verified: isSms_(), pwHash: pwMake_(pw) });
    if (!res.ok) return res;
    cache.remove(key);
    return loginResult_(res.row);
  }

  cache.remove(key);
  const cust = findCustomer_((r) => last10_(r[3]) === last10_(phone));
  if (!cust) return { ok: false, error: "no_account" };
  const sh = cust.sheet;
  if (!cust.row[4] && rec.email) { sh.getRange(cust.index, 5).setValue(rec.email); cust.row[4] = rec.email; }
  if (pw) sh.getRange(cust.index, 10).setValue(pwMake_(pw));
  sh.getRange(cust.index, 9).setValue(new Date());
  if (isSms_() && cust.row[7] !== true) { sh.getRange(cust.index, 8).setValue(true); cust.row[7] = true; }
  return loginResult_(cust.row);
}

/** Phone + email + password diye sign in. Ek phone e 15 minute e max 5 bar vul kora jabe */
function authLogin_(d) {
  const phone = normPhone_(d.phone);
  if (!phone) return { ok: false, error: "invalid_phone" };
  const email = clean_(d.email, 120).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "invalid_email" };
  const pw = String(d.password || "");
  if (!pw || pw.length > 64) return { ok: false, error: "bad_login" };

  const cache = CacheService.getScriptCache();
  const fk = "pwf_" + last10_(phone);
  const n = Number(cache.get(fk) || 0);
  if (n >= 5) return { ok: false, error: "login_rate" };

  const cust = findCustomer_((r) => last10_(r[3]) === last10_(phone));
  if (!cust || String(cust.row[4] || "").toLowerCase() !== email) { cache.put(fk, String(n + 1), 900); return { ok: false, error: "bad_login" }; }
  const stored = String(cust.row[9] || "");
  if (!stored) return { ok: false, error: "no_password" };
  if (!pwCheck_(pw, stored)) { cache.put(fk, String(n + 1), 900); return { ok: false, error: "bad_login" }; }
  cache.remove(fk);
  cust.sheet.getRange(cust.index, 9).setValue(new Date());
  return loginResult_(cust.row);
}

/** Google er ID token check kore. Account thakle login, na thakle phone/thikana chay */
function authGoogle_(d) {
  const g = googleUser_(d.credential);
  if (!g) return { ok: false, error: "google" };
  const cust = findCustomer_((r) => String(r[4]).toLowerCase() === g.email);
  if (cust) {
    cust.sheet.getRange(cust.index, 9).setValue(new Date());
    return loginResult_(cust.row);
  }
  return { ok: true, needProfile: true, name: g.name, email: g.email,
    gtoken: sign_({ k: "g", email: g.email, exp: Date.now() + 20 * 60000 }) };
}

function authGoogleFinish_(d) {
  const t = unsign_(d.gtoken);
  if (!t || t.k !== "g") return { ok: false, error: "expired" };
  const phone = normPhone_(d.phone);
  if (!phone) return { ok: false, error: "invalid_phone" };
  const name = clean_(d.name, 60), address = clean_(d.address, 300);
  if (name.length < 2 || address.length < 8) return { ok: false, error: "invalid" };
  const old = findCustomer_((r) => String(r[4]).toLowerCase() === t.email);
  if (old) return loginResult_(old.row);
  const res = createCustomer_({ name: name, phone: phone, email: t.email, address: address, via: "Google", verified: false });
  return res.ok ? loginResult_(res.row) : res;
}

/** Account page: profile + order list + hishab */
function authMe_(d) {
  const id = customerFromToken_(d.auth);
  if (!id) return { ok: false, error: "auth" };
  const cust = findCustomer_((r) => String(r[1]) === id);
  if (!cust) return { ok: false, error: "auth" };
  const verified = cust.row[7] === true;
  const p10 = last10_(cust.row[3]);

  const sh = ss_().getSheetByName(CONFIG.SHEET_ORDERS);
  const rows = sh ? sh.getDataRange().getValues().slice(1) : [];
  // Account theke kora order gulo; phone SMS e verify hole ager order (same phone) o dekhabe
  const mine = rows.filter((r) => String(r[14] || "") === id || (verified && last10_(r[3]) === p10));
  const orders = mine.map((r) => ({
    id: String(r[1]),
    date: r[0] instanceof Date ? Utilities.formatDate(r[0], "Asia/Dhaka", "dd-MM-yyyy") : "",
    items: String(r[9]).split(" | "),
    total: Number(r[12]) || 0,
    status: String(r[13]).trim() || "নতুন"
  })).reverse();

  const stat = { total: orders.length, received: 0, cancelled: 0, running: 0 };
  orders.forEach((o) => {
    if (CANCELLED.indexOf(o.status) >= 0) { stat.cancelled++; o.state = "cancelled"; }
    else if (RECEIVED.indexOf(o.status) >= 0) { stat.received++; o.state = "received"; }
    else { stat.running++; o.state = "running"; }
  });
  return { ok: true, profile: profile_(cust.row), stats: stat, orders: orders.slice(0, 100), oldOrdersHidden: !verified };
}

// ---------------------------------------------------------------- account helpers
function createCustomer_(c) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (findCustomer_((r) => last10_(r[3]) === last10_(c.phone))) return { ok: false, error: "exists" };
    if (c.email && findCustomer_((r) => String(r[4]).toLowerCase() === c.email)) return { ok: false, error: "email_exists" };
    const row = [new Date(), "CU-" + Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase(),
      safe_(c.name), "'" + c.phone, c.email, safe_(c.address), c.via, c.verified === true, new Date(), c.pwHash || ""];
    sheet_(CONFIG.SHEET_CUSTOMERS, CUSTOMER_HEADERS).appendRow(row);
    row[3] = c.phone;
    MailApp.sendEmail({ to: cfg_().email, subject: "নতুন কাস্টমার অ্যাকাউন্ট: " + c.name,
      body: "নাম: " + c.name + "\nফোন: " + c.phone + "\nইমেইল: " + (c.email || "-") + "\nঠিকানা: " + c.address + "\nমাধ্যম: " + c.via });
    return { ok: true, row: row };
  } finally {
    lock.releaseLock();
  }
}

/** Customers sheet e test(row) mile emon prothom row: { row, index (sheet er row number), sheet } */
function findCustomer_(test) {
  const sh = sheet_(CONFIG.SHEET_CUSTOMERS, CUSTOMER_HEADERS);
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (rows[i][1] && test(rows[i])) return { row: rows[i], index: i + 1, sheet: sh };
  return null;
}

function profile_(r) {
  return { id: String(r[1]), name: String(r[2]), phone: "0" + last10_(r[3]), email: String(r[4] || ""), address: String(r[5] || "") };
}
function loginResult_(r) {
  return { ok: true, profile: profile_(r), auth: sign_({ k: "c", c: String(r[1]), exp: Date.now() + CONFIG.LOGIN_DAYS * 86400000 }) };
}
function customerFromToken_(tok) {
  const t = unsign_(tok);
  return t && t.k === "c" ? String(t.c) : "";
}

function googleUser_(credential) {
  const cid = prop_("GOOGLE_CLIENT_ID");
  if (!cid || !credential) return null;
  const res = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(credential), { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return null;
  let t; try { t = JSON.parse(res.getContentText()); } catch (e) { return null; }
  const issOk = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (t.aud !== cid || !issOk || String(t.email_verified) !== "true" || Number(t.exp) * 1000 < Date.now()) return null;
  return { email: String(t.email).toLowerCase(), name: clean_(t.name || "", 60) };
}

function sendSms_(phone, msg) {
  const ch = otpChannel_(), to = "880" + last10_(phone);
  let res;
  if (ch === "textbee") {
    res = UrlFetchApp.fetch("https://api.textbee.dev/api/v1/gateway/devices/" + prop_("TEXTBEE_DEVICE_ID") + "/send-sms", {
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { "x-api-key": prop_("TEXTBEE_API_KEY") },
      payload: JSON.stringify({ recipients: ["+" + to], message: msg })
    });
    if (res.getResponseCode() >= 300) throw new Error("textbee " + res.getResponseCode() + " " + res.getContentText());
  } else if (ch === "smsnetbd") {
    res = UrlFetchApp.fetch("https://api.sms.net.bd/sendsms", {
      method: "post", muteHttpExceptions: true,
      payload: { api_key: prop_("SMSNETBD_API_KEY"), msg: msg, to: to }
    });
    let j = {}; try { j = JSON.parse(res.getContentText()); } catch (e) {}
    if (res.getResponseCode() >= 300 || Number(j.error) !== 0) throw new Error("sms.net.bd " + res.getContentText());
  }
}

/** Editor theke Run kore SMS test koro (nijer number dao) */
function testSms() {
  sendSms_("01686307545", "pandar Baccha test SMS");
  Logger.log("Pathano hoyeche (" + otpChannel_() + ")");
}

function secret_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty("AUTH_SECRET");
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty("AUTH_SECRET", s); }
  return s;
}
function sign_(obj) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(obj), Utilities.Charset.UTF_8);
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(body, secret_()));
  return body + "." + sig;
}
function unsign_(tok) {
  const parts = String(tok || "").split(".");
  if (parts.length !== 2) return null;
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(parts[0], secret_()));
  if (sig !== parts[1]) return null;
  try {
    const o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString("UTF-8"));
    return o && o.exp > Date.now() ? o : null;
  } catch (e) { return null; }
}

// password: salt + SHA-256 ber ber ghuriye (plain password kothao save hoy na)
function pwHash_(pw, salt) {
  let h = salt + "|" + pw;
  for (let i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + "|" + secret_(), Utilities.Charset.UTF_8));
  return h;
}
function pwMake_(pw) {
  if (!pw) return "";
  const salt = Utilities.getUuid().replace(/-/g, "").slice(0, 16);
  return salt + "$" + pwHash_(pw, salt);
}
function pwCheck_(pw, stored) {
  const i = String(stored).indexOf("$");
  return i > 0 && pwHash_(pw, stored.slice(0, i)) === stored.slice(i + 1);
}

function otpCode_() {
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now());
  const n = (((b[0] & 255) << 16) | ((b[1] & 255) << 8) | (b[2] & 255)) % 1000000;
  return ("00000" + n).slice(-6);
}
function otpKey_(mode, phone) { return "otp_" + mode + "_" + last10_(phone); }
function hash_(s) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s + secret_())); }
function last10_(v) { return String(v).replace(/\D/g, "").slice(-10); }
function normPhone_(v) {
  const p = String(v || "").replace(/[\s-]/g, "");
  return /^(\+?88)?01[3-9]\d{8}$/.test(p) ? "0" + p.slice(-10) : "";
}
function maskPhone_(p) { return p.slice(0, 3) + "••••••" + p.slice(-2); }
function maskEmail_(e) { const i = e.indexOf("@"); return e.slice(0, Math.min(2, i)) + "•••" + e.slice(i); }