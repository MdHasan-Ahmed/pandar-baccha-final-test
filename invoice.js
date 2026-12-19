// Invoice page: checkout er por browser e rakha order (localStorage "invoice:<id>") theke invoice banay.
// PDF: html2canvas + jsPDF (cdnjs) lazy load hoy; na ashle browser er Print > Save as PDF e fallback.
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "৳" + Number(n || 0).toLocaleString("en-US");
  const PAY = { cod: "ক্যাশ অন ডেলিভারি", bkash: "বিকাশ (bKash)", nagad: "নগদ (Nagad)" };
  const AREA = { dhaka: "ঢাকার ভিতরে", outside: "ঢাকার বাইরে" };

  const id = new URLSearchParams(location.search).get("id") || "";
  let inv = null;
  try { inv = JSON.parse(localStorage.getItem("invoice:" + id) || "null"); } catch (e) {}

  if (!inv) { $("#missing").hidden = false; return; }

  document.title = "Invoice " + inv.id + " – " + SITE.name;

  // ---- shop (top) ----
  const logo = $("#logo");
  if (SITE.logo) { logo.src = SITE.logo; logo.alt = SITE.name; logo.onerror = () => { logo.style.display = "none"; }; }
  else logo.style.display = "none";
  $("#shopName").textContent = SITE.name;
  $("#shopSite").textContent = (SITE.siteUrl || "").replace(/^https?:\/\//, "").replace(/\/$/, "");

  // ---- invoice meta ----
  $("#invId").textContent = inv.id;
  $("#invDate").textContent = inv.date || new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dhaka", dateStyle: "medium" }).format(new Date());

  // ---- customer ----
  $("#cName").textContent = inv.name;
  $("#cPhone").textContent = "ফোন: " + inv.phone;
  $("#cEmail").textContent = inv.email ? "ইমেইল: " + inv.email : "";
  $("#cAddr").textContent = inv.address;
  $("#cArea").textContent = AREA[inv.area] || "";

  // ---- payment ----
  $("#pMethod").textContent = PAY[inv.pay] || inv.pay;
  $("#pTrx").textContent = inv.trxid ? "TrxID: " + inv.trxid : "";
  $("#pNote").textContent = inv.pay === "cod" ? "পণ্য হাতে পেয়ে টাকা পরিশোধ করুন।" : "পেমেন্ট আমরা যাচাই করে নেব।";

  // ---- items (ছোট ছবি সহ, যতগুলোই পণ্য হোক) ----
  // combo line (i.combo = combo no, i.set = set no): ek combo set er product gulo ekshathe group kore dekhai
  const rowHTML = (i) => {
    const pic = i.img ? `<img src="${esc(i.img)}" alt="" crossorigin="anonymous">` : esc(i.emoji || "🎁");
    const was = i.combo && i.regular && i.regular !== i.price ? `<s class="was">${money(i.regular)}</s> ` : "";
    return `<tr${i.combo ? ' class="crow"' : ""}>
      <td class="c-pic"><div class="pic" style="${i.img ? "" : "background:" + esc(i.tint || "#fbf5d7")}">${pic}</div></td>
      <td><span class="pn">${esc(i.name)}</span>${i.variant ? `<span class="pv">${esc(i.variant)}</span>` : ""}</td>
      <td class="r">${was}${money(i.price)}</td>
      <td class="r">${esc(i.qty)}</td>
      <td class="r"><b>${money(i.price * i.qty)}</b></td>
    </tr>`;
  };
  const groups = {}, done = {};
  inv.items.forEach((i) => { if (i.combo) (groups[i.combo + "." + i.set] = groups[i.combo + "." + i.set] || []).push(i); });
  let comboSave = 0;
  $("#rows").innerHTML = inv.items.map((i) => {
    if (!i.combo) return rowHTML(i);
    const gk = i.combo + "." + i.set;
    if (done[gk]) return "";
    done[gk] = true;
    const g = groups[gk];
    const paid = g.reduce((s, x) => s + x.price * x.qty, 0), reg = g.reduce((s, x) => s + (x.regular || x.price) * x.qty, 0);
    const meta = (inv.combos || []).find((c) => c.no === i.combo && c.set === i.set) || {};
    const save = Math.max(0, reg - paid);
    comboSave += save;
    return `<tr class="cgroup"><td colspan="5">
        <b>🎁 ${esc(meta.title || "কম্বো " + i.combo)}</b> <span class="cg-set">সেট ${esc(i.set)}</span>
        <span class="cg-r">কম্বো মূল্য <b>${money(paid)}</b>${save ? ` · সাশ্রয় <b>${money(save)}</b>` : ""}</span>
      </td></tr>` + g.map(rowHTML).join("");
  }).join("");
  document.querySelectorAll("#rows img").forEach((im) => { im.onerror = () => { im.replaceWith(document.createTextNode("🎁")); }; });

  // ---- totals ----
  $("#tSub").textContent = money(inv.subtotal);
  if (comboSave) { $("#tComboRow").hidden = false; $("#tCombo").textContent = money(comboSave); }
  if (inv.discount) { $("#tDiscRow").hidden = false; $("#tDiscLabel").textContent = "কুপন ছাড়" + (inv.coupon ? " (" + inv.coupon + ")" : ""); $("#tDisc").textContent = "-" + money(inv.discount); }
  $("#tFee").textContent = money(inv.fee);
  $("#tFeeLabel").textContent = "ডেলিভারি চার্জ (" + (AREA[inv.area] || "") + ")";
  $("#tTotal").textContent = money(inv.total);

  // ---- bottom: sundor line + contact ----
  $("#tagline").textContent = SITE.invoiceTagline || "";
  $("#subline").textContent = SITE.invoiceSubline || "";
  $("#fPhone").textContent = "📞 " + SITE.phone;
  $("#fEmail").textContent = "✉️ " + SITE.email;
  $("#fHours").textContent = SITE.hours ? "🕙 " + SITE.hours : "";

  $("#sheet").hidden = false;
  $("#bar").hidden = false;

  // ---- PDF / print ----
  const dl = $("#dlBtn");
  $("#printBtn").addEventListener("click", () => window.print());

  function loadScript(src, test) {
    if (test()) return Promise.resolve();
    return new Promise((ok, no) => {
      const el = document.createElement("script");
      el.src = src; el.onload = ok; el.onerror = () => no(new Error("lib " + src));
      document.head.appendChild(el);
    });
  }
  function loadLib() {
    return Promise.all([
      loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js", () => !!window.html2canvas),
      loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", () => !!(window.jspdf && window.jspdf.jsPDF))
    ]);
  }

  // Invoice ta direct ekta A4 page e fit kore PDF banay (phone/desktop shob e same).
  // html2canvas ke windowWidth:794 dewa hoy, tai se 794px (A4) er layout e render kore,
  // screen er width er upor nirbhor kore na => ek pashe kete jawar shomossha nei.
  dl.addEventListener("click", async () => {
    const label = dl.textContent;
    dl.disabled = true; dl.textContent = "তৈরি হচ্ছে…";
    try {
      await loadLib();
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      window.scrollTo(0, 0);
      const el = $("#sheet");
      const canvas = await window.html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        windowWidth: 794,
        scrollX: 0,
        scrollY: 0,
        onclone: (doc) => {
          const sh = doc.getElementById("sheet");
          sh.classList.add("fixed");
          sh.style.cssText += ";width:794px;max-width:none;margin:0;box-shadow:none;overflow:visible";
          const st = doc.getElementById("stage");
          if (st) st.style.cssText += ";padding:0;overflow:visible";
          doc.documentElement.style.cssText += ";width:794px;overflow:visible";
          doc.body.style.cssText += ";width:794px;overflow:visible;background:#fff";
        }
      });

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const PW = 210, PH = 297;
      let w = PW, h = (canvas.height * PW) / canvas.width;
      if (h > PH) { h = PH; w = (canvas.width * PH) / canvas.height; }   // lomba hole page e fit korte chhoto kore
      const x = (PW - w) / 2;                                             // majhkhane
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", x, 0, w, h, undefined, "FAST");
      pdf.save("Invoice-" + inv.id + ".pdf");
    } catch (e) {
      console.warn("PDF download failed, print e jachhi", e);
      window.print();
    } finally {
      dl.disabled = false; dl.textContent = label;
    }
  });
})();
