// Apps Script URL: site.config.json theke ashe (checkout.js er sathe same)
const CONTACT_ENDPOINT = SITE.orderEndpoint;

const form = document.getElementById("contactForm");
const note = document.getElementById("formNote");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  note.hidden = true;
  if (!form.checkValidity()) { form.reportValidity(); return; }

  const d = new FormData(form);
  const data = {
    type: "contact",
    name: String(d.get("name") || "").trim(),
    phone: String(d.get("phone") || "").trim(),
    message: String(d.get("message") || "").trim(),
    website: String(d.get("website") || ""),
    token: String(d.get("cf-turnstile-response") || "")
  };

  if (!data.token) {
    note.textContent = "একটু অপেক্ষা করুন, যাচাই হচ্ছে। কয়েক সেকেন্ড পর আবার Send চাপুন।";
    note.hidden = false;
    return;
  }
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  btn.textContent = "Sending...";

  try {
    // text/plain rakhle browser preflight kore na, Apps Script e eta lagbe
    const r = await fetch(CONTACT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(data)
    });
    const res = await r.json().catch(() => ({}));
    if (!r.ok || !res.ok) throw new Error(`${r.status} ${res.error || ""}`.trim());

    form.reset();
    note.textContent = "ধন্যবাদ! আপনার বার্তা পাঠানো হয়েছে। আমরা শীঘ্রই উত্তর দেব।";
    note.hidden = false;
  } catch (err) {
    console.error("Message send failed:", err);
    note.textContent = "বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন, অথবা সরাসরি ফোন করুন: " + SITE.phone;
    note.hidden = false;
  } finally {
    btn.disabled = false;
    btn.textContent = "Send message";
    if (window.turnstile) window.turnstile.reset();
  }
});