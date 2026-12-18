// Sign In / Sign Up / Google / Account page. Backend: apps-script/Code.gs (auth_* actions)
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "৳" + Number(n).toLocaleString("en-US");
  const EP = SITE.orderEndpoint;

  const views = { in: $("#vIn"), up: $("#vUp"), g: $("#vG"), acc: $("#vAcc") };
  const msg = $("#msg"), loading = $("#loading"), main = $("#authMain");
  let gtoken = "";

  const TITLES = {
    in: ["Sign In", "ফোন নম্বর, ইমেইল ও পাসওয়ার্ড দিয়ে সাইন ইন করুন।"],
    up: ["Sign Up", "নাম, ফোন নম্বর, ইমেইল, পাসওয়ার্ড ও ঠিকানা দিয়ে অ্যাকাউন্ট খুলুন।"],
    g: ["আর একটু বাকি", "অর্ডারের জন্য ফোন নম্বর ও ঠিকানা দিন।"],
    acc: ["আমার অ্যাকাউন্ট", "আপনার অর্ডারের হিসাব এক জায়গায়।"]
  };
  const ERR = {
    captcha: "যাচাই হয়নি। একটু অপেক্ষা করে আবার চেষ্টা করুন।",
    invalid_phone: "সঠিক বাংলাদেশি ফোন নম্বর দিন (যেমন 01XXXXXXXXX)।",
    invalid_email: "সঠিক ইমেইল দিন।",
    email_exists: "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট আছে। Sign In করুন।",
    exists: "এই ফোন নম্বর দিয়ে আগেই অ্যাকাউন্ট আছে। Sign In করুন।",
    no_account: "এই নম্বরে কোনো অ্যাকাউন্ট নেই। নিচের Sign Up চাপুন।",
    no_email: "এই অ্যাকাউন্টে কোড পাঠানোর ইমেইল নেই। আমাদের ফোন করুন।",
    pw_mismatch: "দুইটা পাসওয়ার্ড মেলেনি। আবার একই পাসওয়ার্ড লিখুন।",
    weak_password: "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    bad_login: "ফোন নম্বর, ইমেইল বা পাসওয়ার্ড মেলেনি। আবার দেখে লিখুন।",
    no_password: "এই অ্যাকাউন্টে এখনো পাসওয়ার্ড নেই। নিচের \"কোড দিয়ে সাইন ইন\" চাপুন, তারপর নতুন পাসওয়ার্ড দিন।",
    login_rate: "অনেকবার ভুল হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন বা কোড দিয়ে সাইন ইন করুন।",
    mismatch: "ফোন নম্বর ও ইমেইল একই অ্যাকাউন্টের সাথে মেলেনি। আবার দেখে লিখুন।",
    rate: "অনেকবার কোড চাওয়া হয়েছে। এক ঘণ্টা পর আবার চেষ্টা করুন।",
    send_failed: "কোড পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    wrong_code: "কোড মেলেনি। আবার দেখে লিখুন।",
    expired: "কোডের মেয়াদ শেষ। নতুন কোড নিন।",
    invalid: "সব তথ্য ঠিকমতো দিন (নাম, ফোন, ঠিকানা)।",
    google: "Google দিয়ে যাচাই হয়নি। আবার চেষ্টা করুন।",
    auth: "সেশন শেষ হয়েছে। আবার Sign In করুন।"
  };
  const fail = (code) => showMsg(ERR[code] || "কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।");
  function showMsg(t) { msg.textContent = t; msg.hidden = !t; if (t) msg.scrollIntoView({ block: "nearest", behavior: "smooth" }); }

  // ---------- storage
  const getProfile = () => { try { return JSON.parse(localStorage.getItem("profile") || "null"); } catch (e) { return null; } };
  const authChanged = () => document.dispatchEvent(new CustomEvent("auth:changed"));
  const setProfile = (p) => { try { localStorage.setItem("profile", JSON.stringify(p)); } catch (e) {} authChanged(); };
  const clearProfile = () => { try { localStorage.removeItem("profile"); } catch (e) {} authChanged(); };

  // ---------- api
  async function api(body) {
    const r = await fetch(EP, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
    return r.json();
  }

  // ---------- views
  function show(name) {
    showMsg("");
    loading.hidden = true;
    Object.keys(views).forEach((k) => { views[k].hidden = k !== name; });
    main.classList.toggle("wide", name === "acc");
    $("#pgTitle").textContent = TITLES[name][0];
    $("#pgSub").textContent = TITLES[name][1];
    if (name === "in") setInMode("pw");
    if (name === "up") mountTs("up", "#tsUp");
    mountGoogle();
  }
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => { resetSteps(); show(b.dataset.go); }));

  // ---------- Turnstile (explicit)
  const tsIds = {};
  function mountTs(key, sel) {
    const t = setInterval(() => {
      if (!window.turnstile) return;
      clearInterval(t);
      if (tsIds[key] == null) tsIds[key] = window.turnstile.render(sel, { sitekey: SITE.turnstileKey });
    }, 200);
    setTimeout(() => clearInterval(t), 15000);
  }
  const tsToken = (key) => (window.turnstile && tsIds[key] != null ? window.turnstile.getResponse(tsIds[key]) : "") || "";
  const tsReset = (key) => { if (window.turnstile && tsIds[key] != null) window.turnstile.reset(tsIds[key]); };

  // ---------- Sign In: password (default) ba code (OTP)
  function setInMode(m) {
    showMsg("");
    $("#fPw").hidden = m !== "pw";
    $("#fIn").hidden = m !== "otp";
    if (m === "pw") mountTs("pw", "#tsPw"); else mountTs("in", "#tsIn");
  }
  document.querySelectorAll("[data-inmode]").forEach((b) => b.addEventListener("click", () => setInMode(b.dataset.inmode)));

  $("#fPw").addEventListener("submit", async (e) => {
    e.preventDefault(); showMsg("");
    const f = e.target.elements, btn = e.submitter || e.target.querySelector("button[type=submit]");
    if (!/^(\+?88)?01[3-9]\d{8}$/.test(f.phone.value.replace(/[\s-]/g, ""))) { f.phone.focus(); return fail("invalid_phone"); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) { f.email.focus(); return fail("invalid_email"); }
    if (!f.password.value) { f.password.focus(); return fail("bad_login"); }
    const token = tsToken("pw");
    if (!token) return showMsg("একটু অপেক্ষা করুন, যাচাই হচ্ছে। কয়েক সেকেন্ড পর আবার চাপুন।");
    const old = btn.textContent; btn.disabled = true; btn.textContent = "যাচাই হচ্ছে…";
    try {
      const r = await api({ type: "auth_login", phone: f.phone.value.trim(), email: f.email.value.trim(), password: f.password.value, token });
      tsReset("pw");
      if (!r.ok) return fail(r.error);
      f.password.value = "";
      login(r);
    } catch (err) { console.error(err); showMsg("সংযোগে সমস্যা হয়েছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।"); }
    finally { btn.disabled = false; btn.textContent = old; }
  });

  // ---------- OTP forms (Sign In ar Sign Up eki logic)
  function setupForm(form, mode, key) {
    const s1 = $(".step1", form), s2 = $(".step2", form), sent = $(".auth-sent", form);
    const go1 = () => { s1.hidden = false; s2.hidden = true; showMsg(""); tsReset(key); };
    const only1 = $(".step1-only", form);
    if (only1) new MutationObserver(() => { only1.hidden = s1.hidden; }).observe(s1, { attributes: true, attributeFilter: ["hidden"] });
    form._reset = go1;
    $("[data-back]", form).addEventListener("click", go1);

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      showMsg("");
      const f = form.elements, btn = e.submitter || form.querySelector("button[type=submit]");
      const phone = f.phone.value.trim();
      if (!/^(\+?88)?01[3-9]\d{8}$/.test(phone.replace(/[\s-]/g, ""))) { f.phone.focus(); return fail("invalid_phone"); }
      const old = btn.textContent; btn.disabled = true;
      try {
        if (!s1.hidden) {                                   // step 1: code pathao
          if (mode === "signup") {
            if (f.name.value.trim().length < 2) { f.name.focus(); return fail("invalid"); }
            if (f.address.value.trim().length < 8) { f.address.focus(); return fail("invalid"); }
            if (f.password.value.length < 6) { f.password.focus(); return fail("weak_password"); }
            if (f.password.value !== f.password2.value) { f.password2.focus(); return fail("pw_mismatch"); }
          }
          // Sign In ar Sign Up duto te-i ফোন + ইমেইল dutoi lagbe
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) { f.email.focus(); return fail("invalid_email"); }
          const token = tsToken(key);
          if (!token) return showMsg("একটু অপেক্ষা করুন, যাচাই হচ্ছে। কয়েক সেকেন্ড পর আবার চাপুন।");
          btn.textContent = "পাঠানো হচ্ছে…";
          const r = await api({ type: "auth_otp", mode, phone, email: f.email.value.trim(), token });
          tsReset(key);
          if (!r.ok) return fail(r.error);
          sent.textContent = (r.channel === "sms" ? "কোড পাঠানো হয়েছে " : "কোড ইমেইলে পাঠানো হয়েছে ") + r.to + "। ইনবক্স/স্প্যাম দেখুন।";
          s1.hidden = true; s2.hidden = false; f.code.value = ""; f.code.focus();
        } else {                                            // step 2: code check
          const code = f.code.value.replace(/\D/g, "");
          if (code.length !== 6) { f.code.focus(); return fail("wrong_code"); }
          if (mode === "signup" && f.password.value !== f.password2.value) { s1.hidden = false; s2.hidden = true; f.password2.focus(); return fail("pw_mismatch"); }
          if (mode === "signin" && f.password.value && f.password.value.length < 6) { f.password.focus(); return fail("weak_password"); }
          btn.textContent = "যাচাই হচ্ছে…";
          const r = await api({ type: "auth_verify", mode, phone, code, password: f.password.value,
            name: f.name ? f.name.value.trim() : "", address: f.address ? f.address.value.trim() : "" });
          if (!r.ok) { if (r.error === "expired") go1(); return fail(r.error); }
          if (f.password) f.password.value = ""; if (f.password2) f.password2.value = "";
          login(r);
        }
      } catch (err) {
        console.error(err); showMsg("সংযোগে সমস্যা হয়েছে। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
      } finally { btn.disabled = false; if (btn.textContent !== old) btn.textContent = old; }
    });
  }
  setupForm($("#fIn"), "signin", "in");
  setupForm($("#fUp"), "signup", "up");
  function resetSteps() { [$("#fIn"), $("#fUp")].forEach((f) => f._reset && f._reset()); }

  // ---------- Google
  let gReady = false;
  function mountGoogle() {
    if (!SITE.googleClientId) return;
    const t = setInterval(() => {
      if (!(window.google && google.accounts && google.accounts.id)) return;
      clearInterval(t);
      if (!gReady) {
        google.accounts.id.initialize({ client_id: SITE.googleClientId, callback: onGoogle });
        gReady = true;
      }
      ["#gIn", "#gUp"].forEach((sel) => {
        const box = $(sel); if (box.dataset.done) return;
        google.accounts.id.renderButton(box, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width: 280 });
        box.dataset.done = "1";
        box.nextElementSibling.hidden = false;      // "অথবা" line
      });
    }, 200);
    setTimeout(() => clearInterval(t), 15000);
  }
  async function onGoogle(resp) {
    showMsg("");
    try {
      const r = await api({ type: "auth_google", credential: resp.credential });
      if (!r.ok) return fail(r.error);
      if (r.needProfile) {
        gtoken = r.gtoken;
        $("#fG").elements.name.value = r.name || "";
        show("g"); return;
      }
      login(r);
    } catch (e) { console.error(e); showMsg("সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।"); }
  }
  $("#fG").addEventListener("submit", async (e) => {
    e.preventDefault(); showMsg("");
    const f = e.target.elements, btn = e.submitter || e.target.querySelector("button[type=submit]");
    if (f.name.value.trim().length < 2) { f.name.focus(); return fail("invalid"); }
    if (!/^(\+?88)?01[3-9]\d{8}$/.test(f.phone.value.replace(/[\s-]/g, ""))) { f.phone.focus(); return fail("invalid_phone"); }
    if (f.address.value.trim().length < 8) { f.address.focus(); return fail("invalid"); }
    btn.disabled = true;
    try {
      const r = await api({ type: "auth_google_finish", gtoken, name: f.name.value.trim(), phone: f.phone.value.trim(), address: f.address.value.trim() });
      if (!r.ok) return fail(r.error);
      login(r);
    } catch (er) { console.error(er); showMsg("সংযোগে সমস্যা হয়েছে। আবার চেষ্টা করুন।"); }
    finally { btn.disabled = false; }
  });

  // ---------- login / account
  function login(r) {
    setProfile({ id: r.profile.id, name: r.profile.name, phone: r.profile.phone, email: r.profile.email, address: r.profile.address, token: r.auth });
    loadAccount();
  }
  function logout() { clearProfile(); resetSteps(); [$("#fPw"), $("#fIn"), $("#fUp")].forEach((f) => f.reset()); show("in"); }
  $("#signOut").addEventListener("click", logout);

  async function loadAccount() {
    const p = getProfile();
    if (!p || !p.token) return show("in");
    show("acc");
    $("#aName").textContent = p.name; $("#aPhone").textContent = p.phone; $("#aAddr").textContent = p.address || "";
    try {
      const r = await api({ type: "auth_me", auth: p.token });
      if (!r.ok) { clearProfile(); show("in"); return fail(r.error); }
      setProfile({ ...p, ...r.profile, token: p.token });
      $("#aName").textContent = r.profile.name; $("#aPhone").textContent = r.profile.phone; $("#aAddr").textContent = r.profile.address;
      $("#sTotal").textContent = r.stats.total; $("#sRec").textContent = r.stats.received;
      $("#sCan").textContent = r.stats.cancelled; $("#sRun").textContent = r.stats.running;
      $("#oEmpty").hidden = r.orders.length > 0;
      $("#oOld").hidden = !r.oldOrdersHidden;
      $("#oList").innerHTML = r.orders.map((o) => `
        <div class="ord">
          <div class="ord-top"><span class="ord-id">${esc(o.id)}</span><span class="chip ${o.state}">${esc(o.status)}</span></div>
          <small>${esc(o.date)}</small>
          <ul>${o.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>
          <span class="ord-total">মোট ${money(o.total)}</span>
        </div>`).join("");
    } catch (e) { console.error(e); showMsg("অর্ডার লোড করা যায়নি। পেজ রিফ্রেশ করুন।"); }
  }

  // ---------- Back button / onno tab / tab e fire asle: dekhano obostha ar storage er obostha milie nei
  function syncView() {
    const p = getProfile();
    const onAcc = !views.acc.hidden;
    if (p && p.token) { if (!onAcc) loadAccount(); }
    else if (onAcc) { resetSteps(); show("in"); }
  }
  window.addEventListener("pageshow", (e) => { if (e.persisted) syncView(); });
  window.addEventListener("storage", (e) => { if (e.key === "profile" || e.key === null) syncView(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && EP) syncView(); });

  // ---------- start
  if (!EP) { loading.textContent = "অ্যাকাউন্ট সিস্টেম এখনো চালু হয়নি।"; return; }
  const p = getProfile();
  if (p && p.token) loadAccount();
  else show(location.hash === "#signup" ? "up" : "in");
})();
