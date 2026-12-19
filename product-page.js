// Product details page. Shob data ashe products.js theke: product.html?id=1
// ---- Settings (ekhane change koro) ------------------------------------
const CHECKOUT_URL = "checkout.html";
const TRUST = [                                   // product page er "visha-sh" tin ta line
  { t: "ক্যাশ অন ডেলিভারি", s: "পণ্য হাতে পেয়ে টাকা দিন", i: '<path d="M3 7h18v10H3z"/><circle cx="12" cy="12" r="2.5"/>' },
  { t: "দ্রুত ডেলিভারি",    s: "ঢাকায় ১–২ দিন, ঢাকার বাইরে ৩–৫ দিন", i: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>' },
  { t: "৭ দিনে রিটার্ন",    s: "অব্যবহৃত ও অক্ষত পণ্য ফেরত বা বদল", i: '<path d="M4 12a8 8 0 108-8H6"/><path d="M9 1L6 4l3 3"/>' }
];
// -----------------------------------------------------------------------

const CAT_LABEL = { clothing: "Clothing", toys: "Toys", shoes: "Shoes", bags: "Bags", feeding: "Feeding", care: "Care", accessories: "Accessories", bedding: "Bedding", learning: "Learning", combo: "Combo Offer" };
const money = (n) => "৳" + n.toLocaleString("en-US");
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const root = $("#pd");
const id = Number(window.PRODUCT_ID || new URLSearchParams(location.search).get("id"));
const idx = PRODUCTS.findIndex((p) => p.id === id);

// Customer ja bechechhe (re-render holeo thake)
const sel = { color: "", size: "", qty: 1 };

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

// ---- Not found --------------------------------------------------------
function renderMissing() {
  document.title = "Product not found – pandar Baccha";
  root.innerHTML = `
    <div class="pd-missing">
      <div class="big" aria-hidden="true">🧸</div>
      <h1>পণ্যটি খুঁজে পাওয়া যায়নি</h1>
      <p>লিংকটি ভুল হতে পারে, অথবা পণ্যটি আর নেই।</p>
      <a class="btn g" href="shop.html">Shop All</a>
    </div>`;
}

// ---- Small builders ---------------------------------------------------
const imagesOf = (p) => (p.images && p.images.length ? p.images : p.img ? [p.img] : []);
const paragraphs = (t) => String(t).split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("");

function relatedOf(p) {
  // products.js e related: [5, 3, 2] dile shei product gulo-i (oi order e) dekhabe
  if (Array.isArray(p.related)) {
    const picked = p.related
      .map((rid) => PRODUCTS.find((x) => x.id === rid))
      .filter((x) => x && x.id !== p.id);
    if (picked.length) return picked.slice(0, 8);
  }
  // related na thakle: age same category, tarpor onno category (max 4)
  const same = PRODUCTS.filter((x) => x.id !== p.id && x.cat === p.cat);
  const other = PRODUCTS.filter((x) => x.id !== p.id && x.cat !== p.cat);
  return [...same, ...other].slice(0, 4);
}

function cardHTML(p) {
  const im = imagesOf(p)[0];
  const href = `p/${p.id}.html`;
  return `
    <article class="card" data-href="${href}">
      <a class="thumb-link" href="${href}" aria-label="${esc(p.name)}">
        <div class="thumb" style="--tint:${p.tint}">
          ${Store.isOut(p) ? `<span class="badge soldout">স্টক শেষ</span>` : p.badge ? `<span class="badge ${p.badge === "New" ? "new" : ""}">${esc(p.badge)}</span>` : ""}
          ${im ? `<img src="${esc(im)}" alt="${esc(p.name)}" loading="lazy">` : `<span aria-hidden="true">${p.emoji}</span>`}
        </div>
      </a>
      <div class="info">
        <p class="cat">${CAT_LABEL[p.cat] || ""}</p>
        <h3 class="name bn"><a href="${href}">${esc(p.name)}</a></h3>
        ${typeof Reviews !== "undefined" ? Reviews.badge(p.id) : ""}
        <div class="price">${money(p.price)}${p.old ? `<s>${money(p.old)}</s>` : ""}</div>
        <span class="view">বিস্তারিত দেখুন →</span>
      </div>
    </article>`;
}

// ---- Main render ------------------------------------------------------
function render() {
  const p = PRODUCTS[idx];
  const imgs = imagesOf(p);
  const rem = Store.remaining(p);
  const out = rem <= 0;
  const colors = Store.colorsOf(p), sizes = Store.sizesOf(p);
  const optRow = (title, key, list, cur) => `<div class="opt-row"><b>${title}</b><div class="vchips" role="group" aria-label="${title}">${list.map((v) => `<button class="vchip" type="button" data-opt="${key}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(v)}</button>`).join("")}</div></div>`;
  const off = p.old && p.old > p.price ? Math.round(((p.old - p.price) / p.old) * 100) : 0;

  document.title = `${p.name} – pandar Baccha`;
  const md = document.querySelector('meta[name="description"]');
  if (md) md.content = (p.short || (p.desc ? String(p.desc).replace(/\s+/g, " ").slice(0, 150) : `${p.name} – pandar Baccha`));

  const specs = Object.assign({}, p.specs || {});
  if (p.age && !specs["বয়স"]) specs["বয়স"] = p.age;
  const specKeys = Object.keys(specs);

  const prev = PRODUCTS[(idx - 1 + PRODUCTS.length) % PRODUCTS.length];
  const next = PRODUCTS[(idx + 1) % PRODUCTS.length];

  root.innerHTML = `
    <div class="crumbs" aria-label="Breadcrumb">
      <a href="index.html#home">Home</a><i>/</i>
      <a href="shop.html">Shop</a><i>/</i>
      <a href="shop.html?cat=${p.cat}">${CAT_LABEL[p.cat] || "All"}</a><i>/</i>
      <b>${esc(p.name)}</b>
    </div>

    <div class="pd-grid">
      <div class="gallery">
        <div class="g-main" id="gMain" style="--tint:${p.tint}">
          ${out ? `<span class="badge soldout">স্টক শেষ</span>` : p.badge ? `<span class="badge ${p.badge === "New" ? "new" : ""}">${esc(p.badge)}</span>` : ""}
          ${imgs.length ? `<img id="gImg" src="${esc(imgs[0])}" alt="${esc(p.name)}">` : `<span aria-hidden="true">${p.emoji}</span>`}
        </div>
        ${imgs.length > 1 ? `<div class="g-thumbs" id="gThumbs">${imgs.map((s, i) =>
          `<button class="g-thumb" type="button" data-i="${i}" aria-label="Photo ${i + 1}" aria-current="${i === 0}"><img src="${esc(s)}" alt=""></button>`).join("")}</div>` : ""}
      </div>

      <div class="pd-info">
        <a class="pd-cat" href="shop.html?cat=${p.cat}">${CAT_LABEL[p.cat] || ""}</a>
        <h1>${esc(p.name)}</h1>
        <a class="pd-rating" href="#reviews" id="pdRating"></a>
        ${p.short ? `<p class="pd-short">${esc(p.short)}</p>` : ""}

        <div class="pd-price">${money(p.price)}${p.old ? `<s>${money(p.old)}</s>` : ""}${off ? `<span class="off">${off}% OFF</span>` : ""}</div>
        ${p.age ? `<div class="pd-age"><b>বয়স:</b> ${esc(p.age)}</div>` : ""}

        ${!out && (colors.length || sizes.length) ? `<div class="pd-opts">${colors.length ? optRow("রঙ", "color", colors, sel.color) : ""}${sizes.length ? optRow("সাইজ", "size", sizes, sel.size) : ""}</div>` : ""}

        <div class="pd-buy">
          ${out ? `<p class="pd-stock out">এই মুহূর্তে স্টকে নেই</p>` : `
          <p class="pd-stock low" id="pdStock" aria-live="polite" hidden></p>
          <div class="pd-qty">
            <span>পরিমাণ</span>
            <div class="stepper">
              <button type="button" id="qMinus" aria-label="Decrease quantity">&minus;</button>
              <output id="qVal" aria-live="polite">${sel.qty}</output>
              <button type="button" id="qPlus" aria-label="Increase quantity">+</button>
            </div>
          </div>`}
          <div class="pd-actions">
            <button class="btn g" id="addBtn" type="button" ${out ? "disabled" : ""}>Add to cart</button>
            <button class="btn r" id="buyBtn" type="button" ${out ? "disabled" : ""}>Buy now</button>
          </div>
        </div>

        <ul class="trust">
          ${TRUST.map((t) => `<li><span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24">${t.i}</svg></span><div><strong>${t.t}</strong><span class="s">${t.s}</span></div></li>`).join("")}
        </ul>
      </div>
    </div>

    <div class="pd-details">
      ${p.desc ? `<section class="pd-sec"><h2>পণ্যের বিবরণ</h2>${paragraphs(p.desc)}</section>` : ""}
      ${p.features && p.features.length ? `<section class="pd-sec"><h2>বিশেষত্ব</h2><ul class="feat">${p.features.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></section>` : ""}
      ${specKeys.length ? `<section class="pd-sec"><h2>স্পেসিফিকেশন</h2><dl class="specs">${specKeys.map((k) => `<div><dt>${esc(k)}</dt><dd>${esc(specs[k])}</dd></div>`).join("")}</dl></section>` : ""}
      <section class="pd-help">
        <div><h2>এই পণ্য নিয়ে প্রশ্ন আছে?</h2><p>সাইজ, বয়স বা স্টক নিয়ে জানতে সরাসরি ফোন করুন।</p></div>
        <a class="btn g" href="tel:${SITE.phoneTel}">Call us</a>
      </section>
    </div>

    <section class="pd-more" aria-labelledby="moreTitle">
      <h2 id="moreTitle">আরও পছন্দ হতে পারে</h2>
      <div class="grid" id="moreGrid">${relatedOf(p).map(cardHTML).join("")}</div>
      <div class="pager">
        <a class="prev" href="p/${prev.id}.html"><small>← আগের পণ্য</small><b>${esc(prev.name)}</b></a>
        <a class="next" href="p/${next.id}.html"><small>পরের পণ্য →</small><b>${esc(next.name)}</b></a>
      </div>
    </section>`;

  wire(p);
  mountReviews(p);
}

// ---- Interactions -----------------------------------------------------
function wire(p) {
  // gallery thumbs
  const thumbs = $("#gThumbs");
  if (thumbs) {
    const imgs = imagesOf(p);
    thumbs.addEventListener("click", (e) => {
      const b = e.target.closest(".g-thumb"); if (!b) return;
      $("#gImg").src = imgs[Number(b.dataset.i)];
      thumbs.querySelectorAll(".g-thumb").forEach((t) => t.setAttribute("aria-current", String(t === b)));
    });
  }

  // quantity (rong x size bachai thakle oi combination er stock onujayi)
  const qVal = $("#qVal");
  const maxQty = () => Math.max(1, Math.min(10, Store.room(p, sel.color, sel.size)));
  const setQty = (n) => { sel.qty = Math.max(1, Math.min(n, maxQty())); if (qVal) qVal.textContent = sel.qty; };

  // Stock shesh combination er button disable, "মাত্র N টি বাকি" message, quantity limit
  function sync() {
    const chips = document.querySelectorAll(".vchip");
    for (let pass = 0; pass < 2; pass++) {              // bachai kora ta out hole sheta tule dei, tarpor onno row abar dekhi
      chips.forEach((b) => {
        const out = Store.optionOut(p, b.dataset.opt, b.dataset.v, sel);
        b.disabled = out;
        b.classList.toggle("out", out);
        if (out && sel[b.dataset.opt] === b.dataset.v) sel[b.dataset.opt] = "";
      });
    }
    chips.forEach((b) => {
      b.setAttribute("aria-pressed", String(sel[b.dataset.opt] === b.dataset.v));
      b.title = b.disabled ? "স্টক শেষ" : "";
    });
    const msg = $("#pdStock");
    if (msg) {
      const ready = !Store.hasVariants(p) || ((!Store.colorsOf(p).length || sel.color) && (!Store.sizesOf(p).length || sel.size));
      const left = Store.remainingFor(p, sel.color, sel.size);
      if (ready && left > 0 && left <= 5) { msg.textContent = "মাত্র " + left.toLocaleString("bn-BD") + " টি বাকি আছে"; msg.hidden = false; }
      else msg.hidden = true;
    }
    setQty(sel.qty);
  }

  // color / size chips
  document.querySelectorAll(".vchip").forEach((b) => b.addEventListener("click", () => {
    if (b.disabled) return;
    sel[b.dataset.opt] = b.dataset.v;
    sync();
  }));

  setQty(sel.qty);
  sync();
  if ($("#qMinus")) {
    $("#qMinus").addEventListener("click", () => setQty(sel.qty - 1));
    $("#qPlus").addEventListener("click", () => setQty(sel.qty + 1));
  }

  // buttons: color/size na bechle cart e jabe na
  function pickKey() {
    if (Store.colorsOf(p).length && !sel.color) { toast("আগে রঙ বেছে নিন"); return null; }
    if (Store.sizesOf(p).length && !sel.size) { toast("আগে সাইজ বেছে নিন"); return null; }
    return Store.keyOf(p.id, sel.color, sel.size);
  }
  const FULL = "এই পণ্য আর কার্টে যোগ করা যাবে না";
  $("#addBtn").addEventListener("click", () => {
    const key = pickKey(); if (!key) return;
    toast(Store.add(key, sel.qty) ? "কার্টে যোগ হয়েছে" : FULL);
  });
  $("#buyBtn").addEventListener("click", () => {
    const key = pickKey(); if (!key) return;
    const n = Store.add(key, sel.qty);
    if (n || Store.read().includes(key)) location.href = CHECKOUT_URL;
    else toast(FULL);
  });

  // related cards: faka jaygay click korleo product e jabe
  $("#moreGrid").addEventListener("click", (e) => {
    const card = e.target.closest(".card");
    if (card && !e.target.closest("a")) location.href = card.dataset.href;
  });
}

// ---- Reviews (reviews-core.js) ----------------------------------------
// Review section ekbar banano hoy, re-render holeo (stock update) lekha form ar Turnstile thake.
let rvNode = null, rvShowAll = false, tsId = null;
const RV_SHOWN = 6;

function updateRating(p) {
  const a = $("#pdRating"); if (!a) return;
  const st = Reviews.stats(Reviews.forProduct(p.id));
  a.innerHTML = st.count
    ? `<span class="stars" aria-hidden="true">${Reviews.stars(Math.round(st.avg))}</span> ${st.avg.toLocaleString("bn-BD")} <span class="cnt">(${st.count.toLocaleString("bn-BD")} টি রিভিউ)</span>`
    : `<span class="cnt">এখনো কোনো রিভিউ নেই, প্রথম রিভিউ আপনি লিখুন</span>`;
}

function renderReviewList(p) {
  if (!rvNode) return;
  const list = Reviews.forProduct(p.id);
  const st = Reviews.stats(list);
  rvNode.querySelector("#rvSummary").textContent = st.count
    ? `${st.count.toLocaleString("bn-BD")} জন গ্রাহকের রিভিউ, গড় রেটিং ${st.avg.toLocaleString("bn-BD")}/৫`
    : "এখনো কোনো রিভিউ নেই। প্রথম রিভিউ আপনি লিখুন।";
  const shown = rvShowAll ? list : list.slice(0, RV_SHOWN);
  rvNode.querySelector("#rvList").innerHTML = shown.map((r) => `
    <li class="rv-item">
      <div class="rv-stars-s" role="img" aria-label="${r.rating} out of 5">${Reviews.stars(r.rating)}</div>
      <p class="rv-text">${esc(r.text)}</p>
      ${r.reply ? `<div class="rv-reply"><strong>pandar Baccha-র উত্তর</strong>${esc(r.reply)}</div>` : ""}
      <div class="rv-who"><strong>${esc(r.name)}</strong>${r.place || r.date ? `<small>${[r.place, r.date].filter(Boolean).map(esc).join(" · ")}</small>` : ""}</div>
    </li>`).join("");
  const more = rvNode.querySelector("#rvMore");
  more.hidden = rvShowAll || list.length <= RV_SHOWN;
}

function mountTurnstile() {
  if (tsId !== null || typeof SITE === "undefined" || !SITE.turnstileKey) return;
  let tries = 0;
  const t = setInterval(() => {
    if (window.turnstile) {
      clearInterval(t);
      try { tsId = window.turnstile.render("#rvTurnstile", { sitekey: SITE.turnstileKey }); } catch (e) {}
    } else if (++tries > 40) clearInterval(t);
  }, 300);
}

function buildReviewNode(p) {
  const n = document.createElement("section");
  n.className = "pd-sec pd-reviews"; n.id = "reviews";
  n.innerHTML = `
    <h2>গ্রাহকদের রিভিউ</h2>
    <p class="rv-summary bn" id="rvSummary"></p>
    <ul class="rv-list" id="rvList"></ul>
    <button class="btn g rv-more" id="rvMore" type="button" hidden>সব রিভিউ দেখুন</button>

    <form class="rv-form" id="rvForm" novalidate>
      <h3>আপনার রিভিউ লিখুন</h3>
      <div class="hp" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
      <div class="rv-row"><span class="rv-label">রেটিং</span>
        <div class="rv-pick" id="rvPick" role="group" aria-label="রেটিং">
          ${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="rv-star" data-n="${i}" aria-label="${i} star" aria-pressed="false">★</button>`).join("")}
        </div>
      </div>
      <label class="rv-field"><span>আপনার নাম</span><input name="name" type="text" maxlength="60" autocomplete="name" required></label>
      <label class="rv-field"><span>শহর বা এলাকা (ঐচ্ছিক)</span><input name="place" type="text" maxlength="60"></label>
      <label class="rv-field"><span>আপনার মতামত</span><textarea name="text" rows="4" maxlength="600" required></textarea></label>
      <div id="rvTurnstile" class="rv-ts"></div>
      <button class="btn g" type="submit">Submit review</button>
      <p class="rv-note bn" id="rvNote" role="status" aria-live="polite" hidden></p>
    </form>`;

  let rating = 0;
  const stars = [...n.querySelectorAll(".rv-star")];
  const paint = () => stars.forEach((b) => { const on = Number(b.dataset.n) <= rating; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(Number(b.dataset.n) === rating)); });
  n.querySelector("#rvPick").addEventListener("click", (e) => { const b = e.target.closest(".rv-star"); if (b) { rating = Number(b.dataset.n); paint(); } });
  n.querySelector("#rvMore").addEventListener("click", () => { rvShowAll = true; renderReviewList(p); });

  const form = n.querySelector("#rvForm"), note = n.querySelector("#rvNote");
  const say = (t) => { note.textContent = t; note.hidden = false; };
  const ERR = {
    rate: "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    captcha: "যাচাই হয়নি। একটু পর আবার চেষ্টা করুন।",
    invalid: "তথ্য ঠিক নেই। মতামত অন্তত ১০ অক্ষরের হতে হবে, আর কোনো লিংক দেওয়া যাবে না।"
  };
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    note.hidden = true;
    const f = form.elements;
    const name = f.name.value.trim(), text = f.text.value.trim();
    if (!rating) { say("আগে রেটিং বেছে নিন (১ থেকে ৫ তারা)।"); return; }
    if (!name) { say("আপনার নাম লিখুন।"); f.name.focus(); return; }
    if (text.length < 10) { say("মতামত অন্তত ১০ অক্ষরের লিখুন।"); f.text.focus(); return; }
    const token = window.turnstile && tsId !== null ? window.turnstile.getResponse(tsId) : "";
    if (!token) { say("একটু অপেক্ষা করুন, যাচাই হচ্ছে। কয়েক সেকেন্ড পর আবার চাপুন।"); return; }

    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true; btn.textContent = "Sending...";
    try {
      await Reviews.submit({ product: p.id, name, place: f.place.value.trim(), rating, text }, token, f.website.value);
      form.reset(); rating = 0; paint();
      say("ধন্যবাদ! আপনার রিভিউ পাঠানো হয়েছে। যাচাইয়ের পর এখানে দেখা যাবে।");
    } catch (err) {
      say(ERR[err.code] || "রিভিউ পাঠানো যায়নি। আবার চেষ্টা করুন।");
    } finally {
      btn.disabled = false; btn.textContent = "Submit review";
      if (window.turnstile && tsId !== null) window.turnstile.reset(tsId);
    }
  });
  return n;
}

function mountReviews(p) {
  if (typeof Reviews === "undefined") return;
  if (!rvNode) { rvNode = buildReviewNode(p); mountTurnstile(); }
  root.insertBefore(rvNode, root.querySelector(".pd-more"));   // related section er age
  renderReviewList(p);
  updateRating(p);
}

if (idx === -1) renderMissing();
else {
  render();
  document.addEventListener("reviews:updated", render);   // review ashle rating, review list ar related card update
  document.addEventListener("stock:updated", render);   // server theke stock ashle abar dekhabe
}
