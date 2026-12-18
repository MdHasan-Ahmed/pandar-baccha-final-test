const items = [...document.querySelectorAll("#faqList .q")];
const cats = [...document.querySelectorAll("#faqCats .cat")];
const search = document.getElementById("faqSearch");
const empty = document.getElementById("faqEmpty");
let active = "all";

function apply() {
  const term = search.value.trim().toLowerCase();
  let shown = 0;
  items.forEach((q) => {
    const okCat = active === "all" || q.dataset.cat === active;
    const okText = !term || (q.textContent + " " + (q.dataset.keywords || "")).toLowerCase().includes(term);
    q.hidden = !(okCat && okText);
    if (!q.hidden) shown++;
  });
  empty.hidden = shown !== 0;
}

cats.forEach((b) =>
  b.addEventListener("click", () => {
    active = b.dataset.cat;
    cats.forEach((c) => c.setAttribute("aria-pressed", String(c === b)));
    apply();
  })
);

search.addEventListener("input", apply);

document.getElementById("faqReset").addEventListener("click", () => {
  search.value = "";
  active = "all";
  cats.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.cat === "all")));
  apply();
});

// Open one answer at a time
items.forEach((q) =>
  q.addEventListener("toggle", () => {
    if (q.open) items.forEach((o) => o !== q && (o.open = false));
  })
);

// Support faq.html?cat=delivery
const param = new URLSearchParams(location.search).get("cat");
const match = cats.find((c) => c.dataset.cat === param);
if (match) match.click();
