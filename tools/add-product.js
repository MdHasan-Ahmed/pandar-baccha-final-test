// Chalate (repo root theke): node tools/add-product.js
// Age new-product.txt file ta VS Code e fill koro, tarpor eta chalao.
const fs = require("fs");
const vm = require("vm");
const { execSync } = require("child_process");

const FORM = "new-product.txt";
const TEMPLATE = `# Shudhu ":" er pore likho. Na lagle khali rakho.
# cat: toys / clothing / accessories (ekta likho)
# badge: New ba Sale (na lagle khali)
# features: ekta ekta kore "|" diye alada koro, jemon: নরম কাপড় | ধোয়া যায়
# stock: koyta ache (number). Khali = sob somoy ache. 0 = স্টক শেষ
# colors: comma diye, jemon: লাল, নীল, সাদা  (customer bechbe. na lagle khali)
# sizes: comma diye, jemon: S, M, L  ba  ০–৬ মাস, ৬–১২ মাস  (customer bechbe. na lagle khali)
# desc e notun line lagle \\n likho, jemon: prothom line\\ndwitiyo line
# photos: images/products/ e rakha file naam, comma diye. Prothom ta shop card e dekhabe
# best: yes dile home page er বেস্ট সেলার e dekhabe (max 4 ta)
name: 
cat: toys
price: 
old: 
badge: 
age: 
short: 
desc: 
features: 
stock: 
colors: 
sizes: 
photos: 
best: no
`;
const EMOJI = { toys: "🧸", clothing: "👕", accessories: "🎒" };
const TINT = { toys: "#fbe3d3", clothing: "#eef6c8", accessories: "#fbf5d7" };

if (!fs.existsSync(FORM)) {
  fs.writeFileSync(FORM, TEMPLATE);
  console.log("new-product.txt toiri hoyeche. VS Code e khule fill koro, tarpor abar: node tools/add-product.js");
  process.exit(0);
}

// ---- form pora ----
const f = {};
fs.readFileSync(FORM, "utf8").split(/\r?\n/).forEach((line) => {
  const t = line.trim();
  if (!t || t.startsWith("#")) return;
  const i = line.indexOf(":");
  if (i === -1) return;
  f[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
});

const code = fs.readFileSync("products.js", "utf8");
const PRODUCTS = vm.runInNewContext(code + "\n;PRODUCTS");

// ---- check ----
const errors = [], warns = [];
if (!f.name) errors.push("name khali");
if (f.name && PRODUCTS.some((p) => p.name === f.name)) errors.push("ei naam e product already ache: " + f.name);
if (!EMOJI[f.cat]) errors.push("cat shudhu toys / clothing / accessories hote pare");
const price = Number(f.price);
if (!price || price <= 0) errors.push("price ekta number hote hobe (jemon 550)");
const old = f.old ? Number(f.old) : 0;
if (f.old && (!old || old <= price)) errors.push("old price number hote hobe ar price er cheye beshi");
if (f.stock && !/^\d+$/.test(f.stock)) errors.push("stock ekta purno sonkhya hote hobe (jemon 12), ba khali");
if (f.badge && !["New", "Sale"].includes(f.badge)) errors.push("badge shudhu New ba Sale (boro hater N/S)");

const photos = (f.photos || "").split(",").map((s) => s.trim().replace(/^images\/products\//, "")).filter(Boolean);
photos.forEach((p) => {
  const path = "images/products/" + p;
  if (!fs.existsSync(path)) { errors.push("chhobi paoa jay nai: " + path + " (boro-choto hater milao)"); return; }
  const kb = Math.round(fs.statSync(path).size / 1024);
  if (kb > 300) warns.push(p + " " + kb + "KB, boro. squoosh.app e 200KB er niche koro (WhatsApp preview er jonno)");
});
if (!photos.length) warns.push("kono chhobi dao nai, emoji dekhabe");

if (errors.length) {
  console.log("\nBhul ache, product add hoyni:");
  errors.forEach((e) => console.log(" - " + e));
  process.exit(1);
}

// ---- product toiri ----
const J = (s) => JSON.stringify(s);
const id = Math.max(...PRODUCTS.map((p) => p.id)) + 1;
const props = [`id: ${id}`, `name: ${J(f.name)}`, `cat: ${J(f.cat)}`, `price: ${price}`];
if (old) props.push(`old: ${old}`);
props.push(`emoji: ${J(EMOJI[f.cat])}`, `tint: ${J(TINT[f.cat])}`);
if (f.badge) props.push(`badge: ${J(f.badge)}`);
if (photos.length) {
  const list = photos.map((p) => "images/products/" + p);
  props.push(`img: ${J(list[0])}`, `images: ${J(list)}`);
}
if (f.age) props.push(`age: ${J(f.age)}`);
if (f.short) props.push(`short: ${J(f.short)}`);
if (f.desc) props.push(`desc: ${J(f.desc.replace(/\\n/g, "\n"))}`);
const feats = (f.features || "").split("|").map((s) => s.trim()).filter(Boolean);
if (feats.length) props.push(`features: ${J(feats)}`);
const list = (v) => (v || "").split(",").map((x) => x.trim()).filter(Boolean);
if (f.stock) props.push(`stock: ${Number(f.stock)}`);
if (list(f.colors).length) props.push(`colors: ${J(list(f.colors))}`);
if (list(f.sizes).length) props.push(`sizes: ${J(list(f.sizes))}`);
if (/^(yes|y|true|ha|hya)$/i.test(f.best || "")) props.push("best: true");

// products.js e PRODUCTS array er shesh ("];") er age boshano
const end = code.indexOf("\n];");
if (end === -1) { console.log("products.js e array er shesh ( ]; ) khuje paoa gelo na."); process.exit(1); }
let head = code.slice(0, end).replace(/\s+$/, "");
if (!head.endsWith(",")) head += ",";
const next = head + "\n  {\n    " + props.join(",\n    ") + "\n  }" + code.slice(end);

// syntax thik ache ki na age check, thik hole-i save
try { vm.runInNewContext(next + "\n;PRODUCTS"); }
catch (e) { console.log("products.js e syntax bhul hoto, tai kichu save kora hoyni: " + e.message); process.exit(1); }

fs.writeFileSync("products.js", next);
fs.writeFileSync(FORM, TEMPLATE);   // form abar khali, jate duplicate na hoy
console.log("\nProduct add hoyeche: id " + id + " - " + f.name);
warns.forEach((w) => console.log("  Sotorko: " + w));

console.log("\nShare page toiri hocche...");
execSync("node tools/build.js", { stdio: "inherit" });

console.log("\nEkhon GitHub e push koro:\n  - products.js\n  - p/" + id + ".html\n  - notun chhobi (images/products/)");