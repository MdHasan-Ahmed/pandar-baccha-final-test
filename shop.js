const CAT_LABEL = { clothing: "Clothing", toys: "Toys", shoes: "Shoes", bags: "Bags", feeding: "Feeding", care: "Care", accessories: "Accessories", bedding: "Bedding", learning: "Learning", combo: "Combo Offer" };
const bn = (n) => "৳" + n.toLocaleString("en-US");

// Buy now ey page e niye jabe. Tomar checkout/order page er link ekhane dao.
const CHECKOUT_URL = "checkout.html";

const $ = (s) => document.querySelector(s);
const grid = $("#grid"), empty = $("#empty"), count = $("#count");
const state = { cat: "all", age: "", q: "", best: false, sort: "featured" };

// ---- Boyosh filter: product er "boyosh" lekha (e.g. "৬ মাস – ২ বছর") theke nije hishab kore ----
const AGE_GROUPS = { "0-6m": [0, 6], "6-12m": [6, 12], "1-2y": [12, 24], "2y": [24, Infinity] };   // mash e
function ageRanges(value) {
  const text = String(value || "").toLowerCase().replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d));
  return text.split(/[,;|]/).map((part) => {
    const found = [...part.replace(/\+/g, " ").matchAll(/(\d+(?:\.\d+)?)\s*(মাস|বছর|বৎসর|months?|years?|yrs?|m|y)?/g)];
    if (!found.length) return null;
    const last = found[found.length - 1][2];
    if (!last) return null;                                   // মাস/বছর lekha nai
    const isYear = (u) => /^(বছর|বৎসর|y)/.test(u);
    const months = found.map((m) => Number(m[1]) * (isYear(m[2] || last) ? 12 : 1));
    const from = months[0];
    if (/\+|উপর|বেশি|above/.test(part)) return [from, Infinity];
    if (months.length > 1) return [from, months[months.length - 1]];
    return [from, from + (isYear(last) ? 12 : 1)];
  }).filter(Boolean);
}
function fitsAge(p, key) {
  const [start, end] = AGE_GROUPS[key];
  return ageRanges(p.age).some(([from, to]) => from < end && to > start);
}

const urlCat = new URLSearchParams(location.search).get("cat");
if (CAT_LABEL[urlCat]) state.cat = urlCat;
const urlAge = new URLSearchParams(location.search).get("age");
if (AGE_GROUPS[urlAge]) state.age = urlAge;
const urlQ = new URLSearchParams(location.search).get("q");
if (urlQ) state.q = urlQ;   // header search theke ashle
if (new URLSearchParams(location.search).get("best") === "1") state.best = true;   // home er "See All" theke

function cardHTML(p) {
  const href = `p/${p.id}.html`;
  const im = (p.images && p.images[0]) || p.img;
  const out = Store.isOut(p);
  // color/size thakle card theke add kora jay na, product page e niye jay
  const pick = Store.hasOptions(p) && !out;
  return `
    <article class="card" data-href="${href}">
      ${window.wishBtn ? window.wishBtn(p.id) : ""}
      <a class="thumb-link" href="${href}" aria-label="${p.name}">
      <div class="thumb" style="--tint:${p.tint}">
        ${out ? `<span class="badge soldout">স্টক শেষ</span>` : p.badge ? `<span class="badge ${p.badge === "New" ? "new" : ""}">${p.badge}</span>` : ""}
        ${im ? `<img src="${im}" alt="${p.name}" loading="lazy">` : `<span aria-hidden="true">${p.emoji}</span>`}
      </div>
      </a>
      <div class="info">
        <p class="cat">${CAT_LABEL[p.cat]}</p>
        <h3 class="name bn"><a href="${href}">${p.name}</a></h3>
        ${typeof Reviews !== "undefined" ? Reviews.badge(p.id) : ""}
        <div class="price">${bn(p.price)}${p.old ? `<s>${bn(p.old)}</s>` : ""}</div>
        ${pick
          ? `<div class="actions single"><a class="btn g" href="${href}">অপশন বেছে নিন</a></div>`
          : `<div class="actions">
          <button class="btn g add" type="button" data-id="${p.id}" ${out ? "disabled" : ""}>Add to cart</button>
          <button class="btn r buy" type="button" data-id="${p.id}" ${out ? "disabled" : ""}>Buy now</button>
        </div>`}
      </div>
    </article>`;
}


// Search: nam, ek line poricoy ar category (খেলনা/পোশাক/অ্যাক্সেসরিজ) diye khoje. Nav search er sathe ek rokom.
const CAT_BN = { toys: "খেলনা", clothing: "পোশাক", shoes: "জুতা", bags: "ব্যাগ", feeding: "ফিডিং", care: "কেয়ার", accessories: "অ্যাক্সেসরিজ", bedding: "বিছানা", learning: "শিক্ষা", combo: "combo কম্বো" };
function matches(p, q) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [p.name, p.short, p.cat, CAT_BN[p.cat], CAT_LABEL[p.cat]].join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

function render() {
  let list = PRODUCTS.filter((p) =>
    (state.cat === "all" || p.cat === state.cat || (state.cat === "combo" && p.combo)) &&
    (!state.age || fitsAge(p, state.age)) &&
    (!state.best || p.best === true) &&
    matches(p, state.q)
  );
  if (state.sort === "low") list.sort((a, b) => a.price - b.price);
  if (state.sort === "high") list.sort((a, b) => b.price - a.price);
  if (state.sort === "new") list.sort((a, b) => b.id - a.id);

  grid.innerHTML = list.map(cardHTML).join("");

  empty.hidden = list.length > 0;
  count.textContent = `${list.length} ${list.length === 1 ? "product" : "products"}`;
  document.querySelectorAll("#chips .chip").forEach((c) =>
    c.setAttribute("aria-pressed", String(c.dataset.cat === state.cat)));
  document.querySelectorAll("#ageChips .chip").forEach((c) =>
    c.setAttribute("aria-pressed", String(c.dataset.age === state.age)));

  // keep nav highlight + URL in sync with the chip
  if (window.setNavActive) window.setNavActive(state.cat);
  const u = new URL(location.href);
  if (state.cat === "all") u.searchParams.delete("cat");
  else u.searchParams.set("cat", state.cat);
  if (state.age) u.searchParams.set("age", state.age);
  else u.searchParams.delete("age");
  if (state.best) u.searchParams.set("best", "1");
  else u.searchParams.delete("best");
  if (state.q.trim()) u.searchParams.set("q", state.q.trim());
  else u.searchParams.delete("q");
  history.replaceState(null, "", u);
  const hs = $("#navSearch"); if (hs && hs.value !== state.q) hs.value = state.q;
}

document.addEventListener("stock:updated", render);
document.addEventListener("reviews:updated", render);

let toastTimer;
function toast(msg) {
  const t = $("#toast");
  t.textContent = msg; t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
}

$("#chips").addEventListener("click", (e) => {
  const c = e.target.closest(".chip"); if (!c) return;
  state.cat = c.dataset.cat; render();
});
$("#ageChips").addEventListener("click", (e) => {
  const c = e.target.closest(".chip"); if (!c) return;
  state.age = c.dataset.age; render();
});
window.shopSearch = (v) => { state.q = v; render(); };   // called by the header search
$("#sort").addEventListener("change", (e) => { state.sort = e.target.value; render(); });
$("#reset").addEventListener("click", () => {
  state.cat = "all"; state.age = ""; state.q = ""; state.best = false; render();
});

grid.addEventListener("click", (e) => {
  const add = e.target.closest(".add");
  const buy = e.target.closest(".buy");
  if (!add && !buy) {
    // card er faka jaygay click korle product page e jabe
    const card = e.target.closest(".card");
    if (card && !e.target.closest("a,button")) location.href = card.dataset.href;
    return;
  }

  const key = String((add || buy).dataset.id);
  const n = Store.add(key, 1);
  if (buy) {
    if (n || Store.read().includes(key)) location.href = CHECKOUT_URL;
    else toast("এই পণ্য আর কার্টে যোগ করা যাবে না");
    return;
  }
  toast(n ? "কার্টে যোগ হয়েছে" : "এই পণ্য আর কার্টে যোগ করা যাবে না");
});

render();
