// Order tracking: Apps Script e POST kore status ane
(function () {
  const form = document.getElementById("trackForm"), note = document.getElementById("formNote"), box = document.getElementById("result");
  const STEPS = ["অর্ডার গ্রহণ করা হয়েছে", "ডেলিভারি ম্যানের কাছে দেওয়া হয়েছে", "অর্ডার সম্পন্ন"];
  const LEVEL = { "ডেলিভারি ম্যানের কাছে": 1, "সম্পন্ন": 2 };
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const say = (t) => { note.textContent = t; note.hidden = !t; };
  // বাংলা সংখ্যায় ফোন নম্বর লিখলেও চলবে
  const en = (v) => v.replace(/[০-৯]/g, (d) => "০১২৩৪৫৬৭৮৯".indexOf(d)).trim();

  function show(o) {
    const cancelled = o.status === "বাতিল" || o.status === "Cancelled";
    const level = LEVEL[o.status] || 0;
    box.innerHTML = `<h2>${esc(o.id)}</h2><p class="sub">অর্ডারের তারিখ: ${esc(o.date)}</p>` +
      (cancelled ? `<p class="cancel">এই অর্ডারটি বাতিল করা হয়েছে।</p>`
        : `<ol class="steps">${STEPS.map((s, i) => `<li class="${i <= level ? "on" : ""}">${s}</li>`).join("")}</ol>`) +
      `<h2>আপনার পণ্য</h2><ul>${o.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul><p class="total">মোট: ৳${esc(o.total)}</p>`;
    box.hidden = false;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    say(""); box.hidden = true;
    const token = (form.elements["cf-turnstile-response"] || {}).value || "";
    if (!token) return say("যাচাই হচ্ছে, কয়েক সেকেন্ড পর আবার চেষ্টা করুন।");
    const btn = form.querySelector("button");
    btn.disabled = true;
    say("খোঁজা হচ্ছে...");
    try {
      const r = await fetch(SITE.orderEndpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ type: "track", id: en(form.elements.id.value), phone: en(form.elements.phone.value), website: form.elements.website.value, token })
      });
      const data = await r.json();
      if (data.order) { say(""); show(data.order); }
      else if (data.error === "not_found") say("অর্ডার পাওয়া যায়নি। অর্ডার নম্বর ও ফোন নম্বর মিলিয়ে দেখুন।");
      else say("এখন দেখা যাচ্ছে না। আবার চেষ্টা করুন।");
    } catch (err) {
      say("সংযোগ হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    } finally {
      btn.disabled = false;
      if (window.turnstile) window.turnstile.reset();
    }
  });
})();
