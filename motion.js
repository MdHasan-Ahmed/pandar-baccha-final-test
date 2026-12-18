// Scroll reveal + stagger + cart bounce. Reduced-motion on thakle kichui kore na.
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Ei element gulo screen e ashle slide-up hoye dekha dey
  const SINGLE = [
    ".sec-head", ".home-cta", ".about-cta", ".about-story", ".faq-head", ".contact-head", ".co-head",
    ".legal-head", ".shop-head", ".help", ".hours", ".pd-more",
    ".legal > .sec", ".faq-list > details", ".pd-details > *", ".co-left > .panel", ".form-card"
  ];
  // Ei container er bachchara ekta ekta kore (stagger) ashe
  const GROUPS = [".cat-grid", ".why-grid", ".steps", ".rev-grid", ".ways", ".promises"];

  const targets = [];
  document.querySelectorAll(SINGLE.join(",")).forEach((el, i) => {
    el.classList.add("reveal");
    el.style.setProperty("--d", (i % 3) * 0.06 + "s");
    targets.push(el);
  });
  document.querySelectorAll(GROUPS.join(",")).forEach((g) => {
    g.classList.add("stagger");
    [...g.children].forEach((c, i) => c.style.setProperty("--i", i));
    targets.push(g);
  });
  if (!targets.length) return;

  const show = (el) => el.classList.add("in");

  if (!("IntersectionObserver" in window)) { targets.forEach(show); return; }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  targets.forEach((t) => io.observe(t));

  // Safety: kono karone observer na challe lekha jeno lukiye na thake
  setTimeout(() => targets.forEach(show), 4000);

  // Cart e add hole icon bounce
  function bump() {
    ["floatCart", "cartBtn"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el || el.hidden) return;
      el.classList.remove("bump");
      void el.offsetWidth;
      el.classList.add("bump");
      el.addEventListener("animationend", () => el.classList.remove("bump"), { once: true });
    });
  }
  let lastCount = -1;
  document.addEventListener("cart:changed", () => {
    let n = 0;
    try { n = (JSON.parse(sessionStorage.getItem("cart") || "[]") || []).length; } catch (e) {}
    if (lastCount >= 0 && n > lastCount) bump();
    lastCount = n;
  });
  try { lastCount = (JSON.parse(sessionStorage.getItem("cart") || "[]") || []).length; } catch (e) { lastCount = 0; }
})();
