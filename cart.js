// Shob page e floating cart icon + cart panel (checkout.html e lage na)
// cart-core.js (Store) ke eta r age load korte hobe.
(function () {
  if (typeof Store === "undefined") return;

  const money = (n) => "৳" + n.toLocaleString("en-US");
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Icon + panel er HTML page e boshano
  const holder = document.createElement("div");
  holder.innerHTML = `
    <button class="float-cart" id="floatCart" type="button" aria-label="Open cart" hidden>
      <span class="fc-top">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.2 11h11l2-8H6.5"/></svg>
        <span class="fc-count"><b id="floatCount">0</b> <i id="floatLabel">Items</i></span>
      </span>
      <span class="fc-total" id="floatTotal">৳0</span>
    </button>
    <div class="drawer-overlay" id="overlay" hidden></div>
    <aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="drawerTitle" aria-hidden="true">
      <div class="drawer-head">
        <h2 class="bn" id="drawerTitle">Your Cart</h2>
        <button class="drawer-close" id="drawerClose" type="button" aria-label="Close cart">&times;</button>
      </div>
      <div class="drawer-items" id="drawerItems"></div>
      <div class="drawer-foot">
        <div class="drawer-total"><span class="bn">Subtotal</span><b id="drawerTotal">৳0</b></div>
        <a class="btn g drawer-checkout" href="checkout.html">Checkout</a>
      </div>
    </aside>`;
  while (holder.firstChild) document.body.appendChild(holder.firstChild);

  const floatBtn = document.getElementById("floatCart");
  const floatCount = document.getElementById("floatCount");
  const floatLabel = document.getElementById("floatLabel");
  const floatTotal = document.getElementById("floatTotal");
  const drawer = document.getElementById("drawer");
  const overlay = document.getElementById("overlay");
  const itemsEl = document.getElementById("drawerItems");
  const totalEl = document.getElementById("drawerTotal");

  function itemHTML(l, o) {
    const p = l.p, sels = Store.optionSelects(l), lb = sels ? "" : Store.label(l);
    return `
        <div class="d-item${o.combo ? " dc-row" : ""}">
          <div class="th" style="--tint:${p.tint}" aria-hidden="true">${p.img ? `<img src="${esc(p.img)}" alt="">` : p.emoji}</div>
          <div>
            <p class="nm">${esc(p.name)}</p>
            ${lb ? `<span class="var-label">${esc(lb)}</span>` : ""}
            ${sels}
            <span class="unit">${l.inCombo ? `<s>${money(l.regular)}</s> ` : ""}${money(l.unit)}</span>
          </div>
          <div class="side">
            <span class="line">${money(l.unit * l.qty)}</span>
            ${o.combo ? `<button class="dc-x" type="button" data-act="dec" data-key="${esc(l.key)}" aria-label="${esc(p.name)} বাদ দিন (কম্বো ছাড় বাতিল হবে)" title="বাদ দিলে কম্বো ছাড় বাতিল হবে">বাদ</button>` : `<div class="d-qty">
              <button type="button" data-act="dec" data-key="${esc(l.key)}" aria-label="Decrease quantity">&minus;</button>
              <output>${l.qty}</output>
              <button type="button" data-act="inc" data-key="${esc(l.key)}" aria-label="Increase quantity" ${Store.room(p, l.color, l.size) <= 0 ? "disabled" : ""}>+</button>
            </div>`}
          </div>
        </div>`;
  }

  function render() {
    const pr = Store.priced(), lines = pr.lines;
    const n = lines.reduce((s, l) => s + l.qty, 0);
    const total = pr.subtotal;
    const cmap = {}; pr.combos.forEach((c) => { cmap[c.no + "." + c.set] = c; });
    const shown = {};

    floatBtn.hidden = false;   // Cart sobsomoy dekha jabe (khali thakleo)
    floatCount.textContent = n;
    floatLabel.textContent = n === 1 ? "Item" : "Items";

    itemsEl.innerHTML = lines.length ? lines.map((l) => {
      const c = l.inCombo && l.combo ? cmap[l.combo.no + "." + l.combo.set] : null;
      if (!c) return itemHTML(l, {});
      const gk = c.no + "." + c.set;
      if (shown[gk]) return "";                                   // combo er baki line gulo group er bhitore-i ache
      shown[gk] = true;
      return `
        <div class="d-combo">
          <div class="dc-head">
            <b class="bn">🎁 ${esc(c.title || "কম্বো")}</b><span class="bn">সেট ${c.set}</span>
            <button type="button" class="dc-set" data-act="rmset" data-set="${c.no}.${c.set}" aria-label="পুরো কম্বো সেট বাদ দিন">সেট বাদ</button>
          </div>
          ${lines.filter((x) => x.combo && x.combo.no === c.no && x.combo.set === c.set).map((x) => itemHTML(x, { combo: true })).join("")}
          <div class="dc-foot bn">কম্বো ছাড়: সাশ্রয় <b>${money(c.save)}</b></div>
        </div>`;
    }).join("") : `<p class="drawer-empty">Your cart is empty</p>`;

    const goBtn = drawer.querySelector(".drawer-checkout"); if (goBtn) goBtn.style.display = n === 0 ? "none" : "";
    totalEl.textContent = money(total);
    floatTotal.textContent = money(total);
    floatBtn.setAttribute("aria-label", "Open cart: " + n + (n === 1 ? " item, " : " items, ") + money(total));
  }

  let toastT;
  function toast(msg) {
    const t = document.getElementById("toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2600);
  }

  let lastFocus = null;

  function open() {
    lastFocus = document.activeElement;
    drawer.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    overlay.hidden = false;
    document.body.classList.add("no-scroll");
    // Drawer khulle focus close button e jabe
    requestAnimationFrame(() => document.getElementById("drawerClose").focus());
  }
  function close() {
    const wasOpen = drawer.classList.contains("open");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    overlay.hidden = true;
    document.body.classList.remove("no-scroll");
    // Bondho hole jekhane chhilo shekhane focus ferot
    if (wasOpen && lastFocus && lastFocus.focus && !lastFocus.hidden) lastFocus.focus();
  }

  // Tab chaple focus drawer er bhitore ghurbe
  drawer.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || !drawer.classList.contains("open")) return;
    const f = drawer.querySelectorAll("a[href], button:not([disabled])");
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  floatBtn.addEventListener("click", open);
  overlay.addEventListener("click", close);
  document.getElementById("drawerClose").addEventListener("click", close);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  // combo (ba na-bachha) line er rong/size dropdown
  itemsEl.addEventListener("change", (e) => { if (e.target.closest("[data-opt]")) Store.applyOption(e.target); });

  itemsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
    const act = b.dataset.act, key = b.dataset.key;
    if (act === "rmset") { const [no, set] = b.dataset.set.split("."); Store.removeSet(Number(no), Number(set)); return; }
    if (act === "inc") Store.add(key, 1);   // Store nijei cart refresh + event dey
    else if (Store.remove(key)) toast("কম্বো ছাড় বাতিল হয়েছে, নিয়মিত দাম প্রযোজ্য");
    // render e button gulo notun hoy, tai focus ferot dilam
    const again = [...itemsEl.querySelectorAll("[data-act]")].find((x) => x.dataset.act === act && x.dataset.key === key && !x.disabled);
    if (again) again.focus();
  });

  // Back button diye phire ashle abar ager cart dekhabe
  window.addEventListener("pageshow", render);
  document.addEventListener("stock:updated", render);
  document.addEventListener("combos:updated", render);

  // Store ar onno script theke use korar jonno
  window.cartUI = { refresh: render, open: open };

  render();
})();
