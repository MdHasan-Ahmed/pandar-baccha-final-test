// Chalate (repo root theke): node tools/build-site.js
// src/*.html + partials/ + site.config.json  ->  root e final .html file ar config.js
const fs = require("fs");

const cfg = JSON.parse(fs.readFileSync("site.config.json", "utf8"));
const bnDigits = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);

const T = {
  name: cfg.name,
  name_url: encodeURIComponent(cfg.name),
  site_url: cfg.siteUrl,
  phone: cfg.phone,
  phone_tel: cfg.phoneTel,
  whatsapp: String(cfg.whatsapp || cfg.phoneTel).replace(/\D/g, ""),
  email: cfg.email,
  hours: cfg.hours,
  fee_dhaka_bn: bnDigits(cfg.deliveryDhaka),
  fee_out_bn: bnDigits(cfg.deliveryOutside),
  turnstile_key: cfg.turnstileKey,
  year: String(new Date().getFullYear()),
};

const fill = (s) => s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in T ? T[k] : m));

const NOINDEX = ["404.html", "product.html", "checkout.html", "signin.html", "wishlist.html", "invoice.html"];   // search e dekhabe na
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>\n`;

const NAV = fs.readFileSync("partials/nav.html", "utf8").trim();
const FOOTER = fs.readFileSync("partials/footer.html", "utf8").trim();
const DEFAULT_ACTION = '<a class="btn g" href="shop.html">Shop now</a>';

fs.readdirSync("src").filter((f) => f.endsWith(".html")).forEach((f) => {
  let html = fs.readFileSync("src/" + f, "utf8");

  // page nijer nav button dite chaile <!--action-->...<!--/action--> likhe
  let action = DEFAULT_ACTION;
  html = html.replace(/<!--action-->([\s\S]*?)<!--\/action-->\s*/, (m, a) => { action = a.trim(); return ""; });

  // ei page er link e active class
  const here = f === "index.html" ? "index.html#home" : f;
  const nav = NAV
    .replace(`<li><a href="${here}">`, `<li><a href="${here}" aria-current="page" class="active">`);

  html = html.replace("{{nav}}", () => nav).replace("{{footer}}", () => FOOTER);
  html = fill(html);

  // ---- SEO: canonical, noindex, JSON-LD ----
  let headAdd = "";
  if (NOINDEX.includes(f)) {
    if (!html.includes('name="robots"')) headAdd += '<meta name="robots" content="noindex">\n';
  } else if (!html.includes('rel="canonical"')) {
    headAdd += `<link rel="canonical" href="${cfg.siteUrl + (f === "index.html" ? "" : f)}">\n`;
  }
  if (f === "index.html") {
    headAdd += ld({ "@context": "https://schema.org", "@type": "Organization", name: cfg.name, url: cfg.siteUrl,
      logo: cfg.siteUrl + encodeURI("images/pandar baccha logo horizontal.png"), email: cfg.email, telephone: cfg.phoneTel, areaServed: "BD" });
    headAdd += ld({ "@context": "https://schema.org", "@type": "WebSite", name: cfg.name, url: cfg.siteUrl, inLanguage: "bn" });
  }
  if (f === "faq.html") {
    const strip = (t) => t.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const qs = [...html.matchAll(/<details class="q"[^>]*>\s*<summary><span[^>]*>([\s\S]*?)<\/span>[\s\S]*?<\/summary>\s*<p class="a[^"]*">([\s\S]*?)<\/p>/g)]
      .map((m) => ({ "@type": "Question", name: strip(m[1]), acceptedAnswer: { "@type": "Answer", text: strip(m[2]) } }));
    if (qs.length) headAdd += ld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: qs });
  }
  if (headAdd) html = html.replace("</head>", () => headAdd + "</head>");

  const left = html.match(/\{\{\w+\}\}/g);
  if (left) { console.log("FAIL  " + f + " (baki placeholder: " + [...new Set(left)].join(", ") + ")"); process.exitCode = 1; return; }
  fs.writeFileSync(f, html);
  console.log("done  " + f);
});

// Browser JS er jonno settings (checkout.js, contact.js, product-page.js use kore)
const browser = {
  name: cfg.name,
  phone: cfg.phone,
  phoneTel: cfg.phoneTel,
  email: cfg.email,
  delivery: { dhaka: cfg.deliveryDhaka, outside: cfg.deliveryOutside },
  payNumbers: cfg.payNumbers,
  orderEndpoint: cfg.orderEndpoint,
  turnstileKey: cfg.turnstileKey,
  googleClientId: cfg.googleClientId || "",
  logo: cfg.logo || "",
  siteUrl: cfg.siteUrl,
  hours: cfg.hours,
  couponBox: cfg.couponBox !== false,
  invoiceTagline: cfg.invoiceTagline || "",
  invoiceSubline: cfg.invoiceSubline || "",
};
fs.writeFileSync("config.js",
  "// AUTO-GENERATED: site.config.json theke. Eta nijer hate edit korio na.\n" +
  "const SITE = " + JSON.stringify(browser, null, 2) + ";\n");
console.log("done  config.js");
