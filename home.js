// ---- Hero image slider: 4 ta chhobi auto slide hoy (default 4 sec, index.html e data-ms bodlan) ----
(function () {
  const box = document.getElementById("heroSlides"), dotsEl = document.getElementById("heroDots");
  if (!box) return;
  const ms = Number(box.dataset.ms) || 4000;
  let slides = [...box.querySelectorAll(".hero-slide")], cur = 0, timer = null, paused = false, leaveT = null;

  // chhobi na pele (file ekhono upload hoyni) oi slide bad, site bhange na
  const drop = (sl) => {
    if (slides.length <= 1) return;
    const was = slides.indexOf(sl);
    sl.remove(); slides = slides.filter((x) => x !== sl);
    if (was <= cur && cur > 0) cur--;
    slides.forEach((x, i) => x.classList.toggle("is-active", i === cur));
    buildDots(); restart();
  };
  slides.forEach((sl) => {
    const img = sl.querySelector("img"); if (!img) return;
    img.addEventListener("error", () => drop(sl), { once: true });
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) drop(sl);
  });

  function buildDots() {
    if (!dotsEl) return;
    dotsEl.innerHTML = "";
    if (slides.length < 2) return;
    slides.forEach((_, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.setAttribute("role", "tab");
      b.setAttribute("aria-label", "Slide " + (i + 1));
      b.setAttribute("aria-selected", i === cur ? "true" : "false");
      b.addEventListener("click", () => { go(i); restart(); });
      dotsEl.appendChild(b);
    });
  }

  function go(n, dir) {
    n = (n + slides.length) % slides.length;
    if (n === cur || slides.length < 2) return;
    if (dir === undefined) dir = n > cur ? 1 : -1;
    box.classList.toggle("back", dir < 0);
    const from = slides[cur], to = slides[n];
    slides.forEach((x) => x.classList.remove("is-prev"));
    from.classList.remove("is-active"); from.classList.add("is-prev");
    to.classList.add("is-active");
    to.querySelector("img") && (to.querySelector("img").loading = "eager");
    cur = n;
    if (dotsEl) [...dotsEl.children].forEach((d, i) => d.setAttribute("aria-selected", i === cur ? "true" : "false"));
    clearTimeout(leaveT); leaveT = setTimeout(() => from.classList.remove("is-prev"), 1000);
  }

  function stop() { clearInterval(timer); timer = null; }
  function start() { if (slides.length < 2 || timer) return;   // Reduce-motion on thakleo auto slide chalu thakbe
    timer = setInterval(() => { if (!paused && !document.hidden) go(cur + 1, 1); }, ms); }
  function restart() { stop(); start(); }

  // mouse upore thakle ba keyboard focus thakle thambe
  box.addEventListener("mouseenter", () => { paused = true; });
  box.addEventListener("mouseleave", () => { paused = false; });
  if (dotsEl) { dotsEl.addEventListener("focusin", () => { paused = true; }); dotsEl.addEventListener("focusout", () => { paused = false; }); }

  // phone e swipe
  let x0 = null, y0 = 0;
  box.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  box.addEventListener("touchend", (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) { go(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); restart(); }
  }, { passive: true });

  buildDots(); start();
})();

// Home page sections. Data ashe products.js theke (products.js ar cart-core.js age load korte hobe).
(function () {
  if (typeof PRODUCTS === "undefined" || typeof Store === "undefined") return;

  // ---- Settings -----------------------------------------------------
  const CHECKOUT_URL = "checkout.html";
  const CAT_LABEL = { toys: "Toys", clothing: "Clothing", shoes: "Shoes", bags: "Bags", feeding: "Feeding", care: "Care", accessories: "Accessories", bedding: "Bedding", learning: "Learning", combo: "Combo Offer" };
  // -------------------------------------------------------------------

  const money = (n) => "৳" + n.toLocaleString("en-US");
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const $ = (s) => document.querySelector(s);

  // ---- Slider (reviews + New Arrival e same). 4 sec por por slide, dui pashe arrow ----
  const SLIDE_MS = 4000;               // default: 4 sec. Section er alada somoy: index.html e data-ms="3000" (3 sec)
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function makeSlider(wrap) {
    const slider = wrap.querySelector(".sl-slider"), track = wrap.querySelector(".sl-track");
    const prevBtn = wrap.querySelector(".sl-nav.prev"), nextBtn = wrap.querySelector(".sl-nav.next");
    const ms = Number(wrap.dataset.ms) || SLIDE_MS;
    let idx = 0, total = 0, timer = null, busy = false, hovered = false;

    const perView = () => Number(getComputedStyle(slider).getPropertyValue("--pv")) || 3;
    const stepPx = () => {
      const li = track.children[0];
      return li ? li.offsetWidth + (parseFloat(getComputedStyle(track).columnGap) || 0) : 0;
    };
    function moveTo(i, animate) {
      track.style.transition = animate ? "" : "none";
      track.style.transform = i ? `translateX(${-i * stepPx()}px)` : "";
    }
    function stop() { clearInterval(timer); timer = null; }
    function start() {
      stop();
      if (reduceMotion || hovered || total <= perView()) return;
      timer = setInterval(() => { if (!document.hidden) go(1); }, ms);
    }
    // dir = 1 (pore), -1 (age). Arrow click ar auto slide duto e eta chalay
    function go(dir) {
      if (total <= perView()) return;
      if (slider.classList.contains("static")) { slider.scrollBy({ left: dir * stepPx() }); return; }
      if (busy) return;
      busy = true; setTimeout(() => { busy = false; }, 750);
      if (dir < 0 && idx === 0) { idx = total; moveTo(idx, false); void track.offsetWidth; }   // shuru theke pichone: clone theke shuru
      idx += dir;
      moveTo(idx, true);
    }
    // Shesh card er por prothom card gulo clone kore rakhi, tahole slide ghure prothome ashe, kono jhhatka lage na
    function layout() {
      stop();
      track.querySelectorAll(".sl-clone").forEach((n) => n.remove());
      total = track.children.length;
      idx = 0; moveTo(0, false);
      const pv = perView();
      slider.classList.toggle("static", reduceMotion || total <= pv);
      prevBtn.hidden = nextBtn.hidden = total <= pv;
      wrap.classList.toggle("has-nav", total > pv);   // arrow thakle duidike jayga rakhi
      if (!reduceMotion && total > pv) {
        [...track.children].slice(0, Math.min(total, Math.max(4, pv))).forEach((li) => {
          const c = li.cloneNode(true);
          c.classList.add("sl-clone"); c.setAttribute("aria-hidden", "true");
          c.querySelectorAll("a,button").forEach((a) => a.setAttribute("tabindex", "-1"));
          track.appendChild(c);
        });
      }
      start();
    }
    track.addEventListener("transitionend", (e) => {
      if (e.target !== track || idx < total) return;
      idx = 0; moveTo(0, false);                      // clone e pouchhe gele chupchap shurute phire jai
    });
    prevBtn.addEventListener("click", () => { go(-1); start(); });
    nextBtn.addEventListener("click", () => { go(1); start(); });
    // Mouse upore thakle auto slide thambe (phone e thambe na)
    wrap.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hovered = true; stop(); } });
    wrap.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { hovered = false; start(); } });
    wrap.addEventListener("focusin", (e) => { if (e.target.matches(":focus-visible")) stop(); });
    wrap.addEventListener("focusout", start);
    let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout, 200); });

    return { refresh: layout, stop };
  }

  // ---- 1) Category slider ---------------------------------------------
  document.querySelectorAll(".cat-sl").forEach((w) => makeSlider(w).refresh());

  // ---- 1) Category card e "N টি পণ্য" --------------------------------
  document.querySelectorAll("[data-count-cat]").forEach((el) => {
    const n = PRODUCTS.filter((p) => p.cat === el.dataset.countCat).length;
    el.textContent = n ? n.toLocaleString("bn-BD") + " টি পণ্য" : "";
  });

  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  }

  // ---- Product card (shop page er card er moto) ----------------------
  function cardHTML(p) {
    const im = (p.images && p.images[0]) || p.img;
    const href = `p/${p.id}.html`;
    const out = Store.isOut(p);
    const pick = Store.hasOptions(p) && !out;   // color/size thakle product page e niye jabe
    return `
      <article class="card" data-href="${href}">
        ${window.wishBtn ? window.wishBtn(p.id) : ""}
        <a class="thumb-link" href="${href}" aria-label="${esc(p.name)}">
          <div class="thumb" style="--tint:${p.tint}">
            ${out ? `<span class="badge soldout">স্টক শেষ</span>` : p.badge ? `<span class="badge ${p.badge === "New" ? "new" : ""}">${esc(p.badge)}</span>` : ""}
            ${im ? `<img src="${esc(im)}" alt="${esc(p.name)}" loading="lazy">` : `<span aria-hidden="true">${p.emoji}</span>`}
          </div>
        </a>
        <div class="info">
          <p class="cat">${CAT_LABEL[p.cat] || ""}</p>
          <h3 class="name bn"><a href="${href}">${esc(p.name)}</a></h3>
          ${typeof Reviews !== "undefined" ? Reviews.badge(p.id) : ""}
          <div class="price">${money(p.price)}${p.old ? `<s>${money(p.old)}</s>` : ""}</div>
          ${pick
            ? `<div class="actions single"><a class="btn g" href="${href}">অপশন বেছে নিন</a></div>`
            : `<div class="actions">
            <button class="btn g add" type="button" data-id="${p.id}" ${out ? "disabled" : ""}>Add to cart</button>
            <button class="btn r buy" type="button" data-id="${p.id}" ${out ? "disabled" : ""}>Buy now</button>
          </div>`}
        </div>
      </article>`;
  }

  // ---- Top Selling: wide card (chhobi bame, tothyo daane) ----
  function wideHTML(p) {
    const im = (p.images && p.images[0]) || p.img;
    const href = `p/${p.id}.html`;
    const out = Store.isOut(p);
    const pick = Store.hasOptions(p) && !out;
    const save = p.old && p.old > p.price ? p.old - p.price : 0;
    return `
      <article class="tp-card" data-href="${href}">
        ${window.wishBtn ? window.wishBtn(p.id) : ""}
        ${out ? `<span class="tp-flag out">স্টক শেষ</span>` : `<span class="tp-flag">Best Selling</span>`}
        <a class="tp-thumb" href="${href}" aria-label="${esc(p.name)}" style="--tint:${p.tint}">
          ${im ? `<img class="tp-blur" src="${esc(im)}" alt="" aria-hidden="true" loading="lazy"><img src="${esc(im)}" alt="${esc(p.name)}" loading="lazy">` : `<span aria-hidden="true">${p.emoji}</span>`}
          ${save ? `<span class="tp-off"><b>${money(save)}</b><small>ছাড়</small></span>` : ""}
        </a>
        <div class="tp-info">
          <h3 class="name bn"><a href="${href}">${esc(p.name)}</a></h3>
          ${typeof Reviews !== "undefined" ? Reviews.badge(p.id) : ""}
          <div class="tp-price"><span>${money(p.price)}</span>${p.old ? `<s>${money(p.old)}</s>` : ""}</div>
          ${save ? `<span class="tp-save">Save ${money(save)}</span>` : ""}
          ${pick
            ? `<div class="actions single"><a class="btn g" href="${href}">অপশন বেছে নিন</a></div>`
            : `<div class="actions">
            <button class="btn g add" type="button" data-id="${p.id}" ${out ? "disabled" : ""}>Add to cart</button>
            <button class="btn r buy" type="button" data-id="${p.id}" ${out ? "disabled" : ""}>Buy now</button>
          </div>`}
        </div>
      </article>`;
  }

  // Kon section e kon product dekhabe
  const LISTS = {
    // sobcheye notun (boro id) age
    new: () => [...PRODUCTS].sort((a, b) => b.id - a.id),
    // products.js e best: true deya product gulo (products.js er order e). Kono product na thakle section hide hobe
    best: () => PRODUCTS.filter((p) => p.best === true)
  };

  const boxes = [...document.querySelectorAll("[data-list]")];
  // .sl-wrap er bhitore thaka box gulo slider hobe (jemon New Arrival)
  boxes.forEach((box) => { const w = box.closest(".sl-wrap"); if (w) box._sl = makeSlider(w); });

  function renderLists() {
    boxes.forEach((box) => {
      const pick = LISTS[box.dataset.list];
      if (!pick) return;
      const wide = box.dataset.style === "wide";
      const all = pick();
      // Best Seller (wide): kono limit nai, sob best product slider e. Onno section e data-limit mane
      const list = wide ? all : all.slice(0, Number(box.dataset.limit) || 4);
      const sec = box.closest(".home-sec");
      if (!list.length) { sec.hidden = true; if (box._sl) box._sl.stop(); return; }
      sec.hidden = false;
      if (wide) {
        // Best Seller: ager 2x2 design-i. Duto card ek column e (upore-niche), column gulo slide hoy.
        // Tai 4 ta card (2 column) dekha jay, ar slide korle ek column kore sore, notun duto card dhoke.
        const cols = [];
        for (let i = 0; i < list.length; i += 2) cols.push(`<div class="tp-col">${list.slice(i, i + 2).map(wideHTML).join("")}</div>`);
        box.innerHTML = cols.join("");
      } else {
        box.innerHTML = list.map(cardHTML).join("");
      }
      if (box._sl) box._sl.refresh();
      const more = sec.querySelector("#bestMore");
      if (more) more.hidden = true;                 // sob product slider e ache, "See All" lagche na
    });
  }

  boxes.forEach((box) => {
    box.addEventListener("click", (e) => {
      const add = e.target.closest(".add");
      const buy = e.target.closest(".buy");
      if (!add && !buy) {
        const card = e.target.closest(".card, .tp-card");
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
  });

  renderLists();
  document.addEventListener("stock:updated", renderLists);
  document.addEventListener("reviews:updated", renderLists);

  // ---- Customer reviews (reviews-core.js: hater lekha + Approved, duto ek shathe) ----
  (function () {
    const sec = $("#reviews");
    if (!sec || typeof Reviews === "undefined") return;

    const MAX_SHOWN = 12;          // sob mile max koyta review slider e thakbe
    const bnum = (n) => n.toLocaleString("bn-BD");
    const track = $("#revGrid");
    const slider = makeSlider(track.closest(".sl-wrap"));

    function renderReviews() {
      const list = Reviews.all();
      if (!list.length) { slider.stop(); sec.hidden = true; return; }       // review nai: section hide thakbe

      const st = Reviews.stats(list);
      $("#revSummary").textContent = `${bnum(list.length)} জন গ্রাহকের রিভিউ, গড় রেটিং ${bnum(st.avg)}/৫`;

      const shown = list.slice(0, MAX_SHOWN);
      track.innerHTML = shown.map((r) => {
        const prod = r.product ? PRODUCTS.find((p) => p.id === r.product) : null;
        return `
          <li class="rev-card">
            <div class="rev-stars" role="img" aria-label="${r.rating} out of 5">${Reviews.stars(r.rating)}</div>
            <p class="rev-text bn">${esc(r.text)}</p>
            ${r.reply ? `<div class="rv-reply"><strong>pandar Baccha-র উত্তর</strong>${esc(r.reply)}</div>` : ""}
            <div class="rev-who">
              <strong class="bn">${esc(r.name)}</strong>
              ${r.place || r.date ? `<small class="bn">${[r.place, r.date].filter(Boolean).map(esc).join(" · ")}</small>` : ""}
              ${prod ? `<a class="rev-prod bn" href="p/${prod.id}.html">পণ্য: ${esc(prod.name)}</a>` : ""}
            </div>
          </li>`;
      }).join("");
      sec.hidden = false;
      slider.refresh();
    }

    renderReviews();
    document.addEventListener("reviews:updated", renderReviews);   // Sheet theke Approved review ashle
  })();
})();
