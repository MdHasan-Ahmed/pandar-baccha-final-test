// Chalate (repo root theke): node tools/delete-product.js 14
// products.js theke product muche, tar p/ page o muche dey. Muchar age backup: products.js.bak
const fs = require("fs");
const vm = require("vm");

const id = Number(process.argv[2]);
if (!id) { console.log("Bebohar: node tools/delete-product.js <id>   (jemon: node tools/delete-product.js 14)"); process.exit(1); }

const code = fs.readFileSync("products.js", "utf8");
const load = (c) => vm.runInNewContext(c + "\n;PRODUCTS");
const before = load(code);
const target = before.find((p) => p.id === id);
if (!target) { console.log("id " + id + " e kono product nai."); process.exit(1); }

// product er { ... } block khuje ber kora (string er bhitorer bracket ignore kore)
const m = new RegExp("\\{\\s*id:\\s*" + id + "\\b").exec(code);
if (!m) { console.log("products.js e id " + id + " er block khuje paoa gelo na."); process.exit(1); }
let i = m.index, depth = 0, q = null, end = -1;
for (let k = i; k < code.length; k++) {
  const c = code[k];
  if (q) { if (c === "\\") k++; else if (c === q) q = null; continue; }
  if (c === '"' || c === "'" || c === "`") { q = c; continue; }
  if (c === "{") depth++;
  if (c === "}" && --depth === 0) { end = k + 1; break; }
}
if (end === -1) { console.log("Block er shesh khuje paoa gelo na."); process.exit(1); }

// ager ba pore comma shoho muchi
let a = i, b = end;
const after = code.slice(b).match(/^\s*,/);
if (after) b += after[0].length;
else { const bef = code.slice(0, a).match(/,\s*$/); if (bef) a -= bef[0].length; }
let next = code.slice(0, a) + code.slice(b);

// PRODUCT_IMAGES e id: [...] line thakle seta o
next = next.replace(new RegExp("^[ \\t]*" + id + ":\\s*\\[[^\\]]*\\],?[ \\t]*\\r?\\n", "m"), "");
// PRODUCT_IMAGES er shesh entry hole, ager comma baad dewa
next = next.replace(/,(\s*\};\s*\nPRODUCTS\.forEach)/, "$1");

let after2;
try { after2 = load(next); } catch (e) { console.log("Muchle products.js e syntax bhul hoto, tai kichu muchi ni: " + e.message); process.exit(1); }
if (after2.length !== before.length - 1) { console.log("Kichu ekta gondogol, kichu muchi ni."); process.exit(1); }

fs.writeFileSync("products.js.bak", code);
fs.writeFileSync("products.js", next);
const page = "p/" + id + ".html";
if (fs.existsSync(page)) fs.unlinkSync(page);
console.log("Muche dilam: id " + id + " - " + target.name);

// onno jaygay reference thakle sotorko kora
const refs = after2.filter((p) => Array.isArray(p.related) && p.related.includes(id)).map((p) => p.id);
if (refs.length) console.log("  Sotorko: product " + refs.join(", ") + " er `related` e " + id + " ache, oita muche dao.");
try {
  const rv = fs.readFileSync("reviews.js", "utf8");
  if (new RegExp("product:\\s*" + id + "\\b").test(rv)) console.log("  Sotorko: reviews.js e product: " + id + " ache, oita bodlao ba muche dao.");
} catch (e) {}
console.log("\nEkhon GitHub e push koro:\n  - products.js\n  - p/ folder (" + page + " muche gele)");
