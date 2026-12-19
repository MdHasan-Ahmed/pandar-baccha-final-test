// Header: search, wishlist, cart count, "More" menu + active link in the sticky bottom menu.
(function () {
  const $ = (s, r) => (r || document).querySelector(s);

  function fileOf(pathname) {
    let f = pathname.split("/").pop();
    if (!f) f = "index.html";
    if (!f.includes(".")) f += ".html";
    return f;
  }
  const page = fileOf(location.pathname);

  // ===== Active link in the sticky menu (follows the category on shop.html) =====
  const links = document.querySelectorAll(".links a, .cat-panel a");
  window.setNavActive = function (cat) {
    const current = cat || new URLSearchParams(location.search).get("cat") || "all";
    links.forEach((a) => {
      const url = new URL(a.getAttribute("href"), location.href);
      const sameFile = fileOf(url.pathname) === page;
      let on = sameFile;
      if (sameFile && page === "shop.html") on = (url.searchParams.get("cat") || "all") === current;
      // Home page e: #offer-zone / #combo-offer hole oi menu active, na hole Home
      if (sameFile && page === "index.html") on = (url.hash || "#home") === (location.hash === "#offer-zone" || location.hash === "#combo-offer" ? location.hash : "#home");
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    // Menu onek lomba hole (phone e scroll hoy), active category ta jate dekha jay
    const act = document.querySelector(".links a.active");
    if (act && act.closest(".links")) { const box = act.closest(".links"); box.scrollLeft = Math.max(0, act.offsetLeft - (box.clientWidth - act.offsetWidth) / 2); }
  };
  window.setNavActive();
  window.addEventListener("hashchange", () => window.setNavActive());

  // ===== Menu strip: right/left fade hint (aro item ache bujhate) =====
  const strip = $(".links"), stripWrap = $(".links-wrap");
  function drawFade() {
    if (!strip || !stripWrap) return;
    const max = strip.scrollWidth - strip.clientWidth;
    stripWrap.classList.toggle("can-left", strip.scrollLeft > 4);
    stripWrap.classList.toggle("can-right", strip.scrollLeft < max - 4);
  }
  if (strip) {
    strip.addEventListener("scroll", drawFade, { passive: true });
    window.addEventListener("resize", drawFade);
    window.addEventListener("load", drawFade);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawFade);
    drawFade();
  }

  // ===== "All" button: shob category ekshathe (phone e) =====
  const allBtn = $("#catAll"), catPanel = $("#catPanel");
  if (allBtn && catPanel) {
    const setPanel = (open) => {
      catPanel.hidden = !open;
      allBtn.setAttribute("aria-expanded", String(open));
      allBtn.classList.toggle("on", open);
    };
    allBtn.addEventListener("click", () => setPanel(catPanel.hidden));
    catPanel.addEventListener("click", (e) => { if (e.target.closest("a")) setPanel(false); });
    document.addEventListener("click", (e) => { if (!e.target.closest(".cat-nav")) setPanel(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !catPanel.hidden) { setPanel(false); allBtn.focus(); }
    });
  }

  // ===== Highlight the header icon of the current page =====
  document.querySelectorAll(".top-actions a[data-page]").forEach((a) => {
    if (a.dataset.page === page) {
      a.classList.add("on");
      const menu = a.closest(".more-menu");
      if (menu) $(".more-btn").classList.add("on");
    }
  });

  // ===== Search: no popup. Enter / button -> shop page. On the shop page it filters live. =====
  const form = $("#siteSearch"), input = $("#navSearch");
  if (form && input) {
    const urlQ = new URLSearchParams(location.search).get("q");
    if (urlQ && page === "shop.html") input.value = urlQ;
    form.addEventListener("submit", (e) => {
      if (page === "shop.html" && typeof window.shopSearch === "function") {
        e.preventDefault();
        window.shopSearch(input.value);
        return;
      }
      if (!input.value.trim()) { e.preventDefault(); input.focus(); }
    });
    input.addEventListener("input", () => {
      if (page === "shop.html" && typeof window.shopSearch === "function") window.shopSearch(input.value);
    });
  }

  // ===== "More" dropdown =====
  const moreBtn = $("#moreBtn"), moreMenu = $("#moreMenu");
  if (moreBtn && moreMenu) {
    const setOpen = (open) => {
      moreMenu.hidden = !open;
      moreBtn.setAttribute("aria-expanded", String(open));
    };
    moreBtn.addEventListener("click", () => setOpen(moreMenu.hidden));
    document.addEventListener("click", (e) => { if (!e.target.closest(".more")) setOpen(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !moreMenu.hidden) { setOpen(false); moreBtn.focus(); }
    });
  }

  // ===== Wishlist (saved in this browser) =====
  const WKEY = "wishlist";
  const Wish = {
    read() {
      try { const a = JSON.parse(localStorage.getItem(WKEY) || "[]"); return Array.isArray(a) ? a.map(Number) : []; }
      catch (e) { return []; }
    },
    has(id) { return Wish.read().includes(Number(id)); },
    toggle(id) {
      id = Number(id);
      let a = Wish.read();
      a = a.includes(id) ? a.filter((x) => x !== id) : a.concat(id);
      try { localStorage.setItem(WKEY, JSON.stringify(a)); } catch (e) {}
      document.dispatchEvent(new CustomEvent("wish:changed"));
      return a.includes(id);
    },
  };
  window.Wish = Wish;

  function drawWish() {
    const b = $("#wishCount");
    if (!b) return;
    const n = Wish.read().length;
    b.textContent = n; b.hidden = n === 0;
  }
  document.addEventListener("wish:changed", drawWish);
  window.addEventListener("storage", drawWish);
  window.addEventListener("pageshow", drawWish);
  drawWish();

  // Heart buttons on product cards (any element with .wish-btn[data-id])
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".wish-btn");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const on = Wish.toggle(b.dataset.id);
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Remove from wishlist" : "Add to wishlist");
  });
  document.addEventListener("wish:changed", () => {
    document.querySelectorAll(".wish-btn").forEach((b) => {
      const on = Wish.has(b.dataset.id);
      b.setAttribute("aria-pressed", String(on));
      b.setAttribute("aria-label", on ? "Remove from wishlist" : "Add to wishlist");
    });
  });
  window.wishBtn = (id) => {
    const on = Wish.has(id);
    return '<button class="wish-btn" type="button" data-id="' + id + '" aria-pressed="' + on + '" aria-label="' +
      (on ? "Remove from wishlist" : "Add to wishlist") + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-8-4.9-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 6.1-8 11-8 11z"/></svg></button>';
  };

  // ===== Cart button (count comes from Store in cart-core.js) =====
  const cartBtn = $("#navCart");
  function drawCart() {
    const b = $("#cartCount");
    if (!b || typeof Store === "undefined") return;
    let n = 0;
    try { n = Store.read().length; } catch (e) {}
    b.textContent = n; b.hidden = n === 0;
  }
  document.addEventListener("cart:changed", drawCart);
  window.addEventListener("pageshow", drawCart);
  window.addEventListener("load", drawCart);
  if (cartBtn) {
    cartBtn.addEventListener("click", () => {
      if (window.cartUI) window.cartUI.open();
      else location.href = (typeof Store !== "undefined" && Store.read().length) ? "checkout.html" : "shop.html";
    });
  }
})();

// ===== Scroll-to-top: daan pash e floating button, ring ta scroll er sathe puron hoy =====
(function () {
  const R = 26, C = 2 * Math.PI * R;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "to-top";
  btn.setAttribute("aria-label", "Back to top");
  btn.innerHTML =
    '<svg class="ring" viewBox="0 0 58 58" aria-hidden="true">' +
      '<circle class="ring-track" cx="29" cy="29" r="' + R + '"/>' +
      '<circle class="ring-fill" cx="29" cy="29" r="' + R + '" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '"/>' +
    '</svg>' +
    '<span class="core"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg></span>';
  document.body.appendChild(btn);
  const fill = btn.querySelector(".ring-fill");

  let ticking = false;
  function update() {
    ticking = false;
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    const y = window.scrollY || doc.scrollTop;
    const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
    fill.style.strokeDashoffset = String(C * (1 - p));
    btn.classList.toggle("show", y > 80);
  }
  const req = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  window.addEventListener("load", req);
  update();

  // Click korle shathe shathe top e — kono smooth scroll nei
  btn.addEventListener("click", () => {
    const html = document.documentElement, prev = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    html.style.scrollBehavior = prev;
  });
})();

// Header e "Sign In" / "Account" label: sign in/out, onno tab, back button (bfcache) shob e nije update hoy
(function () {
  const loggedIn = () => {
    try { const pr = JSON.parse(localStorage.getItem("profile") || "null"); return !!(pr && pr.token); }
    catch (e) { return false; }
  };
  function syncAuthLabel() {
    const on = loggedIn();
    document.querySelectorAll('a[href="signin.html"]').forEach((a) => {
      const t = Array.from(a.querySelectorAll("*")).reverse().find((n) => n.children.length === 0 && /^(Sign In|Account)$/i.test(n.textContent.trim()));
      if (t) t.textContent = on ? "Account" : "Sign In";
    });
  }
  window.syncAuthLabel = syncAuthLabel;
  document.addEventListener("auth:changed", syncAuthLabel);
  window.addEventListener("storage", (e) => { if (e.key === "profile" || e.key === null) syncAuthLabel(); });
  window.addEventListener("pageshow", syncAuthLabel);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncAuthLabel(); });
  syncAuthLabel();
})();
