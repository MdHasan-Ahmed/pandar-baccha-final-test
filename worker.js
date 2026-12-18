// Google Sheet er product er jonno share preview (Facebook/WhatsApp)
const API = "https://script.google.com/macros/s/AKfycbzxbRj7xOuRud24S6X_PKpDJVaeoArmrcafaJ5q8WOJ0qBIFWnm94v-ZwAkd3HZgF3R/exec?action=products";

const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const m = url.pathname.match(/^\/p\/(\d+)(\.html)?$/);
    const isProduct = /^\/product(\.html)?$/.test(url.pathname);
    const id = Number(m ? m[1] : isProduct ? url.searchParams.get("id") : 0);
    if (!id) return env.ASSETS.fetch(request);

    try {
      const res = await fetch(API, { cf: { cacheTtl: 60, cacheEverything: true } });
      const p = (await res.json()).products.find((x) => x.id === id);
      const page = await env.ASSETS.fetch(new URL("/product", url));
      if (!p || !page.ok) return env.ASSETS.fetch(request);

      const title = esc(p.name);
      const desc = esc(p.short || String(p.desc || p.name).replace(/\s+/g, " ").slice(0, 150));
      const img = esc(new URL((p.images && p.images[0]) || p.img || "images/share-default.jpg", url.origin + "/").href);
      const link = esc(url.origin + url.pathname + (m ? "" : "?id=" + id));
      const head = `<head>
<base href="/">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${img}">
<meta property="og:url" content="${link}">
<meta name="twitter:card" content="summary_large_image">
<script>window.PRODUCT_ID = ${id};</script>`;

      const html = (await page.text())
        .replace("<head>", () => head)
        .replace(/<title>[^<]*<\/title>/, () => `<title>${title} | pandar Baccha</title>`);
      return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
    } catch (e) {
      return env.ASSETS.fetch(request);
    }
  },
};
