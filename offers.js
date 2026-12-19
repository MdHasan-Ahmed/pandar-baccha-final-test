// Offer Zone (home page). Data ashe Google Sheet er "Offers" tab theke (Apps Script: ?action=offers).
// Product er chhobi/nam/dam ashe products.js theke (Offers tab e shudhu ProductID dite hoy).
// Prottek offer er nijer state: "live" (chalu) ba "soon" (Coming Soon + timer). Sob offer "soon" hole pura section e Coming Soon dekhay.
// config.js, products.js, cart-core.js, nav.js (wishBtn) er pore load korte hobe.

// Duita section: Offer Zone (Sheet tab "Offers") ar Combo Offer (Sheet tab "Combos"). Dui jaygar design/logic ek-i, shudhu ei setting alada.
const ZONES = [
  {
    sec: "offer-zone", p: "of", action: "offers", key: "offers", cache: "offersCache2",
    flag: "🔥 ধামাকা অফার", liveText: "LIVE অফার চলছে", zoneName: "অফার জোন",
    moreText: "See All", hideText: "See Less",
    emptyMsg: "নতুন ধামাকা অফার শীঘ্রই আসছে!",
    emptyIds: [1, 13, 12, 14, 7, 2, 3],                 // Coming Soon card e kon product dekhabe (products.js er id)
    comingSoonDate: "2027-01-01T00:00:00+06:00",
    showEmpty: false                                     // data na ashle section lukiye thakbe
  },
  {
    sec: "combo-offer", p: "cb", action: "combos", key: "combos", cache: "combosCache2", combo: true,
    flag: "🎁 কম্বো অফার", liveText: "LIVE কম্বো অফার চলছে", zoneName: "কম্বো অফার",
    moreText: "See All", hideText: "See Less",
    emptyMsg: "নতুন কম্বো অফার শীঘ্রই আসছে!",
    emptyIds: [12, 7, 2, 3, 1, 13, 14],
    comingSoonDate: "2027-01-01T00:00:00+06:00",
    showEmpty: true                                      // Combos tab/deploy na thakleo Coming Soon card soho section dekhabe
  }
];

function initZone(CFG) {
  const sec = document.getElementById(CFG.sec);
  if (!sec) return;
  const P = CFG.p;

  // ---- Settings -----------------------------------------------------
  const SLIDE_MS = 5500;          // boro card koto millisecond por por bodlabe
  const CHECKOUT_URL = "checkout.html";
  const MAX_MINI = 6;             // computer e choto card koyta (2 column x 3 row)
  // Offer Zone o Combo Offer, dui jaygay-i: phone (767px porjonto) e 2 ta, tablet/choto laptop (768-1199px) e 3 ta, computer (1200px+) e 6 ta choto card.
  const mqPhone = window.matchMedia("(max-width:767px)"), mqTab = window.matchMedia("(max-width:1199px)");
  const maxMini = () => mqPhone.matches ? 2 : mqTab.matches ? 3 : MAX_MINI;
  const DEFAULT_FLAG = CFG.flag;
  // Layout shobsomoy same thake: 1 ta boro + 6 ta choto card (mot 7). Chalu offer kom hole baki jayga "Coming Soon" card diye bhore dei.
  // Na chaile: false (tahole shudhu Sheet er offer gulo-i dekhabe, offer na thakle section lukiye thakbe)
  const FILL_WITH_COMING_SOON = true;
  const EMPTY_IDS = CFG.emptyIds;          // Coming Soon card e kon product dekhabe (products.js er id)
  const EMPTY_MSG = CFG.emptyMsg;
  // Coming Soon card er timer ei somoy porjonto gone (Sheet e start somoy dewa offer er nijer somoy-i dekhabe). Format: "YYYY-MM-DDTHH:MM:SS+06:00". Faka ("") rakhle filler card e timer thakbe na
  const COMING_SOON_DATE = CFG.comingSoonDate;
  // -------------------------------------------------------------------

  const $ = (id) => document.getElementById(id);
  const SOON_AT = COMING_SOON_DATE ? Date.parse(COMING_SOON_DATE) : 0;
  const soonAt = (o) => o.start || (SOON_AT > Date.now() ? SOON_AT : 0);   // offer er nijer start somoy, na thakle upor er COMING_SOON_DATE
  const zone = $(P + "Zone"), stage = $(P + "Stage"), smallsEl = $(P + "Smalls"), bigEl = $(P + "Big"), gate = $(P + "Gate");
  const barI = $(P + "BarI"), counter = $(P + "Count"), prevBtn = $(P + "Prev"), nextBtn = $(P + "Next");
  const moreBox = $(P + "MoreBox"), moreBtn = $(P + "More"), allEl = $(P + "All"), ctl = $(P + "Ctl");
  const liveEl = $(P + "Live"), liveTxt = $(P + "LiveTxt");
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  bigEl.style.setProperty("--ms", SLIDE_MS + "ms");

  const bn = (s) => String(s).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  const money = (n) => "৳" + Number(n).toLocaleString("en-US");
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => bn(String(n).padStart(2, "0"));
  // "২৫ ডিসেম্বর, রাত ১০:০০" (Bangladesh somoy)
  const when = (ms) => {
    const f = {}; new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Dhaka", hourCycle: "h23", day: "numeric", month: "numeric", hour: "numeric", minute: "numeric" })
      .formatToParts(new Date(ms)).forEach((x) => { f[x.type] = x.value; });
    const h = Number(f.hour), h12 = h % 12 || 12;
    const per = h < 4 ? "রাত" : h < 6 ? "ভোর" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত";
    const mon = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"][Number(f.month) - 1];
    return `${bn(f.day)} ${mon}, ${per} ${bn(h12)}:${bn(f.minute.padStart(2, "0"))}`;
  };

  let raw = [], list = [], items = [], cur = 0, open = false, loaded = false, pending = false;
  // list = Sheet er asol offer. items = list + "Coming Soon" filler (sobshomoy 7 ta, jate layout na bodlay)
  const allSoon = () => items.length > 0 && items.every((o) => o.soon);
  // boro card e shudhu chalu offer ghure; chalu na thakle shob soon (tokhon pura section e Coming Soon)
  const bigList = () => { const l = items.filter((o) => !o.soon); return l.length ? l : items; };

  // ---------- data ----------
  function build() {
    const now = Date.now(), seen = {};
    list = raw.map((o) => {
      if (CFG.combo) return comboItem(o, now, seen);
      const p = Store.BY_ID[Number(o.id)];
      if (!p || seen[p.id]) return null;
      if (o.end && o.end <= now) return null;                  // offer shesh
      if (Store.isOut(p)) return null;                          // stock shesh
      seen[p.id] = true;
      return {
        p, start: o.start || 0, end: o.end || 0,
        soon: o.state === "soon" && !(o.start && o.start <= now),   // start somoy ese gele nijei live hoye jay
        title: o.title || p.name,
        message: o.message || "",
        perks: String(o.benefit || "").split(/\n+|\|/).map((x) => x.trim()).filter(Boolean),
        flag: o.badge || DEFAULT_FLAG
      };
    }).filter(Boolean);
    list.sort((a, b) => Number(a.soon) - Number(b.soon));     // chalu offer age
    items = list.slice();
    if (FILL_WITH_COMING_SOON && loaded) items = items.concat(fillers(1 + MAX_MINI - items.length, seen));
  }

  // ---------- COMBO (ekta combo = 2-6 ta product, ekta combo dam) ----------
  // Server (Combos.gs) theke ashe: {no, title, message, benefit, badge, ids, items:[{id,name,price}], total, price, save, state, start, end, maxSets}
  // Card er jonno ekta "pseudo product" banai: price = combo dam, old = shob product er dam er jogfol. Tahole dam/ছাড়/Save er code same-i thake.
  const badImg = {};   // images/combo/comboN.jpg na thakle collage dekhabo
  function comboItem(o, now, seen) {
    const no = Number(o.no);
    if (!no || seen["c" + no]) return null;
    if (o.end && o.end <= now) return null;                                      // combo shesh
    const prods = (o.ids || []).map((id) => Store.BY_ID[Number(id)]);
    if (prods.length < 2 || prods.length > 6) return null;
    if (prods.some((x) => !x || Store.isOut(x))) return null;   // product nai / stock shesh (option-wala product o cholbe, rong/size cart e bachbe)
    seen["c" + no] = true;
    const sv = {}; (o.items || []).forEach((i) => { sv[i.id] = i; });
    const parts = prods.map((x) => ({ id: x.id, name: x.name, price: Number((sv[x.id] || x).price), img: img(x) }));
    const p = { id: 0, name: o.title, price: Number(o.price), old: Number(o.total), img: `images/combo/combo${no}.jpg`, tint: prods[0].tint, emoji: "🎁" };
    const sets = Math.min(Number(o.maxSets) || 20, ...prods.map((x) => Store.remaining(x)));
    return {
      p, start: o.start || 0, end: o.end || 0,
      soon: o.state === "soon" && !(o.start && o.start <= now),
      title: o.title || p.name, message: o.message || "",
      perks: String(o.benefit || "").split(/\n+|\|/).map((x) => x.trim()).filter(Boolean),
      flag: o.badge || DEFAULT_FLAG,
      combo: { no, ids: prods.map((x) => x.id), parts, sets }
    };
  }
  // combo chhobi: images/combo/comboN.jpg. Na thakle product gulor chhobi diye collage
  function comboPic(o, lazy) {
    const c = o.combo, im = o.p.img;
    if (badImg[c.no]) {
      const pics = c.parts.filter((x) => x.img).slice(0, 4);
      return `<span class="of-collage c${Math.max(2, pics.length)}" aria-hidden="true">${pics.map((x) => `<img src="${esc(x.img)}" alt="" decoding="async">`).join("")}</span>`;
    }
    return `<img class="of-blur" data-cimg="${c.no}" src="${esc(im)}" alt="" aria-hidden="true" decoding="async"><img data-cimg="${c.no}" src="${esc(im)}" alt="${esc(o.title)}" ${lazy ? 'loading="lazy" ' : ""}decoding="async">`;
  }
  // combo er product gulor nam + purono dam
  function partsHTML(o) {
    if (!o.combo) return "";
    return `<ul class="of-parts bn" aria-label="কম্বোতে যা যা আছে">${o.combo.parts.map((x) => `<li><span>${esc(x.name)}</span><s>${money(x.price)}</s></li>`).join("")}</ul>`;
  }
  // choto card e jayga kom, tai product list ta ek line e ghure ghure (ticker) dekhay. Card er size bodlay na
  function miniPartsHTML(o) {
    if (!o.combo) return "";
    const one = o.combo.parts.map((x) => `<span class="mp-i"><span>${esc(x.name)}</span><s>${money(x.price)}</s></span>`).join("");
    const all = o.combo.parts.map((x) => `${x.name} ${money(x.price)}`).join(", ");
    return `<div class="of-parts m-parts bn" role="group" aria-label="কম্বোতে যা যা আছে: ${esc(all)}" title="${esc(all)}"><div class="mp-track" style="--mp-t:${Math.max(8, o.combo.parts.length * 3.2)}s" aria-hidden="true">${one}${one}</div></div>`;
  }
  // combo cart e dewa: cart-core.js e Store.addCombo(no, ids) lagbe (step 3). Ager-ei button dekhabe, kintu cart na thakle barta dekhabe
  function addCombo(btn) {
    const o = items.find((x) => x.combo && x.combo.no === Number(btn.dataset.combo));
    if (!o) return;
    if (typeof Store.addCombo !== "function") { toast("কম্বো কার্ট শীঘ্রই চালু হচ্ছে"); return; }
    const ok = Store.addCombo(o.combo.no, o.combo.ids);
    if (btn.dataset.act === "buy") { if (ok) location.href = CHECKOUT_URL; else toast("এই কম্বো আর কার্টে যোগ করা যাবে না"); return; }
    toast(ok ? "কম্বো কার্টে যোগ হয়েছে" : "এই কম্বো আর কার্টে যোগ করা যাবে না");
  }
  // baki jayga gulo bhorar jonno "Coming Soon" card (timer chhara)
  function fillers(n, used) {
    const out = [];
    if (n <= 0) return out;
    const pool = EMPTY_IDS.concat(PRODUCTS.filter((p) => p.old > p.price).map((p) => p.id), PRODUCTS.map((p) => p.id));
    pool.forEach((id) => {
      const p = Store.BY_ID[id];
      if (out.length >= n || !p || used[p.id] || Store.isOut(p)) return;
      used[p.id] = true;
      out.push({ p, soon: true, filler: true, start: 0, end: 0, title: p.name, message: EMPTY_MSG, perks: [], flag: DEFAULT_FLAG });
    });
    while (out.length < n) out.push({ p: { id: 0, name: "নতুন অফার", emoji: "🎁", tint: "#fbe3d3" }, soon: true, filler: true, start: 0, end: 0, title: "নতুন অফার", message: EMPTY_MSG, perks: [], flag: DEFAULT_FLAG });
    return out;
  }
  const off = (p) => (p.old && p.old > p.price ? Math.round(((p.old - p.price) / p.old) * 100) : 0);
  const img = (p) => (p.images && p.images[0]) || p.img || "";

  // ---------- pieces ----------
  const cd = (t, kind, label, cls) => t ? `<div class="of-count ${cls || ""}" data-t="${t}" data-kind="${kind}">${label ? `<span>${label}</span>` : ""}<div class="t"></div></div>` : "";
  function paint(el) {
    const left = Math.max(0, Number(el.dataset.t) - Date.now());
    const s = Math.floor(left / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), c = s % 60;
    if (el.classList.contains("of-cmp")) { el.textContent = (d ? bn(d) + " দিন " : "") + pad(h) + ":" + pad(m) + ":" + pad(c); return; }
    const parts = el.classList.contains("four") || d > 0 ? [[d, "দিন"], [h, "ঘণ্টা"], [m, "মিনিট"], [c, "সেকেন্ড"]].filter((x, i) => el.classList.contains("four") || i < 3)
      : [[h, "ঘণ্টা"], [m, "মিনিট"], [c, "সেকেন্ড"]];
    el.classList.toggle("hot", el.dataset.kind === "end" && d === 0 && h < 3);
    el.querySelector(".t").innerHTML = parts.map(([v, l]) => `<span>${pad(v)}<small>${l}</small></span>`).join("");
  }
  function stockHTML(p, o) {
    if (o && o.combo) {
      const n = o.combo.sets;
      return n > 0 && n <= 10 ? `<div class="of-stock">🔥 মাত্র ${bn(n)} সেট বাকি!<i><b style="width:${Math.max(8, n * 10)}%"></b></i></div>` : "";
    }
    const rem = Store.remaining(p);
    if (!isFinite(rem) || rem > 10 || rem <= 0) return "";
    const pct = typeof p.stock === "number" && p.stock > 0 ? Math.max(8, Math.round((rem / p.stock) * 100)) : 20;
    return `<div class="of-stock">🔥 মাত্র ${bn(rem)} টি বাকি!<i><b style="width:${pct}%"></b></i></div>`;
  }
  function actionsHTML(p, o) {
    if (o && o.combo) return `<div class="actions"><button class="btn g" type="button" data-combo="${o.combo.no}" data-act="add">কম্বো কার্টে নিন</button><button class="btn r" type="button" data-combo="${o.combo.no}" data-act="buy">Buy now</button></div>`;
    const href = `p/${p.id}.html`;
    return Store.hasOptions(p)
      ? `<div class="actions"><a class="btn g" href="${href}">অপশন বেছে নিন</a></div>`
      : `<div class="actions"><button class="btn g add" type="button" data-id="${p.id}">Add to cart</button><button class="btn r buy" type="button" data-id="${p.id}">Buy now</button></div>`;
  }
  function mediaHTML(o) {
    const p = o.p, im = img(p), pc = off(p), href = `p/${p.id}.html`;
    if (o.combo) {
      const tint = `--tint:${esc(p.tint || "#fbf5d7")}`;
      if (o.soon) return `<div class="of-media" style="${tint}">${comboPic(o)}<span class="of-flag">শীঘ্রই আসছে</span></div>`;
      return `<div class="of-media" style="${tint}">${comboPic(o)}
        <span class="of-flag">${esc(o.flag)}</span>
        ${pc ? `<span class="of-off"><b>${bn(pc)}%</b><small>ছাড়</small></span>` : ""}
      </div>`;
    }
    // of-blur: chhobir-i blur kora copy, chhobi er pichone background hishebe thake (card er background dekha jay na)
    const pic = im ? `<img class="of-blur" src="${esc(im)}" alt="" aria-hidden="true" decoding="async"><img src="${esc(im)}" alt="${esc(p.name)}" decoding="async">` : `<span aria-hidden="true">${esc(p.emoji || "🎁")}</span>`;
    if (o.soon) return `<div class="of-media" style="--tint:${esc(p.tint || "#fbf5d7")}">${pic}<span class="of-flag">শীঘ্রই আসছে</span></div>`;
    return `<a class="of-media" href="${href}" aria-label="${esc(o.title)}" style="--tint:${esc(p.tint || "#fbf5d7")}">${pic}
        <span class="of-flag">${esc(o.flag)}</span>
        ${pc ? `<span class="of-off"><b>${bn(pc)}%</b><small>ছাড়</small></span>` : ""}
      </a>${window.wishBtn ? window.wishBtn(p.id) : ""}`;
  }
  function priceHTML(p) {
    const save = off(p) ? p.old - p.price : 0;
    return `<div class="of-price"><span>${money(p.price)}</span>${p.old ? `<s>${money(p.old)}</s>` : ""}${save ? `<em>Save ${money(save)}</em>` : ""}</div>`;
  }
  // card er upor transparent black overlay: "Coming Soon" + timer
  function soonHTML(o, small) {
    return `<div class="of-soon${small ? " sm" : ""}"><strong class="bn">Coming Soon</strong>
      ${soonAt(o) ? `${small ? "" : `<small class="bn">অফার শুরু হবে ${esc(when(soonAt(o)))}</small>`}${cd(soonAt(o), "start", "", small ? "" : "big")}` : `<small class="bn">খুব শীঘ্রই আসছে, চোখ রাখুন!</small>`}
    </div>`;
  }

  function slideHTML(o) {
    const p = o.p, href = `p/${p.id}.html`;
    if (o.soon) return `${mediaHTML(o)}
      <div class="of-body">
        <h3 class="of-title bn">${esc(o.title)}</h3>
        ${o.message ? `<p class="of-msg bn">${esc(o.message)}</p>` : ""}
      </div>${soonHTML(o)}`;
    return `${mediaHTML(o)}
      <div class="of-body">
        <h3 class="of-title bn">${o.combo ? esc(o.title) : `<a href="${href}">${esc(o.title)}</a>`}</h3>
        ${o.message ? `<p class="of-msg bn">${esc(o.message)}</p>` : ""}
        ${partsHTML(o)}
        ${o.perks.length ? `<ul class="of-perks bn">${o.perks.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${priceHTML(p)}
        ${cd(o.end, "end", "⏰ অফার শেষ হতে বাকি")}
        ${stockHTML(p, o)}
        ${actionsHTML(p, o)}
      </div>`;
  }
  function miniHTML(o, idx) {
    const p = o.p, im = img(p), pc = off(p);
    const pic = `${o.combo ? comboPic(o, true) : im ? `<img class="of-blur" src="${esc(im)}" alt="" aria-hidden="true" loading="lazy" decoding="async"><img src="${esc(im)}" alt="" loading="lazy" decoding="async">` : `<span aria-hidden="true">${esc(p.emoji || "🎁")}</span>`}
          ${!o.soon && pc ? `<span class="m-off">${bn(pc)}% ছাড়</span>` : ""}`;
    const tint = `--tint:${esc(p.tint || "#fbf5d7")}`;
    // Coming Soon card: click hoy na, button o nai
    if (o.soon) return `<div class="of-mini is-soon" role="group" aria-label="${esc(o.title)} শীঘ্রই আসছে">
        <span class="m-img" style="${tint}">${pic}</span>
        <span class="m-info bn">
          <span class="m-name">${esc(o.title)}</span>
          ${o.message ? `<span class="m-msg">${esc(o.message)}</span>` : ""}
        </span>
        <span class="m-soon"><b>Coming Soon</b>${soonAt(o) ? `<span class="of-cmp" data-t="${soonAt(o)}" data-kind="start"></span>` : ""}</span>
      </div>`;
    // chalu offer: chhobi/nam e click korle boro card e ashe. Timer + Add to cart + Buy now prottek card e thake
    return `<article class="of-mini">
        <button class="m-img" type="button" data-go="${idx}" style="${tint}" aria-label="${esc(o.title)} অফারটি বড় করে দেখুন">${pic}</button>
        <div class="m-info bn">
          <button class="m-name" type="button" data-go="${idx}">${esc(o.title)}</button>
          ${o.message ? `<span class="m-msg">${esc(o.message)}</span>` : ""}
          ${o.combo && !o.message ? `<span class="m-msg">${bn(o.combo.parts.length)} টি পণ্য একসাথে</span>` : ""}
          ${miniPartsHTML(o)}
          <span class="m-price">${money(p.price)}${p.old ? `<s>${money(p.old)}</s>` : ""}</span>
          ${o.end ? `<span class="of-cmp m-timer" data-t="${o.end}" data-kind="end"></span>` : ""}
          ${actionsHTML(p, o)}
        </div>
      </article>`;
  }
  function allCardHTML(o, i) {
    const p = o.p, href = `p/${p.id}.html`;
    if (o.soon) return `<article class="of-all-card" style="animation-delay:${Math.min(i, 8) * 0.05}s">
      ${mediaHTML(o)}
      <div class="of-body"><h3 class="of-title bn">${esc(o.title)}</h3>${o.message ? `<p class="of-msg bn">${esc(o.message)}</p>` : ""}</div>
      ${soonHTML(o, true)}
    </article>`;
    return `<article class="of-all-card" style="animation-delay:${Math.min(i, 8) * 0.05}s">
      ${mediaHTML(o)}
      <div class="of-body">
        <h3 class="of-title bn">${o.combo ? esc(o.title) : `<a href="${href}">${esc(o.title)}</a>`}</h3>
        ${o.message ? `<p class="of-msg bn">${esc(o.message)}</p>` : ""}
        ${partsHTML(o)}
        ${priceHTML(p)}
        ${cd(o.end, "end", "⏰ অফার শেষ হতে বাকি")}
        ${actionsHTML(p, o)}
      </div>
    </article>`;
  }
  // sob offer Coming Soon: pura section er majhe boro overlay
  function gateHTML() {
    const starts = list.map((o) => o.start).filter((t) => t > Date.now());
    const first = starts.length ? Math.min.apply(null, starts) : 0;
    gate.innerHTML = `<div class="of-gate-in">
      <h3 class="bn">Coming Soon</h3>
      <p class="bn">${first ? `${CFG.zoneName} শুরু হবে ${esc(when(first))}` : CFG.emptyMsg}</p>
      ${first ? cd(first, "start", "", "four big") : ""}
      <small class="bn">সময় হলেই অফার নিজে থেকে চালু হয়ে যাবে। এই পেজে চোখ রাখুন!</small>
    </div>`;
  }

  // ---------- render ----------
  // daner 6 ta choto card: age onno chalu offer gulo (click korle boro card e ashe), tarpor Coming Soon gulo
  function paintSmalls() {
    const b = bigList(), out = [];
    for (let k = 1; k < b.length; k++) out.push({ o: b[(cur + k) % b.length], idx: (cur + k) % b.length });
    items.filter((o) => o.soon && !b.includes(o)).forEach((o) => out.push({ o, idx: -1 }));
    const minis = out.slice(0, maxMini());
    zone.className = "of-zone s" + minis.length + (allSoon() ? " all-soon" : "");
    smallsEl.innerHTML = minis.map((m) => miniHTML(m.o, m.idx)).join("");
  }
  function restartBar() {
    barI.classList.remove("run");
    if (bigList().length < 2 || reduce || allSoon()) return;
    void barI.offsetWidth;
    barI.classList.add("run");
  }
  function show(i, dir, first) {
    const b = bigList(), n = b.length;
    cur = (i + n) % n;
    const old = stage.querySelector(".of-slide:not(.leave)");
    const el = document.createElement("div");
    el.className = "of-slide" + (first || reduce ? "" : " enter");
    el.innerHTML = slideHTML(b[cur]);
    stage.style.setProperty("--dx", (dir < 0 ? -48 : 48) + "px");
    stage.appendChild(el);
    if (old) { old.classList.add("leave"); old.setAttribute("aria-hidden", "true"); setTimeout(() => old.remove(), reduce ? 0 : 600); }
    if (!first && !reduce) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("enter")));
    counter.textContent = `${bn(cur + 1)} / ${bn(n)}`;
    paintSmalls();
    tick();
    restartBar();
  }
  const go = (d) => { if (bigList().length > 1 && !allSoon()) show(cur + d, d); };

  // Menu theke ("index.html#offer-zone" / "#combo-offer") ashle ei section e niye ashe.
  // Section data load hoye dekha deya porjonto opekkha kore, tai prothom render er por scroll kori.
  let jumped = false, userMoved = false;
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((ev) => window.addEventListener(ev, () => { userMoved = true; }, { passive: true }));
  function jumpHere(force) {
    if (location.hash !== "#" + CFG.sec || sec.hidden) return;
    if (jumped && !force) return;
    jumped = true;
    sec.scrollIntoView({ behavior: "auto", block: "start" });
    // chhobi/onno section load hoye layout sorle ekbar thik kore dei (jodi user nije scroll na kore thake)
    setTimeout(() => { if (!userMoved && location.hash === "#" + CFG.sec) sec.scrollIntoView({ behavior: "auto", block: "start" }); }, 800);
  }
  window.addEventListener("hashchange", () => {
    if (location.hash !== "#" + CFG.sec) return;
    if (!loaded) { jumped = false; return; }           // load hole nijei jabe
    if (sec.hidden) { toast(CFG.emptyMsg); return; }   // ei mUhurte kono offer nai
    userMoved = false; jumpHere(true);
  });
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href$="#' + CFG.sec + '"]');
    if (a && location.hash === "#" + CFG.sec && loaded && sec.hidden) toast(CFG.emptyMsg);   // ekhon-i oi hash e achi, tai hashchange hobe na
  });
  function renderAll() {
    if (!open) return;
    allEl.innerHTML = list.map(allCardHTML).join("");
    tick();
  }
  function render() {
    build();
    if (!loaded || !items.length) { sec.hidden = true; stage.innerHTML = ""; return; }
    sec.hidden = false;
    jumpHere();
    const soonAll = allSoon();
    if (soonAll) open = false;
    stage.innerHTML = "";
    if (cur >= bigList().length) cur = 0;

    liveEl.classList.toggle("soon", soonAll);
    liveTxt.textContent = soonAll ? "COMING SOON" : CFG.liveText;
    zone.inert = soonAll;
    gate.hidden = !soonAll;
    if (soonAll) gateHTML();

    ctl.hidden = bigList().length < 2 || soonAll;
    allEl.hidden = !open;
    moreBox.hidden = soonAll || (list.length <= 1 + maxMini() && !open);
    moreBtn.setAttribute("aria-expanded", String(open));
    moreBtn.firstChild.nodeValue = open ? CFG.hideText + " " : CFG.moreText + " ";
    show(cur, 1, true);
    renderAll();
  }

  // ---------- countdown (1 sec por por). Somoy shesh/shuru hole abar render ----------
  function tick() {
    let flip = false;
    sec.querySelectorAll("[data-t]").forEach((el) => { if (Number(el.dataset.t) <= Date.now()) flip = true; else paint(el); });
    if (flip && !pending) { pending = true; setTimeout(() => { pending = false; render(); }, 400); }
  }
  setInterval(() => { if (!document.hidden && !sec.hidden) tick(); }, 1000);

  // Screen er size bodlale (jemon phone ghurale) choto card er shonkha abar thik kori
  const onSize = () => { if (loaded) render(); };
  [mqPhone, mqTab].forEach((m) => (m.addEventListener ? m.addEventListener("change", onSize) : m.addListener(onSize)));

  // ---------- events ----------
  prevBtn.addEventListener("click", () => go(-1));
  nextBtn.addEventListener("click", () => go(1));
  barI.addEventListener("animationend", () => go(1));
  smallsEl.addEventListener("click", (e) => { if (e.target.closest(".actions")) return; const b = e.target.closest("[data-go]"); if (b) show(Number(b.dataset.go), 1); });
  moreBtn.addEventListener("click", () => {
    open = !open;
    allEl.hidden = !open;
    moreBtn.setAttribute("aria-expanded", String(open));
    moreBtn.firstChild.nodeValue = open ? CFG.hideText + " " : CFG.moreText + " ";
    if (open) { renderAll(); allEl.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }); }
  });
  bigEl.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") bigEl.classList.add("hold"); });
  bigEl.addEventListener("pointerleave", () => bigEl.classList.remove("hold"));
  bigEl.addEventListener("focusin", () => bigEl.classList.add("hold"));
  bigEl.addEventListener("focusout", () => bigEl.classList.remove("hold"));
  document.addEventListener("visibilitychange", () => bigEl.classList.toggle("hold", document.hidden));

  let x0 = null, y0 = 0;
  stage.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  }, { passive: true });

  // combo chhobi (images/combo/comboN.jpg) na paile product gulor collage dekhabe
  sec.addEventListener("error", (e) => {
    const t = e.target;
    if (!t || t.tagName !== "IMG" || !t.dataset.cimg) return;
    const no = Number(t.dataset.cimg);
    if (badImg[no]) return;
    badImg[no] = true;
    render();
  }, true);

  let toastT;
  function toast(msg) {
    const t = $("toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 1800);
  }
  sec.addEventListener("click", (e) => {
    const cb = e.target.closest("[data-combo]");
    if (cb) { addCombo(cb); return; }
    const add = e.target.closest(".add"), buy = e.target.closest(".buy");
    if (!add && !buy) return;
    const key = String((add || buy).dataset.id);
    const n = Store.add(key, 1);
    if (buy) {
      if (n || Store.read().includes(key)) location.href = CHECKOUT_URL;
      else toast("এই পণ্য আর কার্টে যোগ করা যাবে না");
      return;
    }
    toast(n ? "কার্টে যোগ হয়েছে" : "এই পণ্য আর কার্টে যোগ করা যাবে না");
  });

  // ---------- load from Google Sheet (60 sec cache) ----------
  // Data na ashle (Apps Script e notun version deploy hoy ni, net nai, ba Sheet khali): CFG.showEmpty true hole Coming Soon card soho section dekhabe
  function fallback() { if (CFG.showEmpty && !loaded) { raw = []; loaded = true; render(); } }
  function load() {
    if (typeof SITE === "undefined" || !SITE.orderEndpoint) { fallback(); return; }
    try {
      const c = JSON.parse(sessionStorage.getItem(CFG.cache) || "null");
      if (c && Date.now() - c.t < 60000 && Array.isArray(c.list)) { raw = c.list; loaded = true; if (CFG.combo && Store.setCombos) Store.setCombos(raw); render(); return; }
    } catch (e) {}
    fetch(SITE.orderEndpoint + "?action=" + CFG.action)
      .then((r) => r.json())
      .then((d) => {
        if (!d || !d.ok || !Array.isArray(d[CFG.key])) { fallback(); return; }
        raw = d[CFG.key]; loaded = true;
        if (CFG.combo && Store.setCombos) Store.setCombos(raw);
        try { sessionStorage.setItem(CFG.cache, JSON.stringify({ t: Date.now(), list: raw })); } catch (e) {}
        render();
      })
      .catch(fallback);
  }
  document.addEventListener("stock:updated", () => { if (loaded) render(); });
  load();
}

if (typeof PRODUCTS !== "undefined" && typeof Store !== "undefined") ZONES.forEach(initZone);
