// Review er shared logic (home ar product page). reviews.js ar config.js er pore load korte hobe.
// Duto jinish ek shathe dekhay:
//   1) tomar hate lekha review (reviews.js)
//   2) customer er pathano, tumi Sheet e "Approved" korle (Apps Script theke)
(function () {
  const manual = (typeof REVIEWS !== "undefined" && Array.isArray(REVIEWS)) ? REVIEWS.filter((r) => r && r.name && r.text) : [];
  let remote = [];

  const rate = (r) => Math.min(5, Math.max(1, Math.round(Number(r.rating) || 5)));
  const fmtDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00");
    return isNaN(d) ? "" : d.toLocaleDateString("bn-BD", { month: "long", year: "numeric" });
  };
  const norm = (r, fromServer) => ({
    name: String(r.name), place: String(r.place || ""), rating: rate(r), text: String(r.text), reply: String(r.reply || "").trim(),
    product: Number(r.product) || 0, date: fromServer ? fmtDate(r.date) : String(r.date || "")
  });

  // Notun (approved) age, tarpor hater lekha
  const all = () => remote.map((r) => norm(r, true)).concat(manual.map((r) => norm(r, false)));
  const forProduct = (id) => all().filter((r) => r.product === Number(id));
  const stats = (list) => {
    const n = list.length;
    return { count: n, avg: n ? Math.round((list.reduce((s, r) => s + r.rating, 0) / n) * 10) / 10 : 0 };
  };
  const stars = (n) => "★".repeat(n) + "☆".repeat(5 - n);

  // Server theke approved review ana (60 sec cache). Ashle "reviews:updated" event jay.
  function load() {
    if (typeof SITE === "undefined" || !SITE.orderEndpoint) return;
    try {
      const c = JSON.parse(sessionStorage.getItem("reviewsCache") || "null");
      if (c && Date.now() - c.t < 60000) { remote = c.list || []; return; }
    } catch (e) {}
    fetch(SITE.orderEndpoint + "?action=reviews")
      .then((r) => r.json())
      .then((d) => {
        if (!d || !d.ok || !Array.isArray(d.reviews)) return;
        remote = d.reviews.filter((r) => r && r.name && r.text);
        try { sessionStorage.setItem("reviewsCache", JSON.stringify({ t: Date.now(), list: remote })); } catch (e) {}
        document.dispatchEvent(new CustomEvent("reviews:updated"));
      })
      .catch(() => {});
  }

  // Customer er review pathano. token = Cloudflare Turnstile token. Fail hole Error (err.code) chhure.
  async function submit(data, token, honeypot) {
    if (typeof SITE === "undefined" || !SITE.orderEndpoint) { const e = new Error("no endpoint"); e.code = "server"; throw e; }
    const r = await fetch(SITE.orderEndpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },   // preflight na howar jonno
      body: JSON.stringify({ type: "review", product: data.product, name: data.name, place: data.place, rating: data.rating, text: data.text, website: honeypot || "", token })
    });
    const res = await r.json().catch(() => ({}));
    if (!r.ok || !res.ok) { const e = new Error(res.error || String(r.status)); e.code = res.error || "server"; throw e; }
    return true;
  }

  // Product card er jonno chhoto rating line. Review na thakle khali ("") ferot dey.
  function badge(id) {
    const st = stats(forProduct(id));
    if (!st.count) return "";
    return `<div class="card-rating" aria-label="${st.avg} out of 5, ${st.count} reviews"><span class="stars" aria-hidden="true">${stars(Math.round(st.avg))}</span> <b>${st.avg.toLocaleString("bn-BD")}</b> <span class="cnt">(${st.count.toLocaleString("bn-BD")})</span></div>`;
  }

  window.Reviews = { all, forProduct, stats, stars, badge, load, submit };
  load();
})();
