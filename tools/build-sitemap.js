// Chalate (repo root theke): node tools/build-sitemap.js   (node tools/build.js eta nijei chalay)
// sitemap.xml ar robots.txt toiri kore. Notun product add korle auto ashe.
const fs = require("fs");
const vm = require("vm");

const cfg = JSON.parse(fs.readFileSync("site.config.json", "utf8"));
const PRODUCTS = vm.runInNewContext(fs.readFileSync("products.js", "utf8") + "\n;PRODUCTS");
const SKIP = ["404.html", "product.html", "checkout.html", "signin.html", "wishlist.html", "invoice.html"];
const today = new Date().toISOString().slice(0, 10);

const pages = fs.readdirSync("src").filter((f) => f.endsWith(".html") && !SKIP.includes(f))
  .map((f) => (f === "index.html" ? "" : f));
const urls = [...pages, ...PRODUCTS.map((p) => "p/" + p.id + ".html")];

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => "  <url><loc>" + cfg.siteUrl + u + "</loc><lastmod>" + today + "</lastmod></url>").join("\n") + "\n</urlset>\n";
fs.writeFileSync("sitemap.xml", xml);

// GitHub Pages e site /pandarbaccha/ er bhitore thake, tai robots.txt tobei kaj kore jodi custom domain/root e thake.
fs.writeFileSync("robots.txt",
  "User-agent: *\nAllow: /\nDisallow: /checkout.html\nDisallow: /product.html\nDisallow: /invoice.html\n\nSitemap: " + cfg.siteUrl + "sitemap.xml\n");
console.log("done  sitemap.xml (" + urls.length + " url), robots.txt");
