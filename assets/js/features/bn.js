/* English / বাংলা switch. Translates the site's interface text (menus, buttons, headings, cart and checkout labels, reminders) in the browser.
   Product names, brand names and long descriptions stay in English. Elements with data-bn="…" use that text; everything else is matched against the
   dictionary below (exact text, or a pattern for text with numbers). The choice is saved in localStorage "sx_lang". Switching back to English restores the original text. */
(function () {
  var KEY = "sx_lang", D = {
    "Home": "হোম", "Pricing": "মূল্য", "Gift": "গিফট", "Reviews": "রিভিউ", "How It Works": "কীভাবে কাজ করে", "How it works": "কীভাবে কাজ করে", "FAQ": "প্রশ্নোত্তর", "Contact": "যোগাযোগ",
    "About us": "আমাদের সম্পর্কে", "Announcements": "ঘোষণা", "Trending": "ট্রেন্ডিং", "Explore": "এক্সপ্লোর", "Services": "সার্ভিস", "Search": "খুঁজুন", "Chat": "চ্যাট", "Account": "অ্যাকাউন্ট",
    "My account": "আমার অ্যাকাউন্ট", "Support": "সাপোর্ট", "Sign in to My account": "আমার অ্যাকাউন্টে সাইন ইন করুন", "Subscriptions, renewals and logins": "সাবস্ক্রিপশন, রিনিউয়াল ও লগইন",
    "My account · Subscriptions and logins": "আমার অ্যাকাউন্ট · সাবস্ক্রিপশন ও লগইন", "StreamX App": "StreamX অ্যাপ", "Free · no app store": "ফ্রি · অ্যাপ স্টোর লাগবে না",
    "Opens full screen, like a real app": "আসল অ্যাপের মতো ফুল স্ক্রিনে খোলে", "Install": "ইনস্টল করুন", "Browse categories": "ক্যাটাগরি দেখুন", "On this page": "এই পেজে",
    "See all services": "সব সার্ভিস দেখুন", "What to watch": "কী দেখবেন", "Browse all services": "সব সার্ভিস দেখুন", "View plans": "প্লান দেখুন", "All services": "সব সার্ভিস", "Plans": "প্লান",
    "Add to Cart": "কার্টে যোগ করুন", "Buy Now": "এখনই কিনুন", "Your Cart": "আপনার কার্ট", "Your cart is empty.": "আপনার কার্ট খালি।", "Add a plan to get started.": "শুরু করতে একটি প্লান যোগ করুন।",
    "Total": "মোট", "Coupon code": "কুপন কোড", "Have a coupon?": "কুপন আছে?", "Apply": "প্রয়োগ করুন", "Pay online": "অনলাইনে পেমেন্ট", "Pay manually": "ম্যানুয়ালি পেমেন্ট",
    "Pay securely": "নিরাপদে পেমেন্ট করুন", "Secure checkout": "নিরাপদ চেকআউট", "Mobile number": "মোবাইল নম্বর", "Email": "ইমেইল", "Your name": "আপনার নাম", "Your name (optional)": "আপনার নাম (ঐচ্ছিক)",
    "Transaction ID": "ট্রানজ্যাকশন আইডি", "Mobile banking": "মোবাইল ব্যাংকিং", "Bank transfer": "ব্যাংক ট্রান্সফার", "Cards & wallets, secured by EPS": "কার্ড ও ওয়ালেট, EPS দ্বারা সুরক্ষিত",
    "Close": "বন্ধ করুন", "Go back": "পিছনে যান", "Choose a plan": "প্লান বেছে নিন", "Starting from": "শুরু", "From": "শুরু", "per month": "প্রতি মাস", "/ month": "/ মাস", "Popular": "জনপ্রিয়",
    "Best value": "সেরা মূল্য", "Most affordable": "সবচেয়ে সাশ্রয়ী", "Recommended": "প্রস্তাবিত", "Instant delivery": "তাৎক্ষণিক ডেলিভারি", "Fast delivery": "দ্রুত ডেলিভারি", "Fast activation": "দ্রুত অ্যাক্টিভেশন",
    "Live WhatsApp support": "লাইভ হোয়াটসঅ্যাপ সাপোর্ট", "WhatsApp support": "হোয়াটসঅ্যাপ সাপোর্ট", "Chat on WhatsApp": "হোয়াটসঅ্যাপে চ্যাট করুন", "Talk to a human": "মানুষের সাথে কথা বলুন",
    "Real human support": "সত্যিকারের মানুষের সাপোর্ট", "Replacement warranty": "রিপ্লেসমেন্ট ওয়ারেন্টি", "Secure checkout · Delivery right after payment": "নিরাপদ চেকআউট · পেমেন্টের পরপরই ডেলিভারি",
    "Why StreamX?": "কেন StreamX?", "Why people trust us": "মানুষ কেন আমাদের ভরসা করে", "Customer reviews": "গ্রাহকদের রিভিউ", "Happy customers": "সন্তুষ্ট গ্রাহক", "Countries served": "যেসব দেশে সেবা দিই",
    "Questions, answered": "প্রশ্নের উত্তর", "Still have a question?": "আরও প্রশ্ন আছে?", "Ask on WhatsApp ↗": "হোয়াটসঅ্যাপে জিজ্ঞাসা করুন ↗", "Premium services we provide": "আমাদের প্রিমিয়াম সার্ভিস",
    "Services we provide": "আমাদের সার্ভিস", "Our products": "আমাদের পণ্য", "Pay your way": "যেভাবে খুশি পেমেন্ট করুন", "Payment methods we accept": "যেসব পেমেন্ট মাধ্যম নেওয়া হয়", "Also accepted": "আরও গ্রহণযোগ্য",
    "Flash sale": "ফ্ল্যাশ সেল", "Limited-time deal": "সীমিত সময়ের অফার", "Grab this deal": "অফারটি নিন", "Combo packs": "কম্বো প্যাক", "Premium bundles": "প্রিমিয়াম বান্ডেল",
    "Gift a subscription": "সাবস্ক্রিপশন গিফট করুন", "Send a gift →": "গিফট পাঠান →", "Rewards": "রিওয়ার্ড", "Refer a friend": "বন্ধুকে রেফার করুন", "Earn": "আয় করুন", "See my rewards →": "আমার রিওয়ার্ড দেখুন →",
    "Streaming": "স্ট্রিমিং", "Music & Audio": "মিউজিক ও অডিও", "AI Tools": "এআই টুলস", "Productivity": "প্রোডাক্টিভিটি", "Learning": "শিক্ষা", "Gift Cards": "গিফট কার্ড", "Social Media": "সোশ্যাল মিডিয়া",
    "Virtual Cards": "ভার্চুয়াল কার্ড", "Movies": "মুভি", "Series": "সিরিজ", "Music": "মিউজিক", "Movies & series": "মুভি ও সিরিজ", "Terms": "শর্তাবলি", "Privacy": "গোপনীয়তা", "Refund policy": "রিফান্ড নীতি",
    "Refund Policy": "রিফান্ড নীতি", "Terms & Conditions": "শর্তাবলি", "Independent reseller. Not affiliated with any brand shown.": "স্বাধীন রিসেলার। প্রদর্শিত কোনো ব্র্যান্ডের সাথে সম্পর্কিত নয়।",
    "Delivered": "ডেলিভারি হয়েছে", "Delivery time": "ডেলিভারির সময়", "Notes": "নোট", "Help me choose": "বাছাই করতে সাহায্য করুন", "Send": "পাঠান", "Feedback": "ফিডব্যাক", "StreamX assistant": "StreamX অ্যাসিস্ট্যান্ট",
    "Made for Bangladesh": "বাংলাদেশের জন্য তৈরি", "Subscriptions in BDT": "টাকায় সাবস্ক্রিপশন", "Local payment, fixed prices": "লোকাল পেমেন্ট, নির্দিষ্ট দাম", "Digital delivery": "ডিজিটাল ডেলিভারি",
    "Add to cart": "কার্টে যোগ করুন", "Order on WhatsApp": "হোয়াটসঅ্যাপে অর্ডার করুন", "Order": "অর্ডার", "Share Profile": "শেয়ার প্রোফাইল", "Private Profile": "প্রাইভেট প্রোফাইল", "Active until": "মেয়াদ শেষ",
    "My subscriptions": "আমার সাবস্ক্রিপশন", "Your subscriptions": "আপনার সাবস্ক্রিপশন", "My login details": "আমার লগইন তথ্য", "Renew now": "এখনই রিনিউ করুন", "Renewal due": "রিনিউয়াল বাকি",
    "Ends today": "আজ শেষ হবে", "Ends tomorrow": "আগামীকাল শেষ হবে", "Renew now so you don't lose access": "অ্যাক্সেস হারানোর আগে এখনই রিনিউ করুন", "Renew now so you don\u2019t lose access": "অ্যাক্সেস হারানোর আগে এখনই রিনিউ করুন",
    "ends today": "আজ শেষ হবে", "ends tomorrow": "আগামীকাল শেষ হবে", "Language": "ভাষা", "Sign out": "সাইন আউট", "Cart": "কার্ট", "Menu": "মেনু",
    "© 2026 StreamX. All rights reserved.": "© 2026 StreamX। সর্বস্বত্ব সংরক্ষিত।",
    "Choose your plan": "আপনার প্লান বেছে নিন", "Buy now": "এখনই কিনুন", "Buy": "কিনুন", "Local payments": "লোকাল পেমেন্ট", "Warranty": "ওয়ারেন্টি", "Live support": "লাইভ সাপোর্ট",
    "Minutes after payment": "পেমেন্টের কয়েক মিনিট পর", "Replacement included": "রিপ্লেসমেন্ট অন্তর্ভুক্ত", "Real people, in real time": "সত্যিকারের মানুষ, রিয়েল টাইমে", "Pay": "পেমেন্ট", "Pay in BDT": "টাকায় পেমেন্ট",
    "Pay the way you like": "পছন্দমতো পেমেন্ট করুন", "Fixed prices in BDT": "টাকায় নির্দিষ্ট দাম", "No hidden charges": "কোনো লুকানো চার্জ নেই", "Compare plans": "প্লান তুলনা করুন", "Peace of mind": "নিশ্চিন্ততা",
    "Keep exploring": "আরও দেখুন", "Prefer WhatsApp?": "হোয়াটসঅ্যাপে চান?", "Ask on WhatsApp": "হোয়াটসঅ্যাপে জিজ্ঞাসা করুন", "Pick the plan that fits you": "আপনার উপযোগী প্লান বেছে নিন",
    "Pick your plan, pay online in seconds or order on WhatsApp.": "প্লান বেছে নিন, কয়েক সেকেন্ডে অনলাইনে পেমেন্ট করুন বা হোয়াটসঅ্যাপে অর্ডার করুন।",
    "Pick a duration, then add to cart or pay. Longer plans cost less.": "মেয়াদ বেছে নিন, তারপর কার্টে যোগ করুন বা পেমেন্ট করুন। দীর্ঘ প্লানে দাম কম।",
    "Great for": "যাদের জন্য সেরা", "About": "সম্পর্কে", "All features": "সব ফিচার", "Feature": "ফিচার", "Instant if in stock": "স্টকে থাকলে তাৎক্ষণিক", "Login details delivered after payment": "পেমেন্টের পর লগইন তথ্য পাবেন",
    "Most flexible": "সবচেয়ে ফ্লেক্সিবল", "Best for TV": "টিভির জন্য সেরা", "Phone, tablet and web": "ফোন, ট্যাবলেট ও ওয়েব", "Multiple devices": "একাধিক ডিভাইস", "Covered for the stated period": "নির্ধারিত সময় পর্যন্ত সুরক্ষিত",
    "Confirmed": "নিশ্চিত", "Copy text": "টেক্সট কপি করুন", "Where you can watch": "যেখানে দেখতে পারবেন", "Combo": "কম্বো", "Help": "সাহায্য", "Plans from": "প্লান শুরু",
    "@Ask about prices, plans, payment...": "দাম, প্লান, পেমেন্ট সম্পর্কে জিজ্ঞাসা করুন...", "@Search Netflix, Spotify, ChatGPT…": "Netflix, Spotify, ChatGPT খুঁজুন…", "@Search services": "সার্ভিস খুঁজুন",
    "@Cart": "কার্ট", "@Menu": "মেনু", "@Close": "বন্ধ করুন", "@Type your question": "আপনার প্রশ্ন লিখুন", "@e.g. EID10": "যেমন EID10"
  }, P = [
    [/^Browse all (\d+) services$/, "সব $1টি সার্ভিস দেখুন"], [/^See all (\d+) questions$/, "সব $1টি প্রশ্ন দেখুন"], [/^(\d+) days left$/, "$1 দিন বাকি"], [/^(\d+) day left$/, "$1 দিন বাকি"],
    [/^Ends in (\d+) days$/, "$1 দিনে শেষ হবে"], [/^ends in (\d+) days$/, "$1 দিনে শেষ হবে"], [/^(\d+) ending soon$/, "$1টির মেয়াদ শেষ হচ্ছে"], [/^(\d+) renewals due$/, "$1টি রিনিউয়াল বাকি"],
    [/^and (\d+) more subscriptions? (?:is|are) due this week$/, "আরও $1টি সাবস্ক্রিপশনের মেয়াদ এই সপ্তাহে শেষ হচ্ছে"], [/^View (\d+) packs →$/, "$1টি প্যাক দেখুন →"], [/^Save (\d+)%$/, "$1% সাশ্রয়"],
    [/^Save up to (৳[\d,]+) \/ month$/, "মাসে $1 পর্যন্ত সাশ্রয়"], [/^\+(\d+) more$/, "+$1টি আরও"], [/^From (৳[\d,]+)$/, "$1 থেকে শুরু"], [/^See (.+) plans$/, "$1 প্লান দেখুন"], [/^View (.+) plans$/, "$1 প্লান দেখুন"],
    [/^Plans from (৳[\d,]+)$/, "$1 থেকে প্লান"], [/^Starting from (৳[\d,]+)$/, "$1 থেকে শুরু"]
  ], M = new Map(), SK = /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|CODE|PRE)$/, on = false, obs = null, tid = 0;

  var E = {}, H = {}, X = null, pend = [], INL = /^(SPAN|B|STRONG|EM|I|A|SMALL|BR|MARK|U|S|KBD)$/,
    SL = { "Speed": "স্পিড", "Start Time": "শুরুর সময়", "Start": "শুরু", "Drop Ratio": "ড্রপ রেশিও", "Refill": "রিফিল", "Guarantee": "গ্যারান্টি", "Warranty": "ওয়ারেন্টি", "Quality": "কোয়ালিটি", "Spread": "স্প্রেড", "Details": "বিবরণ", "Service Time": "সার্ভিস টাইম" },
    SW = [[/\bInstant\b/g, "তাৎক্ষণিক"], [/\bMinutes?\b/g, "মিনিট"], [/\bHours?\b/g, "ঘণ্টা"], [/\bDaily\b/g, "প্রতিদিন"], [/\bDays?\b/g, "দিন"], [/\bLifetime\b/gi, "আজীবন"], [/\bNon[- ]?Drop\b/gi, "নন-ড্রপ"], [/\bNo Refill\b/gi, "রিফিল নেই"], [/\bLow Drop\b/gi, "লো ড্রপ"], [/\bReal\b/g, "আসল"]];
  function nk(t) { return t.replace(/\s+/g, " ").replace(/[\u2018\u2019]/g, "'").trim(); }
  function smm(k) {
    var m = /^([A-Za-z ]+): (.+)$/.exec(k); if (!m || !SL[m[1]]) return null;
    var v = m[2]; SW.forEach(function (w) { v = v.replace(w[0], w[1]); }); return SL[m[1]] + ": " + v;
  }
  function look(t) {
    var k = t.replace(/\s+/g, " ").trim(); if (!k) return null;
    if (D[k]) return D[k];
    var k2 = k.replace(/\u2019/g, "'"); if (D[k2]) return D[k2];
    var k3 = k.replace(/'/g, "\u2019"); if (D[k3]) return D[k3];
    for (var i = 0; i < P.length; i++) if (P[i][0].test(k)) return k.replace(P[i][0], P[i][1]);
    return smm(k);
  }
  /* The big dictionary (full sentences, headings, patterns) loads only when বাংলা is chosen. */
  function loadDict(cb) {
    if (X) return cb && cb();
    if (window.__bnX) { merge(); return cb && cb(); }
    if (loadDict.q) { if (cb) loadDict.q.push(cb); return; }
    loadDict.q = cb ? [cb] : [];
    var sc = document.createElement("script"); sc.src = "/assets/js/features/bn-dict.js?v=20270101d2";
    sc.onload = function () { merge(); var q = loadDict.q; loadDict.q = null; q.forEach(function (f) { f(); }); };
    sc.onerror = function () { var q = loadDict.q; loadDict.q = null; X = 1; if (q) q.forEach(function (f) { f(); }); };
    document.head.appendChild(sc);
  }
  function merge() {
    var x = window.__bnX; if (!x || X) return; X = x;
    for (var k in x.D) if (!D[k]) D[k] = x.D[k];
    x.P.forEach(function (p) { P.push([new RegExp(p[0], p[1]), p[2]]); });
    E = x.E || {}; H = x.H || {};
  }
  function origText(el) {   /* the element's text as it was before any single-string translation */
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n, o = "";
    while ((n = w.nextNode())) { var r = M.get(n); o += r && n.nodeValue === r.b ? r.o : n.nodeValue; }
    return o;
  }
  function stash(el) { el.__bnc = [].slice.call(el.childNodes); el.__bne = 1; }
  function stamp(el) { el.__bnn = [].slice.call(el.childNodes); }   /* what we put in, so a later re-render by the site is never overwritten */
  function same(a, b) { if (!a || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
  function words(s, c) { return (s.match(/\S+\s*/g) || []).map(function (w) { return '<span class="w" style="--i:' + (c.i++) + '">' + w.replace(/&/g, "&amp;").replace(/</g, "&lt;") + "</span>"; }).join(""); }
  function applyH(el, h) {
    var acc = el.querySelector(".grad,.gr,.nb-g,.fl-acc,.rw-gold") || el.querySelector("span:not(.w)"), useW = !!el.querySelector(".w"), c = { i: 0 };
    var plain = function (x) { return useW ? words(x, c) : x.replace(/&/g, "&amp;").replace(/</g, "&lt;"); };
    var html = plain(h[0]) + (h[1] ? '<span class="' + (acc ? acc.className : "grad") + '"' + (acc && acc.getAttribute("style") ? ' style="' + acc.getAttribute("style").replace(/"/g, "&quot;") + '"' : "") + ">" + plain(h[1]) + "</span>" : "") + plain(h[2]);
    stash(el); var tpl = document.createElement("template"); tpl.innerHTML = html; el.textContent = ""; el.appendChild(tpl.content); stamp(el);
  }
  function applyE(el, t) {
    var an = [].slice.call(el.children); stash(el);
    var fr = document.createDocumentFragment();
    t.split(/(\{\d+\})/).forEach(function (part) {
      var m = /^\{(\d+)\}$/.exec(part);
      if (m) { if (an[+m[1]]) fr.appendChild(an[+m[1]]); }
      else if (part) { var tp = document.createElement("template"); tp.innerHTML = part; fr.appendChild(tp.content); }
    });
    el.textContent = ""; el.appendChild(fr); stamp(el);
  }
  function elems(root) {
    if (root.nodeType !== 1) return;
    var list = [].slice.call(root.querySelectorAll("*")); list.unshift(root);
    for (var i = 0; i < list.length; i++) {
      var el = list[i], n = el.children.length;
      if (!n || el.__bne || SK.test(el.nodeName) || (el.closest && el.closest("[data-bn],[data-nobn]"))) continue;
      var ok = true; for (var j = 0; j < n; j++) if (!INL.test(el.children[j].nodeName)) { ok = false; break; }
      if (!ok) continue;
      var t = nk(origText(el)); if (t.length < 3 || t.length > 700) continue;
      if (H[t]) applyH(el, H[t]); else if (E[t]) applyE(el, E[t]);
    }
  }
  function textNode(n) {
    var p = n.parentNode, v = n.nodeValue, r = M.get(n);
    if (!p || SK.test(p.nodeName) || (p.closest && p.closest("[data-bn],[data-nobn],.rw,blockquote"))) return;
    if (r && v === r.b) return;
    if (!X && p.closest && p.closest("h1,h2,h3")) return;   /* heading words: wait for the dictionary so the whole heading is translated as one */
    var b = look(v); if (!b) return;
    var m = /^(\s*)[\s\S]*?(\s*)$/.exec(v), nv = (m ? m[1] : "") + b + (m ? m[2] : "");
    M.set(n, { o: v, b: nv }); n.nodeValue = nv;
  }
  function attrs(el) {
    ["placeholder", "aria-label", "title"].forEach(function (a) {
      var v = el.getAttribute && el.getAttribute(a); if (!v) return;
      var s = el.__bn || (el.__bn = {}), r = s[a];
      if (r && v === r.b) return;
      var b = look("@" + v) || look(v); if (!b) return;
      s[a] = { o: v, b: b }; el.setAttribute(a, b);
    });
  }
  function dataBn(el) {
    if (el.__bnd) return;
    el.__bno = el.innerHTML;   /* exact markup now (the hero title has been split into word spans by then) */
    el.__bnd = 1; el.innerHTML = el.getAttribute("data-bn");
    if (el.classList.contains("hx-title")) {   /* the hero title styles its words as .w spans (gradient text), so keep that structure */
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), ns = [], n, i = 0; while ((n = w.nextNode())) if (n.nodeValue.trim()) ns.push(n);
      ns.forEach(function (t) { var sp = document.createElement("span"); sp.className = "w"; sp.style.setProperty("--i", i++); t.parentNode.replaceChild(sp, t); sp.appendChild(t); });
    }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1 || SK.test(root.nodeName)) return;
    if (root.hasAttribute && root.hasAttribute("data-bn")) dataBn(root);
    if (X) elems(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.nodeType === 1 && SK.test(n.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } }), n;
    attrs(root);
    while ((n = w.nextNode())) { if (n.nodeType === 3) textNode(n); else { if (n.hasAttribute("data-bn")) dataBn(n); attrs(n); } }
  }
  function restore() {
    document.querySelectorAll("*").forEach(function (e) { if (e.__bne && e.__bnc) { if (same(e.__bnn, [].slice.call(e.childNodes))) { e.textContent = ""; e.__bnc.forEach(function (c) { e.appendChild(c); }); } e.__bne = 0; e.__bnc = null; e.__bnn = null; } });
    M.forEach(function (r, n) { if (n.nodeValue === r.b) n.nodeValue = r.o; }); M.clear();
    document.querySelectorAll("[data-bn]").forEach(function (e) { if (e.__bnd) { e.innerHTML = e.__bno; e.__bnd = 0; } });
    document.querySelectorAll("*").forEach(function (e) { var s = e.__bn; if (!s) return; Object.keys(s).forEach(function (a) { if (e.getAttribute(a) === s[a].b) e.setAttribute(a, s[a].o); }); e.__bn = null; });
  }
  function css() {
    if (document.getElementById("bnCss")) return;
    var s = document.createElement("style"); s.id = "bnCss";
    s.textContent = "html[lang=bn] body,html[lang=bn] button,html[lang=bn] input{font-family:Manrope,'Hind Siliguri','Noto Sans Bengali','Kohinoor Bangla','Siyam Rupali',system-ui,sans-serif}" +
      "html[lang=bn] *{letter-spacing:normal!important;text-transform:none!important}" +
      ".sx-lg{display:inline-flex;gap:3px;padding:3px;border-radius:99px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}" +
      ".sx-lg button{border:0;border-radius:99px;padding:6px 14px;background:transparent;color:#b4bcd6;font:800 12.5px/1 Manrope,system-ui,sans-serif;cursor:pointer;transition:background .25s,color .25s}" +
      ".sx-lg button[aria-pressed=true]{background:linear-gradient(135deg,#ed3124,#ff5a4a);color:#fff;box-shadow:0 6px 14px -6px rgba(237,49,36,.9)}" +
      "html[lang=bn] .sx-mp h6{font-size:12.5px}.sx-lgw{display:flex;justify-content:center;padding:10px 0 4px}.sx-lgf{display:flex;justify-content:center;padding:30px 16px calc(44px + env(safe-area-inset-bottom,0px))}.fbar .sx-lg,.sf-bar .sx-lg{margin-left:auto}";
    document.head.appendChild(s);
  }
  function switcher() { return '<span class="sx-lg" role="group" aria-label="Language"><button type="button" data-lang="en" aria-pressed="' + !on + '">English</button><button type="button" data-lang="bn" aria-pressed="' + on + '" lang="bn">বাংলা</button></span>'; }
  function mount() {   /* footer bar and the phone menu sheet */
    var bar = document.querySelector(".fbar,.sf-bar");
    if (bar && !bar.querySelector(".sx-lg")) bar.insertAdjacentHTML("beforeend", switcher());
    var top = !bar && document.querySelector(".ac-top");   /* simple pages (FAQ, About, Pay…) have only a top strip */
    /* simple pages: the switch sits in a slim strip at the bottom of the page, so the top right stays free for "Visit StreamX" */
    if (top && !document.querySelector(".sx-lgf")) { var f = document.createElement("div"); f.className = "sx-lgf"; f.innerHTML = switcher(); document.body.appendChild(f); }
    var mp = document.querySelector(".sx-mp .sx-ml");
    if (mp && !document.querySelector(".sx-mp .sx-lgw")) mp.insertAdjacentHTML("afterend", '<div class="sx-lgw">' + switcher() + "</div>");
  }
  function set(v, quiet) {
    on = v === "bn"; try { localStorage.setItem(KEY, on ? "bn" : "en"); } catch (e) {}
    document.documentElement.lang = on ? "bn" : "en"; css();
    if (obs) { obs.disconnect(); obs = null; }
    if (on) {
      walk(document.body); mount();
      var flush = function () {
        if (obs) obs.disconnect();
        var q = pend; pend = [];
        q.forEach(function (n) { if (n.nodeType === 3) textNode(n); else if (n.isConnected) walk(n); });
        walk(document.querySelector(".sx-mp")); mount();
        if (obs) obs.observe(document.body, cfg);
      };
      obs = new MutationObserver(function (ms) { ms.forEach(function (m) { if (m.type === "characterData") pend.push(m.target); else m.addedNodes.forEach(function (n) { pend.push(n); }); }); clearTimeout(tid); tid = setTimeout(flush, 60); });
      obs.observe(document.body, cfg);
      loadDict(function () { if (!on) return; if (obs) obs.disconnect(); walk(document.body); mount(); if (obs) obs.observe(document.body, cfg); });
    } else { restore(); mount(); }
    document.querySelectorAll(".sx-lg button").forEach(function (b) { b.setAttribute("aria-pressed", String((b.getAttribute("data-lang") === "bn") === on)); });
  }
  var cfg = { childList: true, subtree: true, characterData: true };
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-lang]"); if (b) { e.stopPropagation(); set(b.getAttribute("data-lang")); } }, true);
  window.sxLang = { mount: mount, refresh: function () { if (on) { walk(document.querySelector(".sx-mp")); } }, set: set, get: function () { return on ? "bn" : "en"; } };
  var saved = ""; try { saved = localStorage.getItem(KEY) || ""; } catch (e) {}
  css(); mount();
  if (saved === "bn") set("bn");
})();
