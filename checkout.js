// ---- Settings: site.config.json e bodlao, tarpor node tools/build.js ----
const DELIVERY = SITE.delivery;
const ORDER_EMAIL = SITE.email;
const PAY_NUMBERS = SITE.payNumbers;
const ORDER_ENDPOINT = SITE.orderEndpoint;   // khali rakhle email app khulbe
// -------------------------------------------------------------------------
const money = (n) => "৳" + n.toLocaleString("en-US");
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const form = $("#orderForm"), emptyBox = $("#emptyBox"), done = $("#done");
const itemsEl = $("#items"), formNote = $("#formNote");

// Cart er asol data Store e (cart-core.js). Key = "id" ba "id|রঙ|সাইজ"

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

const area = () => form.elements.area.value;
const subtotal = () => Store.priced().subtotal;   // combo thakle combo dam dhore

// ---- Coupon: code gulo Google Sheet er "Coupons" tab e. Apply e server check kore, order e abar check hoy ----
const COUPON_ON = !!(SITE.couponBox && ORDER_ENDPOINT);
let applied = null;   // { code, type, value, max, min }
function calcDisc(c, sub) {
  if (c.min && sub < c.min) return null;
  let d = c.type === "percent" ? Math.floor(sub * Number(c.value) / 100) : Number(c.value);
  if (c.max) d = Math.min(d, Number(c.max));
  return Math.max(0, Math.min(d, sub));
}
const COUPON_MSG = {
  invalid: () => "কুপন কোডটি সঠিক নয়।",
  expired: () => "এই কুপনের মেয়াদ শেষ হয়ে গেছে।",
  used: () => "এই কুপনটি আগেই ব্যবহার হয়ে গেছে।",
  min: (r) => "এই কুপনের জন্য কমপক্ষে " + money(r.min) + " এর অর্ডার করতে হবে।",
  rate: () => "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
  fail: () => "কুপন যাচাই করা যায়নি। আবার চেষ্টা করুন।"
};
const couponIn = $("#couponIn"), couponBtn = $("#couponBtn"), couponMsg = $("#couponMsg");
function couponSay(text, ok) { couponMsg.textContent = text; couponMsg.className = "cmsg bn " + (ok ? "ok" : "bad"); couponMsg.hidden = !text; }
function couponReset() { applied = null; couponIn.disabled = false; couponIn.value = ""; couponBtn.textContent = "Apply"; }
function discountNow() {
  if (!applied) return 0;
  const d = calcDisc(applied, subtotal());
  if (d === null) { const c = applied; couponReset(); couponSay(COUPON_MSG.min(c), false); return 0; }   // cart bodle min na mille coupon khule jay
  return d;
}
const totalNow = () => subtotal() - discountNow() + DELIVERY[area()];
async function applyCoupon() {
  if (applied) { couponReset(); couponSay("", true); render(); return; }
  const code = couponIn.value.trim().toUpperCase();
  if (!code) { couponSay("কুপন কোড লিখুন।", false); return; }
  couponBtn.disabled = true; couponBtn.textContent = "...";
  try {
    const r = await fetch(ORDER_ENDPOINT, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ type: "coupon_check", code, subtotal: subtotal() }) });
    const data = await r.json();
    if (!data.ok) { couponSay((COUPON_MSG[data.error] || COUPON_MSG.fail)(data), false); return; }
    applied = { code: data.code, type: data.type, value: data.value, max: data.max, min: data.min };
    couponIn.value = data.code; couponIn.disabled = true;
    couponSay("কুপন জোড়া হয়েছে! আপনি " + money(data.discount) + " ছাড় পাচ্ছেন।", true);
    render();
  } catch (e) { couponSay(COUPON_MSG.fail(), false); }
  finally { couponBtn.disabled = false; couponBtn.textContent = applied ? "সরান" : "Apply"; }
}
$("#couponBox").hidden = !COUPON_ON;
couponBtn.addEventListener("click", applyCoupon);
couponIn.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } });

// Combo er discount batil hole (ekhane ba cart drawer e bad dile) ei barta dekhay
const COMBO_CANCEL_MSG = "কম্বো ছাড় বাতিল হয়েছে, নিয়মিত দাম প্রযোজ্য";
let cancelShown = false;
function comboNotice() {
  if (Store.cancelled().length) { cancelShown = true; Store.ackCancelled(); }
  const n = $("#comboNote");
  n.textContent = "⚠ " + COMBO_CANCEL_MSG;
  n.hidden = !cancelShown;
}

function itemHTML(l, inBox) {
  const p = l.p, sels = Store.optionSelects(l), lb = sels ? "" : Store.label(l);
  return `
      <div class="item${inBox ? " dc-row" : ""}">
        <div class="th" style="--tint:${p.tint}" aria-hidden="true">${p.img ? `<img src="${esc(p.img)}" alt="">` : p.emoji}</div>
        <div>
          <p class="nm">${esc(p.name)}</p>
          ${lb ? `<span class="var-label">${esc(lb)}</span>` : ""}
          ${sels}
          <span class="unit">${l.inCombo ? `<s>${money(l.regular)}</s> ` : ""}${money(l.unit)}</span>
        </div>
        <div class="side">
          <span class="line">${money(l.unit * l.qty)}</span>
          ${inBox ? `<button class="dc-x" type="button" data-act="dec" data-key="${esc(l.key)}" aria-label="${esc(p.name)} বাদ দিন (কম্বো ছাড় বাতিল হবে)" title="বাদ দিলে কম্বো ছাড় বাতিল হবে">বাদ</button>` : `<div class="qty">
            <button type="button" data-act="dec" data-key="${esc(l.key)}" aria-label="Decrease quantity">&minus;</button>
            <output>${l.qty}</output>
            <button type="button" data-act="inc" data-key="${esc(l.key)}" aria-label="Increase quantity">+</button>
          </div>`}
        </div>
      </div>`;
}

function render() {
  const pr = Store.priced(), lines = pr.lines;
  comboNotice();
  emptyBox.hidden = lines.length > 0;
  form.hidden = lines.length === 0;
  if (!lines.length) return;

  const cmap = {}; pr.combos.forEach((c) => { cmap[c.no + "." + c.set] = c; });
  const shown = {};
  itemsEl.innerHTML = lines.map((l) => {
    const c = l.inCombo && l.combo ? cmap[l.combo.no + "." + l.combo.set] : null;
    if (!c) return itemHTML(l, false);
    const gk = c.no + "." + c.set;
    if (shown[gk]) return "";
    shown[gk] = true;
    return `
      <div class="d-combo">
        <div class="dc-head">
          <b class="bn">🎁 ${esc(c.title || "কম্বো")}</b><span class="bn">সেট ${c.set}</span>
          <button type="button" class="dc-set" data-act="rmset" data-set="${c.no}.${c.set}" aria-label="পুরো কম্বো সেট বাদ দিন">সেট বাদ</button>
        </div>
        ${lines.filter((x) => x.combo && x.combo.no === c.no && x.combo.set === c.set).map((x) => itemHTML(x, true)).join("")}
        <div class="dc-foot bn">কম্বো ছাড়: সাশ্রয় <b>${money(c.save)}</b></div>
      </div>`;
  }).join("");

  $("#comboRow").hidden = !pr.saved;
  if (pr.saved) $("#comboSave").textContent = money(pr.saved);
  // combo definition ekhono ashe ni hole Confirm kichukkhon bondho (noile vul dam jete pare)
  // Rong/size na bachle ba combo dam jachai na hole Confirm bondho
  const ready = Store.comboReady(), pend = Store.pending().length;
  form.querySelector(".confirm").disabled = !ready || pend > 0;
  if (!ready || pend > 0) {
    formNote.textContent = !ready ? "কম্বোর দাম যাচাই হচ্ছে, একটু অপেক্ষা করুন..." : "প্রতিটি পণ্যের রঙ/সাইজ বেছে নিন, তারপর Confirm order চাপুন।";
    formNote.dataset.hold = "1"; formNote.hidden = false;
  } else if (formNote.dataset.hold) { delete formNote.dataset.hold; formNote.hidden = true; }

  const sub = subtotal(), fee = DELIVERY[area()], disc = discountNow();
  $("#sub").textContent = money(sub);
  $("#fee").textContent = money(fee);
  $("#discRow").hidden = !disc;
  if (disc) { $("#disc").textContent = "-" + money(disc); $("#discLabel").textContent = "কুপন ছাড় (" + applied.code + ")"; }
  $("#total").textContent = money(sub - disc + fee);
    updatePay();
}

// delivery fee label
document.querySelectorAll("[data-fee]").forEach((el) => { el.textContent = money(DELIVERY[el.dataset.fee]); });

// combo (ba na-bachha) line er rong/size dropdown
itemsEl.addEventListener("change", (e) => { if (e.target.closest("[data-opt]")) { Store.applyOption(e.target); render(); } });

itemsEl.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const key = b.dataset.key;
  if (b.dataset.act === "rmset") {
    const [no, set] = b.dataset.set.split(".");
    Store.removeSet(Number(no), Number(set));
  } else if (b.dataset.act === "inc") {
    if (!Store.add(key, 1)) toast("এর বেশি যোগ করা যাবে না");
  } else if (Store.remove(key)) toast(COMBO_CANCEL_MSG);
  render();
});
document.addEventListener("stock:updated", render);
document.addEventListener("combos:updated", render);
form.elements.area.forEach((r) => r.addEventListener("change", render));

// Number copy button (+880 bad diye 01XXXXXXXXX copy hoy, app e shorashori paste kora jay)
(function () {
  const num = document.querySelector("#payNum");
  if (!num) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = "কপি করুন";
  btn.setAttribute("aria-live", "polite");
  btn.style.cssText = "margin:0 6px;padding:2px 12px;border:1px solid currentColor;border-radius:999px;background:transparent;color:inherit;font:inherit;font-size:.9rem;cursor:pointer";
  num.after(btn);
  btn.addEventListener("click", async () => {
    const n = num.textContent.replace(/[^0-9]/g, "").replace(/^880/, "0");
    try { await navigator.clipboard.writeText(n); btn.textContent = "কপি হয়েছে ✓"; }
    catch (e) { btn.textContent = n; }   // copy na hole number ta button e dekhay
    setTimeout(() => { btn.textContent = "কপি করুন"; }, 2500);
  });
})();

// bKash / Nagad: number ar taka dekhano, TrxID lagbe
const PAY_NAME = { bkash: "বিকাশ", nagad: "নগদ" };
function updatePay() {
  const p = form.elements.pay.value;
  const on = p === "bkash" || p === "nagad";
  $("#payInfo").hidden = !on;
  form.elements.trxid.required = on;
  if (!on) return;
  $("#payName").textContent = PAY_NAME[p];
  $("#payNum").textContent = PAY_NUMBERS[p];
  $("#payAmt").textContent = money(totalNow());
}
form.elements.pay.forEach((r) => r.addEventListener("change", updatePay));

// ---- Order pathano -----------------------------------------------------
const PAY_LABEL = { cod: "Cash on Delivery", bkash: "bKash", nagad: "Nagad" };
const AREA_LABEL = { dhaka: "ঢাকার ভিতরে", outside: "ঢাকার বাইরে" };

function buildOrder() {
  const f = form.elements;
  const sub = subtotal(), fee = DELIVERY[area()], disc = discountNow();
  // ref = ek-bar-er key. Asol Order No (PB-1001...) server dei, reply te ashe.
  // "PB-" format rakhi, jate purono ar notun duto Apps Script-e-i kaj kore
  const ref = "PB-" + (Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 6)).toUpperCase();
  return {
    id: ref, ref,
    name: f.name.value.trim(),
    email: (f.email ? f.email.value.trim() : ""),
    phone: f.phone.value.trim(),
    address: f.address.value.trim(),
    note: f.note.value.trim(),
    area: area(),
    pay: f.pay.value,
        trxid: f.pay.value === "cod" ? "" : f.trxid.value.trim(),
    // combo line: combo = combo number, set = set number, price = combo theke bhag howa dam (server abar hishab kore verify kore)
    items: Store.priced().lines.map((l) => ({ id: l.id, name: l.p.name, color: l.color, size: l.size, qty: l.qty, price: l.unit, regular: l.regular, combo: l.combo ? l.combo.no : 0, set: l.combo ? l.combo.set : 0 })),
    coupon: disc ? applied.code : "", discount: disc,
    subtotal: sub, fee, total: sub - disc + fee
  };
}

function orderText(o) {
  return [
    `Order ${o.id}`,
    ``,
    `Name: ${o.name}`,
    `Phone: ${o.phone}`,
    `Address: ${o.address}`,
    `Area: ${AREA_LABEL[o.area]}`,
    `Payment: ${PAY_LABEL[o.pay]}`,
        o.trxid ? `TrxID: ${o.trxid}` : null,
    o.note ? `Note: ${o.note}` : null,
    ``,
    ...o.items.map((i) => {
      const v = [i.color && "রঙ: " + i.color, i.size && "সাইজ: " + i.size].filter(Boolean).join(", ");
      return `${i.name}${v ? " (" + v + ")" : ""} x ${i.qty} = ${money(i.price * i.qty)}${i.combo ? "  [কম্বো " + i.combo + ", সেট " + i.set + "]" : ""}`;
    }),
    ``,
    `Subtotal: ${money(o.subtotal)}`,
    o.discount ? `Coupon ${o.coupon}: -${money(o.discount)}` : null,
    `Delivery: ${money(o.fee)}`,
    `Total: ${money(o.total)}`
  ].filter((l) => l !== null).join("\n");
}

function mailtoFor(o) {
  return `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent("New order " + o.id)}&body=${encodeURIComponent(orderText(o))}`;
}

// ---- Invoice ---------------------------------------------------------
// Order howar por order-er ekta copy browser e rakhi, invoice.html?id=... eta theke ink dekhay.
function invoiceUrl(id) { return "invoice.html?id=" + encodeURIComponent(id); }

function saveInvoice(o, lines, combos) {
  const inv = {
    id: o.id, date: o.date || "", name: o.name, phone: o.phone, email: o.email || "", address: o.address,
    area: o.area, pay: o.pay, trxid: o.trxid, note: o.note,
    items: lines.map((l) => ({
      name: l.p.name, variant: Store.label(l), qty: l.qty, price: l.unit, regular: l.regular,
      combo: l.combo ? l.combo.no : 0, set: l.combo ? l.combo.set : 0,
      img: l.p.img || "", emoji: l.p.emoji || "", tint: l.p.tint || ""
    })),
    combos: (combos || []).map((c) => ({ no: c.no, set: c.set, title: c.title, price: c.price, total: c.total, save: c.save })),
    coupon: o.coupon || "", discount: o.discount || 0,
    subtotal: o.subtotal, fee: o.fee, total: o.total
  };
  try {
    localStorage.setItem("invoice:" + o.id, JSON.stringify(inv));
    // shudhu shesh 20 ta rakhi
    const idx = JSON.parse(localStorage.getItem("invoiceIndex") || "[]").filter((x) => x !== o.id);
    idx.push(o.id);
    while (idx.length > 20) { try { localStorage.removeItem("invoice:" + idx.shift()); } catch (e) {} }
    localStorage.setItem("invoiceIndex", JSON.stringify(idx));
  } catch (e) { console.warn("Invoice save failed", e); }
}

function showDone(o, viaEmail) {
  form.hidden = true;
  done.hidden = false;
  $("#doneName").textContent = o.name;
  $("#doneId").textContent = o.id;
  const invBtn = $("#invoiceBtn");
  if (!viaEmail) { invBtn.href = invoiceUrl(o.id); invBtn.hidden = false; }
  const again = $("#mailAgain");
  if (viaEmail) {
    $("#doneMsg").textContent = "ইমেইল অ্যাপে আপনার অর্ডারটি তৈরি হয়ে গেছে। অর্ডার আমাদের কাছে পৌঁছাতে সেখানে Send চাপুন।";
    again.href = mailtoFor(o);
    again.hidden = false;
  } else {
    $("#doneMsg").textContent = "আপনার অর্ডার সম্পন্ন হয়েছে! আমরা শীঘ্রই ফোনে যোগাযোগ করব। একটু পরেই আপনার ইনভয়েস খুলবে, না খুললে নিচের বাটনে চাপুন।";
    again.hidden = true;
  }
  Store.clear();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formNote.hidden = true;
  if (!form.checkValidity()) { form.reportValidity(); return; }
    if (form.elements.pay.value !== "cod" && !/^[A-Za-z0-9]{6,20}$/.test(form.elements.trxid.value.trim())) {
    formNote.textContent = "সঠিক ট্রানজেকশন আইডি (TrxID) দিন। এতে শুধু অক্ষর ও সংখ্যা থাকবে।";
    formNote.hidden = false;
    form.elements.trxid.focus();
    return;
  }

  if (Store.pending().length) { render(); return; }     // rong/size bachai nai
  const perId = {}, perV = {};
  const vk = (l) => l.id + "|" + l.color + "|" + l.size;
  Store.lines().forEach((l) => { perId[l.id] = (perId[l.id] || 0) + l.qty; perV[vk(l)] = (perV[vk(l)] || 0) + l.qty; });   // plain + combo line milie
  // product er mot stock, ar (Variants thakle) oi rong x size er stock, duto-i dekhi
  const bad = Store.lines().find((l) => Store.isOut(l.p) || perId[l.id] > Store.remaining(l.p) || perV[vk(l)] > Store.remainingFor(l.p, l.color, l.size));
  if (bad) {
    formNote.textContent = "দুঃখিত, \"" + bad.p.name + "\" এর স্টক শেষ বা কম। কার্ট ঠিক করে আবার চেষ্টা করুন।";
    formNote.hidden = false;
    return;
  }

  const o = buildOrder();
  const btn = form.querySelector(".confirm");

    if (ORDER_ENDPOINT) {
    const token = (form.elements["cf-turnstile-response"] || {}).value || "";
    if (!token) {
      formNote.textContent = "একটু অপেক্ষা করুন, যাচাই হচ্ছে। কয়েক সেকেন্ড পর আবার Confirm order চাপুন।";
      formNote.hidden = false;
      return;
    }
    btn.disabled = true; btn.textContent = "Sending...";
    const pr0 = Store.priced(), lines0 = pr0.lines;
    try {
      // text/plain rakhle browser preflight kore na, Apps Script e ey ta lagbe
      const r = await fetch(ORDER_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ ...o, text: orderText(o), website: form.elements.website.value, token, auth: (account() || {}).token || "" })
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || !data.ok) {
        const er = new Error(`${r.status} ${data.error || ""}`.trim());
        er.code = data.error; er.product = data.product;
        throw er;
      }
      o.id = data.id || o.id;
      o.date = data.date || "";
      saveInvoice(o, lines0, pr0.combos);
      showDone(o, false);
      // Ek-i page e: "অর্ডার সম্পন্ন" message dekhiye invoice page e niye jai
      setTimeout(() => { location.href = invoiceUrl(o.id); }, 1500);
    } catch (err) {
      console.error("Order send failed:", err);
      if (err.code === "stock") { try { sessionStorage.removeItem("stockCache"); } catch (e2) {} }
      const MSG = {
        stock: "দুঃখিত, \"" + (err.product || "একটি পণ্য") + "\" এর স্টক শেষ বা কম। পেজ রিফ্রেশ করে কার্ট ঠিক করুন।",
        price: "পণ্যের দাম বদলেছে। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।",
        combo: "কম্বোটি আর চালু নেই বা সেট অসম্পূর্ণ। পেজ রিফ্রেশ করে কার্ট ঠিক করুন।",
        trx_used: "এই ট্রানজেকশন আইডি আগে ব্যবহার হয়েছে। সঠিক TrxID দিন।",
        rate: "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
        coupon_invalid: "কুপন কোডটি সঠিক নয়। কুপন সরিয়ে আবার চেষ্টা করুন।",
        coupon_expired: "এই কুপনের মেয়াদ শেষ হয়ে গেছে। কুপন সরিয়ে আবার চেষ্টা করুন।",
        coupon_min: "এই কুপনের জন্য আরও কিছু পণ্য যোগ করতে হবে।",
        coupon_used: "এই কুপনটি আগেই ব্যবহার হয়ে গেছে। কুপন সরিয়ে আবার চেষ্টা করুন।",
        invalid_option: "রঙ বা সাইজ ঠিক নেই। কার্ট থেকে পণ্যটি সরিয়ে আবার যোগ করুন।"
      };
      formNote.textContent = MSG[err.code] || ("অর্ডার পাঠানো যায়নি। আবার চেষ্টা করুন, অথবা আমাদের ফোন করুন। (" + err.message + ")");
      formNote.hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = "Confirm order";
      if (window.turnstile) window.turnstile.reset();
    }
    return;
  }

  // endpoint nai: email app e prefilled order khule
  showDone(o, true);
  location.href = mailtoFor(o);
});

render();

// Account thakle name/phone/thikana nije nije boshe jabe, ar order account e jog hobe
function account() { try { return JSON.parse(localStorage.getItem("profile") || "null"); } catch (e) { return null; } }
(function () {
  const p = account(); if (!p) return;
  ["name", "phone", "address", "email"].forEach((k) => { const el = form.elements[k]; if (el && !el.value && p[k]) el.value = p[k]; });
})();
