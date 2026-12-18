// =====================================================================
// Customer review gulo ekhane.
// !! ABHI SHOB REVIEW DUMMY (sample). Asol customer er review pele
// !! ei line gulo bodle nijer asol tothyo dao, tarpor live koro.
// Ekhane kono review na thakle home page e section ta hide thake.
//
// Prottek review:
//   name     customer er nam (zaruri)
//   text     review er lekha (zaruri)
//   rating   1 theke 5 (na dile 5 dhora hobe)
//   place    shohor/elaka, e.g. "মিরপুর, ঢাকা" (optional)
//   product  products.js er id, dile "পণ্য: ..." link dekhabe (optional)
//   date     e.g. "ডিসেম্বর ২০২৬" (optional)
//
// Notun review add korte array er bhitore ei format e line jog koro:
//   { name: "নাম", place: "শহর", rating: 5, text: "comment", product: 1, date: "ডিসেম্বর ২০২৬" },
// =====================================================================
const REVIEWS = [
  { name: "সাবিনা ইয়াসমিন", place: "মিরপুর, ঢাকা", rating: 5, text: "টেডি বেয়ারটা অনেক নরম আর সুন্দর। আমার মেয়ে সারাদিন সঙ্গে নিয়ে ঘোরে। ডেলিভারিও সময়মতো পেয়েছি।", product: 1, date: "ডিসেম্বর ২০২৬" },
  { name: "রাকিব হাসান", place: "চট্টগ্রাম", rating: 5, text: "ছবিতে যেমন দেখেছি পণ্য ঠিক তেমনই এসেছে। প্যাকেজিং ভালো ছিল, ফোনে কনফার্মও করেছে।", product: 3, date: "ডিসেম্বর ২০২৬" },
  { name: "নুসরাত জাহান", place: "সিলেট", rating: 4, text: "খেলনার মান ভালো, বাচ্চার খুব পছন্দ হয়েছে। ঢাকার বাইরে হলেও চার দিনে হাতে পেয়েছি।", product: 5, date: "ডিসেম্বর ২০২৬" }
];
