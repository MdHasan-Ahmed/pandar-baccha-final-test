// =====================================================================
// Shob product ekhane. Notun product add korte shudhu ei file edit koro.
// Shop page, product details page, cart, checkout, shob ekhan theke chole.
//
// !! Product 1-12 er age, short, desc, features, specs ABHI SAMPLE (nomuna).
// !! Asol tothyo pele oi line gulo bodle dio, live korar age.
//
// ZARURI (must):
//   id     unique number. Purono product er id kokhono bodlio na.
//   name   product er nam
//   cat    "toys" | "clothing" | "accessories"
//   price  taka (number)
//   emoji  photo na thakle eta dekhabe
//   tint   photo na thakle background color
//
// OPTIONAL (na dile oi section product page e dekhabe na, line ta delete korle-i hobe):
//   old      ager dam (dile discount % dekhabe)
//   badge    "New" | "Sale"
//   stock    koyta ache (number), e.g. 12. Shesh hole (0) auto "স্টক শেষ" dekhabe. false dileo "স্টক শেষ". Na dile sob somoy ache.
//            (Order er por auto kombe: Step 5 er Google Apps Script lagbe. Ekhon nijer hate number bodlao.)
//   colors   ["লাল", "নীল"]  customer ke rong bechte dibe (order e jabe)
//   sizes    ["S", "M", "L"] ba ["০–৬ মাস", "৬–১২ মাস"]  customer ke size bechte dibe (order e jabe)
//   img      shop card e main photo, e.g. "images/products/bear.jpg"
//   images   product page er gallery, e.g. ["images/products/bear-1.jpg", "images/products/bear-2.jpg"]
//   age      boyosh, e.g. "০–৩ বছর"  (product page e "বয়স" hishebe dekhabe)
//   short    ek line er poricoy (nam er niche)
//   desc     bistarito bornona. Notun line (\n) dile alada paragraph hobe
//   features ["...", "..."]  bullet list (✓ chinho shoho)
//   specs    { "উপাদান": "কটন", "সাইজ": "২৫ সেমি" }  table
//   best     true  dile home page er "বেস্ট সেলার" section e slide hobe (max 5 ta)
//   related  [5, 3, 2]  "আরও পছন্দ হতে পারে" e ei id er product gulo dekhabe (max 8)
//
// COMMA: prottek product er pore comma (,) thakbe, shudhu shesh product e thakbe na.
// =====================================================================
const PRODUCTS = [

  // ---------- TOYS ----------
  {
    id: 1, name: "প্লাশ টেডি বেয়ার", cat: "toys", price: 850, old: 1100, emoji: "🧸", tint: "#fbe3d3", badge: "Sale",
    age: "০–৫ বছর",
    stock: 12,
    short: "নরম ও আদুরে টেডি বেয়ার, ০–৫ বছরের জন্য",
    desc: "সোনামণির ঘুম আর খেলার সঙ্গী হবে এই নরম টেডি বেয়ার। হাতে নিলেই আদর করতে ইচ্ছে করবে।\nনরম কাপড় ও হালকা ফিলিং দেওয়া, তাই জড়িয়ে ধরতে আরাম লাগে।",
    features: ["অতিরিক্ত নরম কাপড়", "হালকা ও জড়িয়ে ধরার মতো", "উপহার দেওয়ার জন্য দারুণ"],
    specs: { "উপাদান": "প্লাশ কাপড়, পলিফাইবার ফিলিং", "আকার": "২৫ সেমি", "ধোয়ার নিয়ম": "হালকা হাতে ধুয়ে ছায়ায় শুকান" },
    related: [5, 3, 2],
    best: true
    // photo dite: img: "images/products/bear.jpg",  images: ["images/products/bear-1.jpg", "images/products/bear-2.jpg"],
    // best seller banate: best: true,    stock shesh hole: stock: false,
  },
  {
    id: 2, name: "ওয়ুডেন ব্লক সেট", cat: "toys", price: 720, emoji: "🧩", tint: "#eef6c8", badge: "New",
    age: "২–৬ বছর",
    short: "রঙিন কাঠের ব্লকে খেলতে খেলতে শেখা",
    desc: "রঙিন কাঠের ব্লক সাজিয়ে সোনামণি বানাতে পারবে ঘর, গাড়ি আরও কত কী। খেলার সঙ্গে হাত ও মনের দক্ষতাও বাড়ে।",
    features: ["মসৃণ কাঠের ব্লক", "বিভিন্ন আকার ও রঙ", "কল্পনাশক্তি বাড়ায়"],
    specs: { "উপাদান": "কাঠ", "ব্লকের সংখ্যা": "২৪ টি", "আকার": "প্রতিটি ব্লক প্রায় ৩ সেমি" }
  },
  {
    id: 3, name: "রেইনবো স্ট্যাকিং রিং", cat: "toys", price: 450, emoji: "🌈", tint: "#fbf5d7",
    age: "১–৩ বছর",
    short: "রামধনু রঙের রিং সাজানোর মজার খেলনা",
    desc: "বড় থেকে ছোট রিং একটার ওপর একটা সাজিয়ে সোনামণি শিখবে রঙ ও আকার চেনা। ছোট হাতে ধরতে সুবিধা।",
    features: ["উজ্জ্বল রামধনু রঙ", "ছোট হাতে ধরার উপযোগী", "রঙ ও আকার চেনায়"],
    specs: { "উপাদান": "শক্ত প্লাস্টিক", "রিংয়ের সংখ্যা": "৭ টি", "উচ্চতা": "২০ সেমি" },
    best: true
  },
  {
    id: 4, name: "পুল-ব্যাক খেলনা গাড়ি", cat: "toys", price: 390, emoji: "🚗", tint: "#fde4d2",
    age: "৩–৬ বছর",
    short: "পেছনে টেনে ছেড়ে দিলেই ছুটে চলে",
    desc: "গাড়িটা পেছনে টেনে ছেড়ে দিলেই সামনে ছুটে যায়। ব্যাটারি লাগে না, তাই যখন খুশি খেলা যায়।",
    features: ["ব্যাটারি লাগে না", "শক্ত ও টেকসই", "পকেটে নেওয়ার মতো ছোট"],
    specs: { "উপাদান": "শক্ত প্লাস্টিক", "দৈর্ঘ্য": "১২ সেমি", "ব্যাটারি": "লাগে না" },
    best: true
  },
  {
    id: 5, name: "পান্ডা প্লাশ খেলনা", cat: "toys", price: 950, emoji: "🐼", tint: "#f1ede6", badge: "New",
    age: "০–৫ বছর",
    short: "গোলগাল আদুরে পান্ডা, জড়িয়ে ধরার মতো",
    desc: "সাদা-কালো গোলগাল পান্ডা দেখলেই মন ভালো হয়ে যায়। নরম শরীর, তাই ঘুমের সময়ও সঙ্গে রাখা যায়।",
    features: ["নরম ও আরামদায়ক", "আকর্ষণীয় পান্ডা ডিজাইন", "উপহারের জন্য সেরা"],
    specs: { "উপাদান": "প্লাশ কাপড়, পলিফাইবার ফিলিং", "আকার": "৩০ সেমি", "ধোয়ার নিয়ম": "হালকা হাতে ধুয়ে ছায়ায় শুকান" },
    best: true
  },

  // ---------- CLOTHING (সাইজ চার্ট এখানে specs-এ দিন) ----------
  {
    id: 6, name: "কটন রোম্পার", cat: "clothing", price: 620, emoji: "👶", tint: "#fbf5d7",
    age: "৬ মাস – ২ বছর",
    colors: ["সাদা", "হলুদ"], sizes: ["০–৬ মাস", "৬–১২ মাস", "১–২ বছর"], stock: 20,
    short: "নরম কটনের আরামদায়ক রোম্পার",
    desc: "সারাদিন পরে থাকলেও সোনামণির অস্বস্তি হবে না, এমন নরম কটন কাপড়ে তৈরি।\nসাইজ নিয়ে সন্দেহ থাকলে ফোন করে জেনে নিন, আমরা সাইজ বেছে দেব।",
    features: ["নরম কটন কাপড়", "পরানো ও খোলা সহজ", "সারাদিন পরার মতো আরামদায়ক"],
    specs: {
      "উপাদান": "কটন",
      "সাইজ": "০–৬ মাস, ৬–১২ মাস, ১–২ বছর",
      "বুকের মাপ": "১৭, ১৮, ১৯ ইঞ্চি",
      "দৈর্ঘ্য": "১৮, ২০, ২২ ইঞ্চি",
      "ধোয়ার নিয়ম": "হালকা সাবানে ধুয়ে ছায়ায় শুকান"
    },
    best: true
  },
  {
    id: 7, name: "পান্ডা প্রিন্ট টি-শার্ট", cat: "clothing", price: 480, old: 600, emoji: "👕", tint: "#eef6c8", badge: "Sale",
    age: "১–৫ বছর",
    colors: ["সাদা", "নীল"], sizes: ["১–২ বছর", "২–৩ বছর", "৩–৫ বছর"], stock: 25,
    short: "পান্ডা প্রিন্টের নরম টি-শার্ট",
    desc: "সামনে মজার পান্ডা প্রিন্ট দেওয়া নরম টি-শার্ট। রোজকার পরার জন্য একদম মানানসই।",
    features: ["নরম কাপড়", "মজার পান্ডা প্রিন্ট", "রোজ পরার উপযোগী"],
    specs: {
      "উপাদান": "কটন",
      "সাইজ": "১–২ বছর, ২–৩ বছর, ৩–৫ বছর",
      "বুকের মাপ": "২০, ২২, ২৪ ইঞ্চি",
      "দৈর্ঘ্য": "১৫, ১৭, ১৯ ইঞ্চি",
      "ধোয়ার নিয়ম": "উল্টো করে ধুয়ে ছায়ায় শুকান"
    }
  },
  {
    id: 8, name: "নরম উলের সোয়েটার", cat: "clothing", price: 890, emoji: "🧥", tint: "#fbe3d3",
    age: "১–৬ বছর",
    colors: ["লাল", "নীল"], sizes: ["১–২ বছর", "২–৪ বছর", "৪–৬ বছর"], stock: 15,
    short: "শীতে সোনামণিকে গরম রাখার নরম সোয়েটার",
    desc: "শীতের দিনে সোনামণিকে গরম রাখবে এই নরম সোয়েটার। গায়ে দিলে খোঁচা লাগে না।",
    features: ["নরম ও গরম", "গায়ে খোঁচা লাগে না", "শীতের জন্য আদর্শ"],
    specs: {
      "উপাদান": "নরম উল মিশ্রণ",
      "সাইজ": "১–২ বছর, ২–৪ বছর, ৪–৬ বছর",
      "বুকের মাপ": "২২, ২৪, ২৬ ইঞ্চি",
      "দৈর্ঘ্য": "১৪, ১৬, ১৮ ইঞ্চি",
      "ধোয়ার নিয়ম": "হালকা হাতে ধুয়ে সমান করে শুকান"
    }
  },
  {
    id: 9, name: "ফ্রিল ফ্রক", cat: "clothing", price: 760, emoji: "👗", tint: "#fde4d2", badge: "New",
    age: "১–৬ বছর",
    colors: ["গোলাপি", "সাদা"], sizes: ["১–২ বছর", "২–৪ বছর", "৪–৬ বছর"], stock: 10,
    short: "ফ্রিল দেওয়া সুন্দর ফ্রক, উৎসবের জন্য",
    desc: "ঘুরলেই ফ্রিল দুলে ওঠে, এমন সুন্দর ফ্রক। জন্মদিন বা উৎসবে পরানোর জন্য মানানসই।",
    features: ["সুন্দর ফ্রিল ডিজাইন", "নরম আস্তর", "উৎসবে পরার মতো"],
    specs: {
      "উপাদান": "কটন মিশ্রণ",
      "সাইজ": "১–২ বছর, ২–৪ বছর, ৪–৬ বছর",
      "বুকের মাপ": "২০, ২২, ২৪ ইঞ্চি",
      "দৈর্ঘ্য": "১৮, ২০, ২২ ইঞ্চি",
      "ধোয়ার নিয়ম": "হালকা হাতে ধুয়ে ছায়ায় শুকান"
    }
  },

  // ---------- ACCESSORIES ----------
  {
    id: 10, name: "সানহ্যাট", cat: "accessories", price: 320, emoji: "👒", tint: "#fbf5d7",
    age: "১–৫ বছর",
    short: "রোদ থেকে বাঁচাতে নরম সানহ্যাট",
    desc: "বাইরে বেরোলে সোনামণির মুখ রোদ থেকে বাঁচাবে এই হালকা সানহ্যাট।",
    features: ["হালকা ও আরামদায়ক", "চওড়া কিনারা", "সহজে ভাঁজ করা যায়"],
    specs: { "উপাদান": "কটন", "সাইজ": "মাথার মাপ ১৯–২০ ইঞ্চি" }
  },
  {
    id: 11, name: "মিনি ব্যাকপ্যাক", cat: "accessories", price: 680, emoji: "🎒", tint: "#eef6c8",
    age: "২–৬ বছর",
    short: "ছোট্ট হাতের জন্য ছোট্ট ব্যাকপ্যাক",
    desc: "স্কুল, ঘোরাঘুরি বা নানির বাড়ি যাওয়ার সময় সোনামণির নিজের জিনিস রাখার জন্য ছোট ব্যাকপ্যাক।",
    features: ["হালকা ওজন", "নরম স্ট্র্যাপ", "প্রয়োজনীয় জিনিস রাখার জায়গা"],
    specs: { "উপাদান": "পলিয়েস্টার", "আকার": "১১ × ৯ ইঞ্চি", "চেইন/পকেট": "১টি মূল চেইন, ১টি সামনের পকেট" }
  },
  {
    id: 12, name: "কার্টুন মোজা (৩ জোড়া)", cat: "accessories", price: 280, old: 450, emoji: "🧦", tint: "#fbe3d3", badge: "Sale",
    age: "১–৫ বছর",
    short: "রঙিন কার্টুন ডিজাইনের ৩ জোড়া মোজা",
    desc: "নরম কাপড়ের রঙিন কার্টুন মোজা, ৩ জোড়ার প্যাকেটে। রোজকার ব্যবহারের জন্য।",
    features: ["৩ জোড়া একসাথে", "নরম ও স্থিতিস্থাপক", "মজার কার্টুন ডিজাইন"],
    specs: { "জোড়া": "৩ জোড়া", "উপাদান": "কটন মিশ্রণ", "সাইজ": "১–৩ বছর, ৩–৫ বছর" }
  },

    {
    id: 13, name: "Pinky Cute Teddy Bear – Little Girls' Best Friend", cat: "toys", price: 280, old: 450, emoji: "🧸", tint: "#fbe3d3", badge: "New",
    age: "৩-৮ বছর",
    stock: 8,
    short: "নরম ও আদুরে পিঙ্ক টেডি বেয়ার",
    desc: "আপনার ছোট্ট রাজকন্যার জন্য নিয়ে আসুন এই adorable Pink Teddy Bear! 💕 নরম ও fluffy ফার দিয়ে তৈরি এই কিউট টেডি বেয়ারটি ৩–৮ বছর বয়সী শিশুদের জন্য দারুণ একটি উপহার। খেলাধুলা, ঘুমের সঙ্গী কিংবা আদরের বন্ধু—সবকিছুর জন্যই পারফেক্ট।",
    features: ["সুন্দর পিঙ্ক কালার", "Soft & Cuddly", "শিশুদের জন্য কিউট গিফট"],
    specs: { "পরিমাণ": "১", "উপাদান": "কটন", "সাইজ": "L" }
  },
  {
    id: 14,
    name: "রেইনবো টেডি",
    cat: "toys",
    price: 550,
    old: 700,
    emoji: "🧸",
    tint: "#fbe3d3",
    badge: "Sale",
    img: "images/products/teddybearpink.jpg",
    images: ["images/products/teddybearpink.jpg"],
    age: "০–৫ বছর",
    short: "নরম ও আদুরে টেডি",
    desc: "সোনামণির প্রিয় সঙ্গী হবে এই নরম টেডি।",
    features: ["নরম কাপড়","ধোয়া যায়","নিরাপদ"]
  }
];

// ---- Dummy photos: shudhu jei product e nijer img/images nai, tader jonno. ----
// Product e asol img/images dile ei block take ar bodlabe na.
// id: [prothom photo (shop card e dekhabe), baki photo (product page gallery)]
const PRODUCT_IMAGES = {
  1:  ["images/products/toys1.jpg", "images/products/toys2.jpg"],
  2:  ["images/products/toys8.jpg"],
  3:  ["images/products/toys4.jpg"],
  4:  ["images/products/toys8.jpg"],
  5:  ["images/products/toys2.jpg"],
  6:  ["images/products/clothing1.jpg"],
  7:  ["images/products/clothing2.jpg"],
  8:  ["images/products/clothing1.jpg"],
  9:  ["images/products/clothing.jpg", "images/products/clothing2.jpg"],
  10: ["images/products/accessories.jpg"],
  11: ["images/products/toys4.jpg"],
  12: ["images/products/toys5.jpg"],
  13: ["images/products/teddybearpink.jpg"]
};
PRODUCTS.forEach((p) => {
  const im = PRODUCT_IMAGES[p.id];
  if (im && im.length && !p.img && !(p.images && p.images.length)) { p.images = im; p.img = im[0]; }
});

// ---- Google Sheet theke product (upor er list shudhu backup) ----
if (typeof window !== "undefined" && typeof SITE !== "undefined" && SITE.orderEndpoint) {
  (function () {
    const KEY = "sheetProducts";
    const apply = (json) => {
      const list = JSON.parse(json);
      if (list.length) PRODUCTS.splice(0, PRODUCTS.length, ...list);
    };
    let old = null;
    try { old = localStorage.getItem(KEY); if (old) apply(old); } catch (e) {}

    fetch(SITE.orderEndpoint + "?action=products")
      .then((r) => r.json())
      .then((d) => {
        if (!d.ok || !d.products || !d.products.length) return;
        const fresh = JSON.stringify(d.products);
        if (fresh === old) return;
        localStorage.setItem(KEY, fresh);
        // form pura korar majhe reload korbo na
        if (!/(checkout|signin|contact)\.html$/.test(location.pathname)) location.reload();
      })
      .catch(() => {});
  })();
}
