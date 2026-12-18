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

  function render() {
    const lines = Store.lines();
    const n = lines.reduce((s, l) => s + l.qty, 0);
    let total = 0;

    floatBtn.hidden = n === 0;
    floatCount.textContent = n;
    floatLabel.textContent = n === 1 ? "Item" : "Items";

    itemsEl.innerHTML = lines.length ? lines.map((l) => {
      const p = l.p;
      total += p.price * l.qty;
      const lb = Store.label(l);
      return `
        <div class="d-item">
          <div class="th" style="--tint:${p.tint}" aria-hidden="true">${p.img ? `<img src="${esc(p.img)}" alt="">` : p.emoji}</div>
          <div>
            <p class="nm">${esc(p.name)}</p>
            ${lb ? `<span class="var-label">${esc(lb)}</span>` : ""}
            <span class="unit">${money(p.price)}</span>
          </div>
          <div class="side">
            <span class="line">${money(p.price * l.qty)}</span>
            <div class="d-qty">
              <button type="button" data-act="dec" data-key="${esc(l.key)}" aria-label="Decrease quantity">&minus;</button>
              <output>${l.qty}</output>
              <button type="button" data-act="inc" data-key="${esc(l.key)}" aria-label="Increase quantity" ${Store.room(p) <= 0 ? "disabled" : ""}>+</button>
            </div>
          </div>
        </div>`;
    }).join("") : `<p class="drawer-empty">Your cart is empty</p>`;

    totalEl.textContent = money(total);
    floatTotal.textContent = money(total);
    floatBtn.setAttribute("aria-label", "Open cart: " + n + (n === 1 ? " item, " : " items, ") + money(total));
    if (n === 0) close();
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

  itemsEl.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
    const act = b.dataset.act, key = b.dataset.key;
    if (act === "inc") Store.add(key, 1);   // Store nijei cart refresh + event dey
    else Store.remove(key);
    // render e button gulo notun hoy, tai focus ferot dilam
    const again = [...itemsEl.querySelectorAll("[data-act]")].find((x) => x.dataset.act === act && x.dataset.key === key && !x.disabled);
    if (again) again.focus();
  });

  // Back button diye phire ashle abar ager cart dekhabe
  window.addEventListener("pageshow", render);
  document.addEventListener("stock:updated", render);

  // Store ar onno script theke use korar jonno
  window.cartUI = { refresh: render, open: open };

  render();
})();
