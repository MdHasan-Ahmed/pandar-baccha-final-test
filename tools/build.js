// Chalate (repo root theke): node tools/build.js
// Prothome shob page, tarpor product page (p/*.html), tarpor sitemap.xml + robots.txt.
const { execSync } = require("child_process");
execSync("node tools/build-site.js", { stdio: "inherit" });
execSync("node tools/build-products.js", { stdio: "inherit" });
execSync("node tools/build-sitemap.js", { stdio: "inherit" });
