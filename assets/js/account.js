/* Customer account page: sign-in by emailed link, then show subscriptions with expiry and renew. */
(function () {
  "use strict";
  var KEY = "sx_session", WA = "8801312850241", RWA = "8801956476739";   /* RWA: the reseller support WhatsApp line */
  var PROD = typeof PRODUCTS !== "undefined" ? PRODUCTS : [];
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var sxPn = function (s) { return String(s == null ? "" : s).replace(/(Student )?\bPack ([1-4])\b/g, function (m, a, n) { return a ? m : "Student Pack " + n; }); };   /* display only; plan keys stay "Pack 1".."Pack 4" */
  var SN = function (n) { return n === "Entertainment Combo" ? "Entertainment Combo Student Pack" : n; };   /* display name only; the service key stays "Entertainment Combo" */
  var slug = function (n) { return n.toLowerCase().replace(/\+/g, "plus").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace(/^gemini-plus$/, "gemini"); };
  var get = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  var set = function (v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} };
  var api = function (a, opt) { return fetch("/api/account?a=" + a, opt).then(function (r) { return r.json().then(function (j) { if (!r.ok) { var e = new Error(j.error || "Error"); e.status = r.status; throw e; } return j; }); }); };
  var fmt = function (iso) { var d = new Date(iso + "T00:00:00Z"); return d.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()] + " " + d.getUTCFullYear(); };
  var days = function (a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000); };

  function showLogin(msg) { try { localStorage.removeItem("sx_av"); } catch (e) {} var ld = $("#ldr"); if (ld) ld.hidden = true; document.documentElement.classList.remove("hs"); try { sessionStorage.removeItem("sx_acc_pre"); } catch (e) {} $("#app").hidden = true; $("#login").hidden = false; $("#cf").hidden = true; pwMode(lastMode() === "pw"); $("#sub").textContent = "See what is active, when it ends, and renew in one tap."; if (msg) { var m = $("#lm"); m.textContent = msg; m.className = "ac-msg"; var m2 = $("#pwm"); if (m2) { m2.textContent = msg; m2.className = "ac-msg"; } } }

  function renewLink(s) {
    var p = PROD.filter(function (x) { return x.name === s.service; })[0];
    if (!p) return "/#pricing";
    var vi = 0, pj = 0, label = s.plan.indexOf(" · ") > -1 ? s.plan.split(" · ")[0] : "";
    if (label) p.variants.forEach(function (v, i) { if (v.n === label || (v.al || []).indexOf(label) > -1) vi = i; });
    p.variants[vi].plans.forEach(function (pl, j) { if (pl.m === s.months) pj = j; });
    return "/#plan=" + slug(p.name) + "&v=" + vi + "&k=" + pj;
  }
  /* Same product, variant and plan as the subscription, so the server can price it. Returns null if the plan was removed. */
  function planOf(s, mo) {
    var p = PROD.filter(function (x) { return x.name === s.service; })[0]; if (!p) return null;
    var label = s.plan.indexOf(" · ") > -1 ? s.plan.split(" · ")[0] : "", vr = label ? p.variants.filter(function (v) { return v.n === label || (v.al || []).indexOf(label) > -1; })[0] : p.variants[0];
    var pl = vr && vr.plans.filter(function (x) { return x.m === (mo || s.months); })[0];
    if (p.packs) { var pk = (label || s.plan).trim(); pl = p.variants[0].plans.filter(function (x) { return x.v === pk; })[0] || pl; vr = p.variants[0]; label = ""; } /* Entertainment Combo: priced by pack, rows are "Pack 1 · Netflix" */
    var o = pl && vr && DATA && DATA.ov ? DATA.ov[[p.name, vr.n, pl.v].join("|")] : null;
    var rp = pl && vr && typeof RENEW !== "undefined" ? RENEW[[p.name, vr.n, pl.v].join("|")] : 0, base = o && o.p > 0 ? o.p : pl && pl.p;   /* RENEW (catalog.js): the lower price for renewing a plan the customer already has */
    return pl ? { name: p.name, vr: label || undefined, v: pl.v, price: rp > 0 && rp < base ? rp : base } : null;
  }
  /* Durations the customer can renew for (1 month, 6 months, 1 year) in the same plan type. Empty when the plan has fewer than two. */
  function durOpts(s) {
    var p = PROD.filter(function (x) { return x.name === s.service; })[0]; if (!p || p.packs) return [];
    var label = s.plan.indexOf(" · ") > -1 ? s.plan.split(" · ")[0] : "", vr = label ? p.variants.filter(function (v) { return v.n === label || (v.al || []).indexOf(label) > -1; })[0] : p.variants[0];
    var ov = (DATA && DATA.ov) || {}, o = vr ? vr.plans.filter(function (x) { var q = ov[[p.name, vr.n, x.v].join("|")]; return !x.gc && (x.m === 1 || x.m === 6 || x.m === 12) && !(q && q.off && x.m !== s.months); }).map(function (x) { var k = [p.name, vr.n, x.v].join("|"), q = ov[k], b = q && q.p > 0 ? q.p : x.p, rp = typeof RENEW !== "undefined" ? RENEW[k] : 0; return rp > 0 && rp < b ? { m: x.m, v: x.v, p: rp } : q && q.p > 0 ? { m: x.m, v: x.v, p: q.p } : x; }) : [];
    return o.length > 1 ? o : [];
  }
  var NM = { google: "Google", microsoft: "Microsoft" };
  var DATA = null, taka = function (n) { return "৳" + n.toLocaleString("en-US", { maximumFractionDigits: 2 }); };
  var LG = typeof LOGOS !== "undefined" ? LOGOS : {}, LO = typeof LOGO_OF !== "undefined" ? LOGO_OF : {};
  function tile(s) {
    var p = PROD.filter(function (x) { return x.name === s.service; })[0], L = LG[LO[s.service]];
    var PT = typeof PARTS !== "undefined" && PARTS[s.service];   /* Entertainment Combo: Netflix and Prime Video logos together, like the Save more card on the home page */
    if (PT && PT.length === 2 && LG[PT[0]] && LG[PT[1]]) return '<span class="ac-tile ac-stk" aria-hidden="true">' + PT.map(function (k) { var Q = LG[k]; return '<i style="--c:' + esc(Q.bg) + ';--f:' + esc(Q.fg || "#fff") + '"><svg viewBox="' + esc(Q.vb) + '"><path d="' + Q.p + '"/></svg></i>'; }).join("") + "</span>";
    if (L && L.p) return '<span class="ac-tile ac-logo" style="--c:' + esc(L.bg) + ';--f:' + esc(L.fg || "#fff") + '" aria-hidden="true"><svg viewBox="' + esc(L.vb) + '"><path d="' + L.p + '"/></svg></span>';
    return '<span class="ac-tile" style="--c:' + esc((p && p.color) || "#444") + '" aria-hidden="true">' + esc(((p && p.icon) || s.service[0] || "?").toString().slice(0, 2)) + "</span>";
  }
  var LOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYEOFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.5 6.6C3.7 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.4 4.5-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  var COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>';
  var GIFTI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/></svg>';
  var isGift = function (s) { return /gift card$/i.test(s.service || ""); };
  var phoneFlag = function (p) { p = String(p || "").replace(/\s/g, ""); return /^\+?880/.test(p) ? flagImg("bd") : /^\+?91/.test(p) ? flagImg("in") : ""; };
  var ic = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var PLAT = {
    web: ["Web", ic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>')],
    ios: ["iOS", ic('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>')],
    android: ["Android", ic('<path d="M5.5 14a6.5 6.5 0 0 1 13 0z"/><path d="m8 5.5 1.6 2.3M16 5.5l-1.6 2.3"/><circle cx="9.6" cy="11.2" r=".55"/><circle cx="14.4" cy="11.2" r=".55"/><path d="M6.5 16.5H17.5V19a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19z"/>')],
    tablet: ["Tablet", ic('<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M11 16.5h2"/>')],
    tv: ["TV", ic('<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>')]
  };
  function supportMsg(s, lg, issue) {
        var t = [issue ? "Hi StreamX! I need help with " + s.service + " (" + s.plan + ")." : "Hi StreamX! I need my " + (lg.otp ? "login code" : isGift(s) ? "redeem code" : "login details") + " for " + s.service + ".", ""];
    if (issue) t.push("Issue: " + issue);
    if (isGift(s) && lg.gift && lg.gift.amount) t.push("Gift card: " + lg.gift.amount + (lg.gift.region ? " (" + lg.gift.region + ")" : ""));
    if (DATA && DATA.email) t.push("My StreamX email: " + DATA.email);
    var am = lg.email || lg.phone; if (am && !isGift(s)) t.push((lg.email ? "Account mail: " : "Account number: ") + am);
    if (issue) t.push("Subscription ID: #" + s.id);
    return t.join("\n");
  }
  function lrow(k, v, extra, cls) { return '<div class="ac-lr"><span class="ac-lk">' + k + '</span><span class="ac-lv' + (cls ? " " + cls : "") + '">' + v + "</span>" + (extra || "") + "</div>"; }
  function cp(key, s) { return '<button class="ac-ib ac-cp" type="button" data-copy="' + key + '" data-sid="' + s.id + '" aria-label="Copy"><span class="ic a">' + COPY + '</span><span class="ic b">' + CHECK + "</span></button>"; }
  function secret(k, s, mask, label) { return lrow(label || ({ pass: "Password", pin: "PIN", gift: "Redeem code" })[k], '<span data-sv="' + s.id + ":" + k + '" data-mask="' + mask + '">' + mask + "</span>", '<span class="ac-ibs"><button class="ac-ib ac-eye" type="button" data-eye="' + s.id + '" data-k="' + k + '" aria-label="Show"><span class="ic a">' + EYE + '</span><span class="ic b">' + EYEOFF + "</span></button>" + cp(k === "pass" ? "p" : k === "pin" ? "n" : "g", s) + "</span>"); }
  function waLink(s, lg, issue) { return "https://wa.me/" + WA + "?text=" + encodeURIComponent(supportMsg(s, lg, issue)); }

  /* The admin may paste a whole session line (e.g. "ChatGPT iOS App iPhone · iOS · Nov 17, 2026 at 9:28 AM · Dhaka"). The customer sees only the device name and its icon. */
  function devName(n) {
    n = String(n || "").split(/\s[·•|]\s/)[0].replace(/^\s*(chatgpt|openai)\s*(ios|android|desktop|mac|windows|web)?\s*(app|application)?\s*[-:]?\s*/i, "").replace(/\s+/g, " ").trim();
    return n;
  }
  function devType(x, nm) {
    var t = x.type && x.type !== "web" ? x.type : "";
    if (t) return t;
    var s = (nm + " " + (x.name || "")).toLowerCase();
    return /ipad|tablet|tab /.test(s) ? "tablet" : /iphone|ios/.test(s) ? "ios" : /android|pixel|galaxy|samsung|xiaomi|redmi|oppo|vivo|realme|huawei|oneplus/.test(s) ? "android" : /\btv\b|roku|firestick|chromecast/.test(s) ? "tv" : "web";
  }
  function devBlock(lg) {
    var d = lg.devices || {}, it = d.items || [];
    if (!it.length && !d.limit) return "";
    var h = '<div class="ac-dh"><span>Signed-in devices</span></div>';
    if (it.length) h += '<ul class="ac-dlist">' + it.map(function (x, i) { var nm = devName(x.name), p = PLAT[devType(x, nm)] || PLAT.web; return '<li style="--i:' + i + '"><span class="ac-dic">' + p[1] + '</span><span class="ac-dn">' + esc(nm || p[0]) + "</span></li>"; }).join("") + "</ul>";
    else h += '<p class="ac-dnote">Up to ' + d.limit + (d.limit === 1 ? " device" : " devices") + " can be signed in at once.</p>";
    return h;
  }

  function giftBox(s) {
    var gs = s.gifts || [s], sup = '<a href="' + waLink(s, gs[0].login || {}) + '" target="_blank" rel="noopener">talk to support</a>';
    var h = '<div class="ac-lbx ac-gift"><div class="ac-lbh">' + GIFTI + (gs.length > 1 ? gs.length + " gift cards" : "Gift card") + "</div>";
    gs.forEach(function (g, i) {
      var gg = (g.login && g.login.gift) || {}, head = (gg.amount ? "<b>" + esc(gg.amount) + "</b>" : "<b>Gift card</b>") + (gg.region ? " " + flagImg(gg.region) + " " + esc(countryName(gg.region)) : "");
      h += '<div class="ac-gc"><div class="ac-gch">' + (gs.length > 1 ? '<span class="ac-gn">' + (i + 1) + "</span>" : "") + head + "</div>" +
        (gg.code ? secret("gift", g, "••••-••••-••••") : '<p class="ac-lbn">Your redeem code will appear here once it is ready. Need it now? Please ' + sup + ".</p>") + "</div>";
    });
    h += lrow("Valid until", fmt(s.end_date) + " <em>(6 months from purchase)</em>");
    return h + '<p class="ac-lbn ac-hint">Redeem in the App Store or at apple.com/redeem. Each code works once.</p></div>';
  }

  /* Replacement history: when StreamX replaced the account behind this service (the old and new account are shown with the middle hidden). */
  function replHist(s) {
    var L = ((DATA && DATA.replacements) || []).filter(function (r) { return r.service === s.service; });
    if (!L.length) return "";
    var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return '<details class="ac-rph"><summary>Replacement history <b>' + L.length + "</b></summary>" + L.map(function (r) {
      var d = new Date(Date.parse(r.at) + 6 * 3600000), t = d.getUTCDate() + " " + M[d.getUTCMonth()] + " " + d.getUTCFullYear();
      return '<div class="ac-rpr"><b>' + esc(t) + "</b><span>" + esc(r.reason || "Account replaced") + "</span><small>" + (r.from ? esc(r.from) + " \u2192 " : "") + esc(r.to) + "</small></div>";
    }).join("") + "</details>";
  }
  /* Small numbered how-to card shown inside the login box (same look for every tip). */
  var HH_DEMO = '<div class="ac-hd" aria-hidden="true"><div class="hd-ph"><span class="hd-nt"></span>'
    + '<div class="hd-sc hd-a"><i class="hd-ln"></i><i class="hd-ln hd-s"></i><b class="hd-bt hd-tp">Watch Temporarily</b><span class="hd-so">Sign Out</span></div>'
    + '<div class="hd-sc hd-b"><i class="hd-ln"></i><i class="hd-ln hd-s"></i><b class="hd-bt hd-rd hd-tp">Send Mail</b><span class="hd-so">Cancel</span></div>'
    + '<div class="hd-sc hd-c"><span class="hd-ib">Inbox</span><div class="hd-ml"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span><i class="hd-ln"></i><i class="hd-ln hd-s"></i></span><em>New</em></div><span class="hd-sp">Not there? Check Spam</span></div>'
    + "</div></div>";
  var PW_DEMO = '<div class="ac-hd" aria-hidden="true"><div class="hd-ph"><span class="hd-nt"></span>'
    + '<div class="hd-sc hd-a"><i class="hd-ln"></i><i class="hd-ln hd-s"></i><b class="hd-bt hd-tp">Get Help</b><span class="hd-so">Sign In</span></div>'
    + '<div class="hd-sc hd-b"><i class="hd-ln hd-s"></i><b class="hd-bt hd-g">Email me a code</b><b class="hd-bt hd-rd hd-tp">Use password instead</b></div>'
    + '<div class="hd-sc hd-c"><span class="hd-ib">Password</span><div class="hd-ml hd-pw"><span class="hd-dots">\u2022 \u2022 \u2022 \u2022 \u2022 \u2022 \u2022 \u2022</span><em>OK</em></div><b class="hd-bt hd-rd">Sign In</b></div>'
    + "</div></div>";
  /* HBO Max, accounts that sign in with a one-time code: Sign In, then the email, then Get One-Time Code. Shows the real account email. */
  function hboDemo(email) {
    return '<div class="ac-hd" aria-hidden="true"><div class="hd-ph"><span class="hd-nt"></span>'
      + '<div class="hd-sc hd-a"><span class="hd-ib">HBO Max</span><i class="hd-ln"></i><i class="hd-ln hd-s"></i><b class="hd-bt hd-rd hd-tp">Sign In</b><span class="hd-so">Sign Up Now</span></div>'
      + '<div class="hd-sc hd-b"><span class="hd-ib">Email address</span><div class="hd-ml hd-pw"><span class="hd-em">' + esc(email || "name@email.com") + '</span></div><b class="hd-bt hd-rd hd-tp">Continue</b></div>'
      + '<div class="hd-sc hd-c"><b class="hd-bt hd-g">Sign In</b><span class="hd-so">OR</span><b class="hd-bt hd-rd hd-tp">Get One-Time Code</b></div>'
      + "</div></div>";
  }
  function howTo(title, steps, demo) {
    return '<details class="ac-how' + (demo ? " ac-how-sync" : "") + '"><summary class="ac-how-h"><span class="ac-how-t"><em>Tip</em>' + title + '</span><svg class="ac-how-c" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><div class="ac-how-b">' + (demo || "") + "<ol>" + steps.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol></div></details>";
  }
  /* Bangladesh numbers are shown the way they are typed on the login screen: 01312850241, without +88. Other countries keep their code. */
  function localPh(n) { var t = String(n || "").replace(/[\s\-()]/g, ""), m = /^(?:\+?88)(01[3-9]\d{8})$/.exec(t); return m ? m[1] : n; }
  function loginBox(s) {
    if (isGift(s)) return giftBox(s);
    var lg = s.login || {}, vp = lg.vpn || {}, sup = '<a href="' + waLink(s, lg) + '" target="_blank" rel="noopener">talk to support</a>', h, any = false, mode = lg.mode || "none";
    h = '<div class="ac-lbx"><div class="ac-lbs">' + tile(s) + '<div class="ac-lbt"><b>' + esc(SN(s.service)) + "</b><span>" + esc(sxPn(s.plan || "")) + "</span></div>" + (s.order_ref ? "<small>#" + esc(String(s.order_ref).slice(-8).toUpperCase()) + "</small>" : "") + '</div><div class="ac-lbh">' + LOCK + "Login for " + esc(s.service) + "</div>";
    var ph = lg.phone ? phoneFlag(lg.phone) + " " + esc(localPh(lg.phone)) : "<em>Not added yet</em>", em = lg.email ? esc(lg.email) : "<em>Not added yet</em>";
    var otp = '<span class="ac-ot">OTP based. Please ' + sup + " for your login code.</span>";
    if (mode === "email_pass" || mode === "email_otp") { any = true; h += lrow("Email", em, lg.email ? cp("e", s) : ""); h += mode === "email_pass" ? (lg.password ? secret("pass", s, "••••••••••") : lrow("Password", "<em>Not added yet</em>")) : lrow("Password", otp); }
    var nfx = (mode === "email_pass" || mode === "email_otp") && /netflix/i.test((s.service || "") + " " + (s.plan || "")), pwNfx = /single|pack\s*3\b/i.test(s.plan || "");
    var tipH = ""; if (nfx && pwNfx) tipH = howTo("Netflix asks for a sign-in code?", ["On the sign-in screen tap <b>Get Help</b>.", "Tap <b>Use password instead</b>.", "Enter the account password shown above."], PW_DEMO);
    else if (nfx) tipH = howTo("Netflix says \u201cYour device isn\u2019t part of the household\u201d?", ["Tap <b>Watch Temporarily</b>.", "Tap <b>Send Mail</b>.", "Open the inbox of <b>" + esc((DATA && DATA.email) || "your StreamX email") + "</b> and use the code or link. Also check the <b>Spam</b> or <b>Promotions</b> folder."], HH_DEMO);
    else if (mode === "phone_otp" || mode === "phone_pass" || mode === "number") { any = true; h += lrow("Number", ph, lg.phone ? cp("t", s) : ""); h += mode === "phone_otp" ? lrow("Password", otp) : mode === "phone_pass" ? (lg.password ? secret("pass", s, "••••••••••") : lrow("Password", "<em>Not added yet</em>")) : '<p class="ac-lbn ac-hint">Activated on this number. No password needed.</p>'; }
    else if (mode === "own") { any = true; var onNum = !lg.email && lg.phone, v = lg.email || lg.phone || (DATA && DATA.email) || ""; h += lrow("Activated on", (onNum ? phoneFlag(lg.phone) + " " : "") + esc(onNum ? localPh(v) : v), cp("e0", s)); h += '<p class="ac-lbn ac-hint">Activated on your own ' + (onNum ? "number" : "mail") + ". No password needed.</p>"; }
    if (mode === "none" && !lg.email && !lg.phone && (lg.profile || lg.pin)) {   /* chosen while ordering; the login is not ready yet */
      h += lrow("Profile you chose", esc(lg.profile || "")) + (lg.pin ? lrow("PIN you chose", "\u2022\u2022\u2022\u2022") : "");
      return h + '<p class="ac-lbn">We are setting up your private profile. Your login details will appear here once your account is ready. Need them now? Please ' + sup + ".</p>" + replHist(s) + "</div>";
    }
    if (lg.profile) { any = true; h += lrow("Profile", esc(lg.profile), cp("f", s)); }
    if (lg.pin) { any = true; h += secret("pin", s, "••••"); }
    if (lg.family) { any = true; h += lrow(/spotify/i.test(s.service) ? "Account mail" : "Family mail", esc(lg.family), cp("m", s)) + '<p class="ac-lbn ac-hint">Your plan is activated from this mail.</p>'; }
    if (vp.required) { any = true; h += lrow("VPN", '<span class="ac-vpn"><b>Required</b>' + (vp.country ? flagImg(vp.country) + " " + esc(countryName(vp.country)) : "") + "</span>") + '<p class="ac-lbn ac-hint">Connect to a server in ' + (vp.country ? esc(countryName(vp.country)) : "the required country") + " before you sign in.</p>"; }
    var dv = devBlock(lg); if (dv) { any = true; h += '<div class="ac-dsep"></div>' + dv; }
    if (mode === "email_otp" && /hbo/i.test(s.service || "")) tipH = howTo("How to sign in to HBO Max", ["Open HBO Max and tap <b>Sign In</b>.", "Enter the email shown above and tap <b>Continue</b>.", "Tap <b>Get One-Time Code</b>, then " + sup + " for the code."], hboDemo(lg.email));
    h += tipH;   /* the how-to tip sits below the signed-in devices */
    if (!any && /prime/i.test(s.plan || "") && /entertainment combo/i.test(s.service || "")) return h + '<p class="ac-lbn">Prime Video will be added soon. We message you when it is added. Need it now? Please ' + sup + ".</p>" + replHist(s) + "</div>";
    if (!any) return h + '<p class="ac-lbn">Your login details will appear here once your account is ready. Need them now? Please ' + sup + ".</p>" + replHist(s) + "</div>";
    return h + replHist(s) + "</div>";
  }

  /* "Need help?" panel: every topic opens WhatsApp with the subscription details already filled in. */
  var HELPI = ic('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8M12 17h.01"/>');
  var WAI = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97s-.47-.15-.67.15-.77.97-.94 1.16-.35.22-.64.08c-.3-.15-1.26-.46-2.4-1.48-.88-.79-1.48-1.76-1.65-2.06s-.02-.46.13-.6c.13-.13.3-.35.45-.52s.2-.3.3-.5.05-.37-.02-.52c-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37s-1.04 1.02-1.04 2.48 1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2-1.41s.25-1.29.17-1.41c-.07-.13-.27-.2-.57-.35M12.05 21.8a9.9 9.9 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.46-4.44 9.9-9.9 9.9M20.5 3.49A11.8 11.8 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.48-8.41"/></svg>';
  var MSI = ic('<path d="M12 3C6.9 3 3 6.8 3 11.5c0 2.6 1.2 4.8 3.1 6.3V21l3-1.7c.9.2 1.8.4 2.9.4 5.1 0 9-3.8 9-8.5S17.1 3 12 3z"/><path d="m7.5 13.5 3.2-3.3 2.2 2 3.6-2.7"/>');
  var IGI = ic('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6"/>');
  var MLI = ic('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6.5L20.5 7"/>');
  function helpBox(s) {
    var lg = s.login || {}, topics, stream = PROD.some(function (p) { return p.name === s.service && p.cat === "Streaming"; });
    if (isGift(s)) topics = ["My redeem code is not working", "I have not received my code", "The code says it was already used"];
    else {
      topics = ["I cannot sign in"];
      topics.push(lg.otp ? "I need my login code" : "My password is not working");
      if ((lg.devices && (lg.devices.limit || (lg.devices.items || []).length)) || stream) topics.push("Device limit reached");
      if (stream) topics.push("Video quality or buffering problem");
      if (lg.vpn && lg.vpn.required) topics.push("VPN is not working");
      if (s._left <= 7) topics.push("My plan is about to expire. How do I renew?");
      topics.push("I want to change my login email");
    }
    var sub = encodeURIComponent("Help with " + s.service + " (#" + s.id + ")"), mark = "__ISSUE__", url = waLink(s, lg, mark).replace(encodeURIComponent(mark), "");
    return '<details class="ac-help"><summary><span class="ac-hpi">' + HELPI + '</span><span class="ac-ht"><b>Need help with this subscription?</b><small>Quick fixes, or chat with our team on WhatsApp</small></span><span class="ac-hc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></span></summary>' +
      '<div class="ac-hb" data-u="' + esc(url) + '" data-sub="' + sub + '"><div class="ac-hs"><span class="ac-hn">1</span><b>What is the problem?</b></div>' +
      '<div class="ac-topics">' + topics.map(function (t) { return '<button type="button" class="ac-topic" data-t="' + esc(t) + '">' + esc(t) + "</button>"; }).join("") + "</div>" +
      '<div class="ac-hs"><span class="ac-hn">2</span><b>Add details</b><small>Optional if you picked a topic</small></div>' +
      '<div class="ac-ta-w"><textarea class="ac-ta" rows="3" maxlength="500" placeholder="Describe your issue, in English or Bangla" aria-label="Describe your issue"></textarea><small class="ac-ccn">0 / 500</small></div>' +
      '<button type="button" class="ac-send">' + WAI + "<span>Send on WhatsApp</span></button>" +
      '<p class="ac-hnote">Your subscription details are attached automatically, so you do not need to repeat them.</p>' +
      '<div class="ac-alt"><span>Prefer another channel?</span><a href="https://m.me/streamx.com.bd" target="_blank" rel="noopener">' + MSI + 'Messenger</a><a href="https://instagram.com/streamx.com.bd" target="_blank" rel="noopener">' + IGI + 'Instagram</a><a data-mail href="mailto:streamx.com.bd@gmail.com?subject=' + sub + '">' + MLI + "Email</a></div></div></details>";
  }
  document.addEventListener("click", function (e) {
    var box = e.target.closest && e.target.closest(".ac-hb[data-u]"); if (!box) return;
    var ta = box.querySelector(".ac-ta"), cc = box.querySelector(".ac-ccn"), t;
    if ((t = e.target.closest(".ac-topic"))) { ta.value = t.dataset.t + ". "; cc.textContent = ta.value.length + " / 500"; box.querySelectorAll(".ac-topic").forEach(function (x) { x.classList.toggle("on", x === t); }); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); return; }
    if (e.target.closest(".ac-send")) { var v = ta.value.trim(); if (!v) { ta.classList.remove("shake"); void ta.offsetWidth; ta.classList.add("shake"); ta.focus(); return; } window.open(box.dataset.u + encodeURIComponent(v), "_blank", "noopener"); return; }
    var m = e.target.closest("a[data-mail]"); if (m && ta.value.trim()) m.href = "mailto:streamx.com.bd@gmail.com?subject=" + box.dataset.sub + "&body=" + encodeURIComponent(ta.value.trim());
  });
  document.addEventListener("input", function (e) { var ta = e.target; if (ta.classList && ta.classList.contains("ac-ta")) ta.parentNode.querySelector(".ac-ccn").textContent = ta.value.length + " / 500"; });

  /* Gift cards bought together (same order) are shown as one card with several codes. */
  function groupRows(list) {
    var out = [], idx = {};
    list.forEach(function (s) {
      if (!isGift(s)) { s.members = [s]; out.push(s); return; }
      var k = s.service + "|" + (s.order_ref || "id" + s.id) + "|" + (s._left >= 0);
      if (idx[k] === undefined) { idx[k] = out.length; var g = Object.assign({}, s); g.gifts = [s]; g.members = [s]; out.push(g); }
      else { var g2 = out[idx[k]]; g2.gifts.push(s); g2.members.push(s); }
    });
    out.forEach(function (g) {
      if (!g.gifts || g.gifts.length < 2) return;
      var am = g.gifts.map(function (x) { return (x.login && x.login.gift && x.login.gift.amount) || x.plan; }), nums = am.map(function (a) { return parseFloat(String(a).replace(/[^\d.]/g, "")); });
      g.plan = g.gifts.length + " cards · " + (am.length <= 4 ? am.join(" + ") : (nums.every(function (n) { return n > 0; }) ? "$" + nums.reduce(function (a, b) { return a + b; }, 0) + " total" : ""));
    });
    return out;
  }
  var BELL = ic('<path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6zM10 19a2 2 0 0 0 4 0"/>');
  var LINEI = {
    key: ic('<circle cx="8" cy="15" r="4"/><path d="m10.8 12.2 8.2-8.2M16 7l3 3M14 9l2 2"/>'),
    shield: ic('<path d="M12 3 5 6v6c0 4.2 2.9 7.4 7 9 4.1-1.6 7-4.8 7-9V6z"/><path d="m9 12 2 2 4-4"/>'),
    devices: ic('<rect x="3" y="5" width="14" height="10" rx="2"/><path d="M8 19h4M10 15v4"/><rect x="18" y="9" width="3" height="8" rx="1"/>'),
    swap: ic('<path d="M7 7h12l-3-3M17 17H5l3 3"/>'),
    mail: ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    phone: ic('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
    gift: ic('<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 1 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 1 1 0 5"/>'),
    user: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
    spark: ic('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>')
  };
  function lineIcon(l) { return /login type/i.test(l) ? LINEI.swap : /password|PIN/i.test(l) ? LINEI.key : /VPN/i.test(l) ? LINEI.shield : /device/i.test(l) ? LINEI.devices : /email|mail/i.test(l) ? LINEI.mail : /number/i.test(l) ? LINEI.phone : /code/i.test(l) ? LINEI.gift : /profile/i.test(l) ? LINEI.user : LINEI.spark; }
  function noticeOf(g) {
    var lines = [], at = "";
    g.members.forEach(function (m) { var n = m.login && m.login.notice; if (!n) return; if (n.at > at) at = n.at; n.lines.forEach(function (l) { if (lines.indexOf(l) < 0) lines.push(l); }); });
    return lines.length ? { lines: lines, at: at } : null;
  }
  function when(iso) { var d = new Date(Date.parse(iso) + 6 * 3600000); return fmt(d.toISOString().slice(0, 10)) + ", " + d.toISOString().slice(11, 16); }

  /* ---- Update pop-up: shown before anything else when the owner changed account details ---- */
  var PENDING = [], ANN = [], paintLater = null, modal = null, lastFocus = null;
  var SEEN_KEY = "sx_ann_seen";
  function seenIds() { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); } catch (e) { return []; } }
  function unread() { var s = seenIds(); return ANN.filter(function (n) { return s.indexOf(n.id) < 0; }); }
  var KT = { info: ["gen", "Update", "spark"], offer: ["gift", "Offer", "gift"], maintenance: ["net", "Maintenance", "devices"], important: ["sec", "Important", "shield"] };
  function setBell() { var n = PENDING.length + unread().length, b = $("#bn"); if (b) { b.hidden = !n; b.textContent = n; } var bl = $("#bell"); if (bl) bl.classList.toggle("has", !!n); }
  var TAGS = { sec: "Security", net: "Network", dev: "Devices", acc: "Access", gift: "Gift card", gen: "Update" };
  function tagOf(l) { return /^login type/i.test(l) || (/email|number|mail|family|profile name/i.test(l) && !/password|PIN/i.test(l)) ? "acc" : /password|PIN/i.test(l) ? "sec" : /VPN/i.test(l) ? "net" : /device/i.test(l) ? "dev" : /code/i.test(l) ? "gift" : /profile/i.test(l) ? "acc" : "gen"; }
  function openNotice() {
    if (!PENDING.length && !ANN.length) return;
    if (!modal) {
      modal = document.createElement("div"); modal.className = "ac-ov"; document.body.appendChild(modal);
      modal.addEventListener("click", function (e) { var rw = e.target.closest("[data-rnw]"); if (rw) { var id = rw.dataset.rnw; closeNotice(); setTimeout(function () { var b = document.querySelector('#list [data-renew="' + id + '"]'); if (b) b.click(); }, 260); return; } if (e.target === modal || e.target.closest("[data-nclose]")) closeNotice(); });
      /* swipe down on a phone to dismiss */
      var y0 = null, dy = 0;
      modal.addEventListener("touchstart", function (e) { if (e.target.closest(".ac-grab,.ac-shh")) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
      modal.addEventListener("touchmove", function (e) { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); var s = modal.querySelector(".ac-sh"); s.style.transition = "none"; s.style.transform = "translateY(" + dy + "px)"; }, { passive: true });
      modal.addEventListener("touchend", function () { if (y0 == null) return; var s = modal.querySelector(".ac-sh"); s.style.transition = ""; s.style.transform = ""; if (dy > 90) closeNotice(); y0 = null; });
    }
    var total = PENDING.reduce(function (n, p) { return n + p.lines.length; }, 0), at = PENDING.reduce(function (a, p) { return p.at > a ? p.at : a; }, "");
    var k = 0, fresh = unread(), sn = seenIds();
    modal.innerHTML = '<aside class="ac-sh" role="dialog" aria-modal="true" aria-labelledby="acnt"><div class="ac-grab"><i></i></div>' +
      '<header class="ac-shh"><span class="ac-shi">' + BELL + '<b></b></span><div><h3 id="acnt">' + (PENDING.length ? "What changed in your account" : "Announcements") + "</h3><p>" + (PENDING.length ? total + (total === 1 ? " update" : " updates") + " from StreamX · " + when(at) : fresh.length ? fresh.length + " new from StreamX" : "Latest from StreamX") + '</p></div><button class="ac-mx" type="button" data-nclose aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>' +
      '<div class="ac-shb">' + PENDING.map(function (p) {
        return '<section class="ac-tl"><div class="ac-tlh">' + p.tile + '<div><b>' + esc(p.name) + "</b><small>" + p.lines.length + (p.lines.length === 1 ? " change" : " changes") + "</small></div></div><ol>" +
          p.lines.map(function (l) {
            var t = tagOf(l), m = l.split(": "), n = k++;
            return '<li style="--i:' + n + '"><span class="ac-nd t-' + t + '">' + lineIcon(l) + '</span><div class="ac-cc"><span class="ac-tag t-' + t + '">' + TAGS[t] + "</span><b>" + esc(m.length > 1 ? m[0] : l) + "</b>" + (m.length > 1 ? '<span class="ac-val">' + esc(m.slice(1).join(": ")) + "</span>" : "") + "</div></li>";
          }).join("") + "</ol></section>";
      }).join("") + (ANN.length ? '<section class="ac-tl ac-ann"><div class="ac-tlh"><span class="ac-annh">' + BELL + '</span><div><b>Announcements</b><small>' + ANN.length + (ANN.length === 1 ? " notice" : " notices") + "</small></div></div><ol>" +
        ANN.map(function (n) {
          var kt = KT[n.kind] || KT.info, isNew = sn.indexOf(n.id) < 0, n2 = k++;
          return '<li style="--i:' + n2 + '"><span class="ac-nd t-' + kt[0] + '">' + LINEI[kt[2]] + '</span><div class="ac-cc"><span class="ac-tag t-' + kt[0] + '">' + kt[1] + "</span>" + (isNew ? '<span class="ac-new">New</span>' : "") + "<b>" + esc(n.title) + "</b>" + (n.message ? '<span class="ac-val ac-msgt">' + esc(n.message) + "</span>" : "") + (n.link ? '<button type="button" class="ac-rp" data-rnw="' + esc(n.link) + '" style="margin:8px 0 2px"><span>Renew now</span></button>' : "") + "<small>" + esc(when(n.at)) + "</small></div></li>";
        }).join("") + "</ol></section>" : "") + "</div>" +
      '<footer class="ac-shf"><p>' + (PENDING.length ? "Your details are already updated below. Nothing else to do." : "You are all caught up after this.") + '</p><button class="ac-go" type="button" data-nclose><span>Got it</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg></button></footer></aside>';
    lastFocus = document.activeElement; document.documentElement.style.overflow = "hidden";
    requestAnimationFrame(function () { modal.classList.add("on"); var b = modal.querySelector(".ac-go"); if (b) b.focus({ preventScroll: true }); });
  }
  function closeNotice() {
    if (!modal || !modal.classList.contains("on")) return;
    var ids = []; PENDING.forEach(function (p) { p.ids.forEach(function (i) { ids.push(i); var s = subById(i); if (s && s.login) s.login.notice = null; }); });
    var t = get(); if (t && ids.length) api("seen", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ ids: ids }) }).catch(function () {});
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(ANN.map(function (n) { return n.id; }).slice(-60))); } catch (e) {}
    PENDING = []; setBell(); modal.classList.remove("on"); modal.classList.add("off"); document.documentElement.style.overflow = "";
    setTimeout(function () { if (modal) modal.classList.remove("off"); }, 400);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
    if (paintLater) { var f = paintLater; paintLater = null; setTimeout(f, 120); }
  }
  function flash(msg) { var t = document.createElement("div"); t.className = "ac-toast"; t.innerHTML = BELL + "<span>" + esc(msg) + "</span>"; document.body.appendChild(t); requestAnimationFrame(function () { t.classList.add("on"); }); setTimeout(function () { t.classList.remove("on"); setTimeout(function () { t.remove(); }, 400); }, 2200); }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeNotice(); });
  document.addEventListener("click", function (e) { if (e.target.closest("#bell")) { if (PENDING.length || ANN.length) openNotice(); else flash("You are all caught up. No new updates."); } });

  /* /account/#renew=<id> (from the chat assistant) opens that subscription's renew popup */
  /* Links from the home page: /account/#balance and /account/#rewards open that tab once. */
  function tabFromHash() { var m = { "#balance": "bal", "#rewards": "rw" }[location.hash]; if (!m || tabFromHash.d) return; tabFromHash.d = 1; setTimeout(function () { var b = document.querySelector('#tabs [data-tab="' + m + '"]'); if (b) b.click(); }, 0); }
  /* Gifts this customer bought: shown here too (not only on /gift/), with the link to copy or share while they are unclaimed. */
  function giftsSent() {
    var box = $("#giftsSent"), t = get(); if (!box || !t) return;
    fetch("/api/account?a=gmine", { headers: { Authorization: "Bearer " + t }, cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var g = (j && j.gifts) || []; box.textContent = ""; if (!g.length) return;
      if (!document.getElementById("gsx")) { var st = document.createElement("style"); st.id = "gsx"; st.textContent = ".gsx{margin-top:14px;padding:16px;border-radius:18px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.03)}.gsx h3{margin:0 0 4px;font-size:15px;color:#fff}.gsx-r{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 0;border-top:1px solid rgba(255,255,255,.08)}.gsx-r:first-of-type{border-top:0}.gsx-i{flex:1 1 150px;min-width:0}.gsx-i b{display:block;font-size:14px;color:#fff}.gsx-i span{font-size:12.5px;color:#98a1bc}.gsx-b{display:inline-flex;align-items:center;min-height:36px;padding:0 14px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05);color:#fff;font:700 13px Manrope,system-ui,sans-serif;text-decoration:none;cursor:pointer}.gsx-b.red{background:#ed3124;border-color:#ed3124}"; document.head.appendChild(st); }
      var w = document.createElement("div"); w.className = "gsx"; var h = document.createElement("h3"); h.textContent = "\uD83C\uDF81 Gifts you sent"; w.appendChild(h);
      var today = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
      g.forEach(function (x) {
        var link = location.origin + "/gift/?c=" + x.code, row = document.createElement("div"); row.className = "gsx-r";
        var i = document.createElement("div"); i.className = "gsx-i"; var b = document.createElement("b"); b.textContent = x.service + " \u00b7 " + sxPn(x.plan); var sp = document.createElement("span");
        sp.textContent = (x.to_name ? "For " + x.to_name + " \u00b7 " : "") + (x.status === "claimed" ? "Claimed" : x.send_on && x.send_on > today ? "Opens " + x.send_on : "Ready to share"); i.appendChild(b); i.appendChild(sp); row.appendChild(i);
        if (x.status !== "claimed") {
          var a = document.createElement("a"); a.className = "gsx-b red"; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Share on WhatsApp"; a.href = "https://wa.me/?text=" + encodeURIComponent("I got you a gift on StreamX \uD83C\uDF81 Open it here: " + link); row.appendChild(a);
          var c = document.createElement("button"); c.type = "button"; c.className = "gsx-b"; c.textContent = "Copy link"; c.onclick = function () { try { navigator.clipboard.writeText(link); c.textContent = "Copied"; } catch (e) { c.textContent = link; } }; row.appendChild(c);
        }
        w.appendChild(row);
      });
      box.appendChild(w);
    }).catch(function () {});
  }
  function render(d) { renderCore(d); giftsSent(); tabFromHash(); var pq = d.profile || {}; if (location.hash === "#profile" && pq.editable !== false) setTimeout(function () { if (pm.hidden) openProfile(); }, 0); if (pq.editable !== false && (!pq.phone || (!pq.name && !pq.wa_name)) && !snoozed()) setTimeout(function () { openProfile(true); }, 350); setTimeout(function () { var m = /renew=(\d+)/.exec(location.hash), b = m && document.querySelector('[data-renew="' + m[1] + '"]'); if (b) { try { history.replaceState(null, "", location.pathname); } catch (e) {} b.click(); } }, 0); }
  function greet() { var h = new Date().getHours(); return h >= 5 && h < 12 ? "Good morning" : h >= 12 && h < 17 ? "Good afternoon" : "Good evening"; }
  var ARW = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  /* Renew several at once: any renewable plans, whatever their end dates. The two accounts of a combo count as one plan. Soonest ending first. */
  function renewItems() {
    if (!DATA) return [];
    var items = [], seen = {};
    DATA.subscriptions.forEach(function (s) {
      if (isGift(s) || s._left < -7) return;
      var pl = planOf(s); if (!pl) return;
      var k = s.service === "Entertainment Combo" ? "c|" + (s.order_ref || s.id) + "|" + s.end_date : "s|" + s.id;
      if (seen[k]) { seen[k].members.push(s); return; }
      seen[k] = { s: s, pl: pl, members: [s] }; items.push(seen[k]);
    });
    return items.sort(function (x, y) { return x.s.end_date < y.s.end_date ? -1 : x.s.end_date > y.s.end_date ? 1 : 0; });
  }
  function groupBanner() {
    var its = renewItems(); if (its.length < 2) return "";
    var due = its.filter(function (it) { return it.s._left <= 7; }).length;
    return '<div class="ac-rg"><div class="ac-rgi"><span class="ac-rgt">Renew together</span><b>Renew more than one plan at once</b><small>' + its.length + ' plans can be renewed in one payment, even with different end dates' + (due ? " \u00b7 " + due + " ending soon" : "") + '</small></div>' +
      '<button type="button" class="ac-rp" data-renew-all="*"><span>Choose plans</span>' + ARW + '</button></div>';
  }
  /* Renew bar: what renewing costs and how long the offer lasts, one main action and a quiet WhatsApp option. */
  /* On-time renewal: cashback goes back to the balance. The rate is the customer's level (Starter 2%, Pro 3%, Elite 5%); 2% when the level is not known. */
  function lvPct() { return (DATA && DATA.level && DATA.level.pct) || 2; }
  function bonusOf(price) { return Number(price) > 0 ? lvPct() + "%" : ""; }
  function renewBar(s, msg) {
    var L = s._left, wa = "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);
    if (isGift(s)) return '<div class="ac-rn"><div class="ac-rni"><span>Need another?</span><b>Gift cards are one-time</b></div><div class="ac-rnb"><a class="ac-rp" href="/#pricing"><span>Buy another</span>' + ARW + "</a></div></div>";
    var pl = planOf(s), mo = monthsText(s.months), dd = function (n) { return n + (n === 1 ? " day" : " days"); };
    var tier = L < 0 ? "late" : L === 0 ? "today" : L <= 7 ? "soon" : "calm", price = pl ? taka(pl.price) : "", cb = pl && bonusOf(pl.price) ? Math.round(pl.price * lvPct()) / 100 : 0;
    var until = "Valid until <b>" + fmt(s.end_date) + "</b>.", cost = pl ? price + " for " + mo + "." : "";
    var gain = cb && L >= 0 ? (L === 0 ? "Pay online or from balance today" : "Pay online or from balance before it ends") + " and get <b>" + lvPct() + "% cashback</b>." : "";
    var T = {
      calm: [dd(L) + " left", "Renew anytime", [until + " Renewing early is fine: the new time is added after it.", gain]],
      soon: [dd(L) + " left", "Renew before it ends", ["Your plan ends on <b>" + fmt(s.end_date) + "</b>. " + cost, gain]],
      today: ["Last day", "Your plan ends today", ["Renew to keep access without a break. " + cost, gain]],
      late: ["Expired " + dd(-L) + " ago", "Your plan has ended", ["Renew to get access back. " + cost]]
    }[tier];
    var label = "Pay online";
    var main = pl ? '<button type="button" class="ac-rp" data-renew="' + s.id + '"><span>' + label + "</span>" + ARW + "</button>" : '<a class="ac-rp" href="' + renewLink(s) + '"><span>' + label + "</span>" + ARW + "</a>";
    return '<div class="ac-rn t-' + tier + '"><div class="ac-rni"><span class="ac-rnt">' + T[0] + "</span><b>" + T[1] + "</b>" + T[2].filter(Boolean).map(function (x) { return "<small>" + x + "</small>"; }).join("") + '</div><div class="ac-rnb">' + main +
      '<a class="ac-rwa ac-rwb" target="_blank" rel="noopener" href="' + wa + '">' + WAI + "<span>Renew on WhatsApp</span></a></div></div>";
  }
  /* Payment due: subscriptions the customer got now and pays for later (set by StreamX support). */
  function renderDue(d) {
    var box = $("#dueBox"); if (!box) return;
    var ds = (d.subscriptions || []).filter(function (s) { return s.due; });
    if (!ds.length) { box.innerHTML = ""; return; }
    var today = d.today || "", tk = function (n) { return "\u09f3" + Math.round(n).toLocaleString("en-US"); }, tot = 0, MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var fd = function (iso) { var p = String(iso || "").split("-"); return p.length === 3 ? (+p[2]) + " " + MON[(+p[1]) - 1] + " " + p[0] : ""; };
    var rows = ds.map(function (s) {
      var a = Number(s.due.amount) || 0, by = s.due.by, dd = by && today ? Math.round((Date.parse(by + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 86400000) : null;
      tot += a;
      var st = dd == null ? "" : dd < 0 ? '<i class="late">Overdue by ' + (-dd) + (dd === -1 ? " day" : " days") + "</i>" : dd === 0 ? '<i class="soon">Due today</i>' : '<i>Pay by ' + fd(by) + "</i>";
      return '<div class="du-r"><div><b>' + esc(s.service) + (s.plan ? " \u00b7 " + esc(sxPn(s.plan)) : "") + "</b>" + st + '</div><strong>' + (a > 0 ? tk(a) : "Amount to confirm") + "</strong></div>";
    }).join("");
    var nm0 = (d.profile && d.profile.name) || "", what = ds.map(function (s) { return s.service; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(" + ");
    var pay = tot > 0 ? "/pay?amt=" + Math.round(tot) + "&for=" + encodeURIComponent(what) + (nm0 ? "&name=" + encodeURIComponent(nm0) : "") : "";
    var ids = ds.map(function (s) { return s.id; });
    box.innerHTML = '<section class="ac-due"><div class="du-h"><div><h2>Payment due</h2><p>You have access now. Please pay by the date shown so it keeps running without a break.</p></div>' + (tot > 0 && ds.length > 1 ? "<em>" + tk(tot) + "</em>" : "") + "</div>" + rows +
      (tot > 0 ? '<div class="du-p" id="duP" hidden><label for="duPh">Mobile number for the payment</label><input class="ac-in" id="duPh" inputmode="tel" placeholder="01XXXXXXXXX" autocomplete="tel"></div>' : "") +
      (tot > 0 ? '<div class="du-f"><button type="button" class="ac-btn ac-sm" id="duGo" aria-expanded="false">Pay ' + tk(tot) + '</button><span>Choose how you would like to pay.</span></div>' +
        '<div class="du-o" id="duO" hidden>' +
        '<button type="button" data-dpay="online"><b>Pay online</b><small>Card, bKash, Nagad and more. Confirmed instantly, and your due clears by itself.</small></button>' +
        '<button type="button" data-dpay="bal" hidden><b>Pay from balance</b><small id="duBal"></small></button>' +
        '<a href="' + pay + '"><b>Pay manually</b><small>Send the money by bKash, Nagad, Rocket or bank transfer. We mark it paid after we check it.</small></a></div>' : "") +
      '<p class="ac-msg" id="duM" role="status"></p></section>';
    box._due = { ids: ids, tot: tot, name: (d.profile && d.profile.name) || "", phone: (d.profile && d.profile.phone) || "" };
    if (tot > 0) {
      var tkn = ""; try { tkn = localStorage.getItem(KEY) || ""; } catch (e) {}
      fetch("/api/account?a=wallet", { headers: { Authorization: "Bearer " + tkn }, cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (w) {
        var b = box.querySelector('[data-dpay="bal"]'); if (b && w && w.enabled && Number(w.balance) >= tot) { var sb = box.querySelector("#duBal"); if (sb) sb.textContent = "Your balance is " + tk(w.balance) + ". Paid straight away."; b.hidden = false; }
      }).catch(function () {});
    }
  }
  document.addEventListener("click", function (e) {
    var go = e.target.closest && e.target.closest("#duGo");
    if (go) { var o = $("#duO"); o.hidden = !o.hidden; go.setAttribute("aria-expanded", String(!o.hidden)); return; }
    var bt = e.target.closest && e.target.closest("[data-dpay]"); if (!bt) return;
    var box = $("#dueBox"), D = box && box._due, M = $("#duM"); if (!D) return;
    var say = function (t, bad) { M.textContent = t || ""; M.className = "ac-msg" + (bad ? " err" : ""); };
    var ph = String(D.phone || "").replace(/[\s\-()]/g, ""), PH = /^(?:(?:\+?88)?01[3-9]\d{8}|\+[1-9]\d{7,14})$/;
    if (!PH.test(ph)) { var f = $("#duPh"); $("#duP").hidden = false; ph = f.value.replace(/[\s\-()]/g, ""); if (!PH.test(ph)) { say("Enter your mobile number (01XXXXXXXXX) to continue.", 1); f.focus(); return; } }
    var wal = bt.dataset.dpay === "bal", all = box.querySelectorAll("[data-dpay]"), old = bt.innerHTML; say(""); all.forEach(function (x) { x.disabled = true; }); bt.innerHTML = "<b>" + (wal ? "Paying\u2026" : "Opening payment\u2026") + "</b>";
    var tkn = ""; try { tkn = localStorage.getItem(KEY) || ""; } catch (x) {}
    fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + tkn }, body: JSON.stringify({ duepay: true, subs: D.ids, wallet: wal || undefined, name: D.name || "StreamX customer", phone: ph }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (o) { if (o.ok && o.j.redirectUrl) { location.href = o.j.redirectUrl; return; } all.forEach(function (x) { x.disabled = false; }); bt.innerHTML = old; say(o.j.error || "Could not start the payment. Please try again.", 1); })
      .catch(function () { all.forEach(function (x) { x.disabled = false; }); bt.innerHTML = old; say("Could not reach the server. Please try again.", 1); });
  });
  /* Family: a payer renews plans for members who accepted the link. The member decides which plans the payer can see ("hidden from family"); the owner's own list always shows everything. */
  var HID = [], HIDSRV = false, FAM = null, famAs = "both", famMsg = "", famMsgBad = false;
  var OPENS = {};   /* which plan cards the customer opened or closed (kept across repaints) */
  function cardOpen(s, i) { var k = hkey(s); if (Object.prototype.hasOwnProperty.call(OPENS, k)) return OPENS[k]; return (s._left <= 7 && s._left >= -3) || i === 0; }
  function tgl(on) { return '<button type="button" class="ac-tgl" aria-expanded="' + (on ? "true" : "false") + '" aria-label="Show or hide plan details"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>'; }
  function hkey(s) { return s.service + "|" + s.plan + (isGift(s) ? "|" + (s.order_ref || s.id) : ""); }
  function hidLocal() { try { var l = JSON.parse(localStorage.getItem("sx_hid") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function hidSaveLocal() { try { localStorage.setItem("sx_hid", JSON.stringify(HID.slice(-40))); } catch (e) {} }
  function hidSave(k, on) {
    var t = get(); hidSaveLocal();
    if (!HIDSRV || !t) return;
    api("hide", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify({ key: k, hide: on }) }).catch(function () { HIDSRV = false; });
  }
  var EYEP = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', EYEOFFP = '<path d="M3 3l18 18M10.6 6.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.7A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>';
  function famHasPayer() { return !!(FAM && FAM.payers && FAM.payers.some(function (x) { return x.status === "active"; })); }
  /* the "Shared with family / Hidden from family" switch on each plan card (only shown once someone is linked to pay for this account) */
  function hidSync() {
    var list = $("#list"); if (!list) return;
    list.classList.toggle("ac-famon", famHasPayer());
    list.querySelectorAll(".ac-sub-card[data-hk]").forEach(function (c) {
      var b = c.querySelector("[data-hide]"); if (!b) return;
      var h = HID.indexOf(c.getAttribute("data-hk")) >= 0;
      b.classList.toggle("is-hid", h); b.setAttribute("aria-pressed", String(!h));
      b.querySelector("svg").innerHTML = h ? EYEOFFP : EYEP; b.querySelector("span").textContent = h ? "Hidden from family" : "Shared with family";
    });
  }
  function famPost(body) {
    var t = get(); if (!t) return Promise.reject(new Error("Please sign in again."));
    return api("fam", { method: "POST", headers: { Authorization: "Bearer " + t, "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (j) { if (j && j.family) { FAM = j.family; if (DATA) DATA.family = j.family; } return j; });
  }
  var LEFT = function (n) { return n < 0 ? "Expired " + (-n) + (-n === 1 ? " day" : " days") + " ago" : n === 0 ? "Ends today" : n + (n === 1 ? " day" : " days") + " left"; };
  var DOTS = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>';
  function kebab(id, kind, email) { return '<span class="ac-fk"><button type="button" class="ac-fkb" data-fmenu="' + id + '" data-kind="' + kind + '" data-email="' + esc(email) + '" aria-haspopup="menu" aria-expanded="false" aria-label="More options">' + DOTS + "</button></span>"; }
  function famMenuClose() { document.querySelectorAll(".ac-fmenu").forEach(function (m) { var b = m.parentNode.querySelector("[data-fmenu]"); if (b) b.setAttribute("aria-expanded", "false"); m.remove(); }); }
  function famMenuOpen(b) {
    var was = b.getAttribute("aria-expanded") === "true"; famMenuClose(); if (was) return;
    var id = b.dataset.fmenu, kind = b.dataset.kind, it = [];
    if (kind === "member") it.push('<a role="menuitem" class="ac-fma" href="/gift/">Gift them a subscription</a>');
    if (kind === "payer") it.push('<button type="button" role="menuitem" data-fact="shared">Choose which plans they see</button>');
    if (kind === "pending") it.push('<button type="button" role="menuitem" data-fam="resend" data-id="' + id + '">Resend invite</button>');
    it.push('<button type="button" role="menuitem" data-fact="copy" data-email="' + esc(b.dataset.email) + '">Copy email</button>');
    it.push('<button type="button" role="menuitem" class="bad" data-fam="remove" data-id="' + id + '" data-confirm="1">' + (kind === "pending" ? "Cancel invite" : kind === "payer" ? "Remove their access" : "Remove link") + "</button>");
    var m = document.createElement("div"); m.className = "ac-fmenu"; m.setAttribute("role", "menu"); m.innerHTML = it.join(""); b.parentNode.appendChild(m); b.setAttribute("aria-expanded", "true");
    var f0 = m.querySelector("[role=menuitem]"); if (f0) f0.focus();   // keyboard users land on the first item
  }
  /* Red dot on the Family tab and a one-line nudge on Subscriptions while an invite is waiting */
  function famDot() {
    var n = FAM && FAM.incoming ? FAM.incoming.length : 0, t = $("#tabFam"), hint = $("#famHint");
    if (t) { t.hidden = !FAM; t.classList.toggle("ac-tdot", n > 0); }
    if (hint) hint.innerHTML = n ? '<button type="button" class="ac-fhint" data-gofam="1"><span class="ac-fhd"></span><span><b>' + (n === 1 ? esc(FAM.incoming[0].name) + " sent you a family invite" : n + " family invites are waiting") + '</b><small>Tap to review</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>' : "";
  }
  function goFam() { var b = document.querySelector('#tabs [data-tab="fam"]'); if (b) b.click(); }
  document.addEventListener("click", function (e) { if (e.target.closest("[data-gofam]")) goFam(); });
  function famPaint() {
    var box = $("#famBox"); if (!box) return;
    famDot();
    if (!FAM) { box.innerHTML = ""; return; }
    var today = (DATA && DATA.today) || "", hi = "", hm = "", hp = "";
    FAM.incoming.forEach(function (x) {
      hi += '<div class="ac-fr ac-finv"><span class="ac-fav2">' + esc((x.name || "?").charAt(0).toUpperCase()) + '</span><div class="ac-fw"><b>' + esc(x.name) + '</b><small>' + esc(x.email) + '</small><p>' + (x.role === "both" ? "wants you to be able to pay each other\u2019s renewals. You each choose which plans the other can see, never logins." : x.role === "payer" ? "wants to pay renewals for your plans. They will only see plan names and days left, never your logins. You choose which plans they see." : "offered to let you pay renewals for their plans.") + '</p></div><div class="ac-fb"><button type="button" class="ac-fbtn pri" data-fam="accept" data-id="' + x.id + '">Accept</button><button type="button" class="ac-fbtn" data-fam="remove" data-id="' + x.id + '">Decline</button></div></div>';
    });
    FAM.members.forEach(function (m) {
      if (m.status === "pending") { hm += '<div class="ac-fr"><span class="ac-fav2">' + esc((m.name || "?").charAt(0).toUpperCase()) + '</span><div class="ac-fw"><b>' + esc(m.name) + '</b><small>' + esc(m.email) + ' \u00b7 waiting for them to accept' + (m.both ? ' \u00b7 both ways' : '') + '</small></div>' + kebab(m.id, "pending", m.email) + '</div>'; return; }
      hm += '<div class="ac-fm"><div class="ac-fmh"><span class="ac-fav2">' + esc((m.name || "?").charAt(0).toUpperCase()) + '</span><div class="ac-fw"><b>' + esc(m.name) + '</b><small>You can renew their plans \u00b7 ' + esc(m.email) + '</small></div>' + kebab(m.id, "member", m.email) + '</div>';
      if (!m.plans.length) hm += '<p class="ac-fnone">No plans are shared with you right now.</p>';
      m.plans.forEach(function (p) {
        var L = days(today, p.end_date), due = L <= 7;
        hm += '<div class="ac-fp"><span class="ac-fpt">' + tile(p) + '</span><div class="ac-fw"><b>' + esc(p.service) + '</b><small>' + esc(sxPn(p.plan)) + '</small></div><div class="ac-fpr"><span class="ac-fst' + (L < 0 ? " late" : L <= 7 ? " soon" : "") + '">' + LEFT(L) + '</span>' + '<button type="button" class="ac-fbtn' + (due ? ' pri' : '') + '" data-frenew="' + m.id + ':' + p.id + '">Renew</button>' + '</div></div>';
      });
      hm += "</div>";
    });
    FAM.payers.forEach(function (x) {
      hp += '<div class="ac-fr"><span class="ac-fav2">' + esc((x.name || "?").charAt(0).toUpperCase()) + '</span><div class="ac-fw"><b>' + esc(x.name) + '</b><small>' + esc(x.email) + ' \u00b7 ' + (x.status === "pending" ? "waiting for them to accept" : "can renew your plans") + '</small></div>' + kebab(x.id, x.status === "pending" ? "pending" : "payer", x.email) + '</div>';
    });
    var HD = function (t) { return '<h3 class="ac-fh">' + t + "</h3>"; }, h = (hi ? HD("Invites for you") + hi : "") + (hm ? HD("People you pay for") + hm : "") + (hp ? HD("Who can pay for you") + hp : "");
    var open = box.querySelector("details") && box.querySelector("details").open;
    box.innerHTML = '<section class="ac-fam"><div class="ac-famh"><span class="ac-famic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><circle cx="17" cy="9.5" r="2.4"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15.5 14.2c2.6-.3 5.5 1.3 5.5 4.3"/></svg></span><div><b>Family</b><small>Pay renewals for someone you care about, or let them pay yours.</small></div></div>' + h +
      '<details class="ac-fadd"' + (open || (!h) ? " open" : "") + '><summary><span>Add a family member</span></summary><div class="ac-fform"><div class="ac-frow"><input id="famEm" type="email" inputmode="email" autocomplete="off" placeholder="Their email address" maxlength="100"><button type="button" class="ac-fbtn pri" id="famGo">Send invite</button></div><p class="ac-fmsg' + (famMsgBad ? " bad" : "") + '" id="famMsg" role="status">' + esc(famMsg) + '</p><p class="ac-fnote">They accept once, then you can each renew the other\u2019s plans. Only plan names and days left are shared, never logins, and either of you can hide a plan or remove the link at any time.</p></div></details></section>';
  }
  var famBusy = false;
  document.addEventListener("keydown", function (e) {
    var open = document.querySelector(".ac-fmenu"); if (!open) return;
    if (e.key === "Escape") { var tb = open.parentNode.querySelector("[data-fmenu]"); famMenuClose(); if (tb) tb.focus(); return; }   // focus goes back to the 3-dot button
    var k = e.key; if (k !== "ArrowDown" && k !== "ArrowUp" && k !== "Home" && k !== "End") return;
    var its = [].slice.call(open.querySelectorAll("[role=menuitem]")), i = its.indexOf(document.activeElement);
    e.preventDefault(); its[k === "Home" ? 0 : k === "End" ? its.length - 1 : (i + (k === "ArrowDown" ? 1 : -1) + its.length) % its.length].focus();
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-hide]");
    if (b) { var c = b.closest(".ac-sub-card"), k = c && c.getAttribute("data-hk"); if (!k) return; var i = HID.indexOf(k), on = i < 0; if (on) HID.push(k); else HID.splice(i, 1); hidSave(k, on); hidSync(); return; }
    var as = e.target.closest(".ac-fseg [data-as]"); if (as) { famAs = as.dataset.as; var em0 = $("#famEm"), v0 = em0 ? em0.value : ""; famPaint(); var em1 = $("#famEm"); if (em1) em1.value = v0; return; }
    var go = e.target.closest("#famGo");
    if (go && !famBusy) {
      var em = $("#famEm"), val = em ? em.value.trim() : ""; if (!val) { famMsg = "Enter their email address."; famMsgBad = true; var m0 = $("#famMsg"); if (m0) { m0.textContent = famMsg; m0.className = "ac-fmsg bad"; } return; }
      famBusy = true; go.disabled = true; go.textContent = "Sending\u2026";
      famPost({ op: "invite", email: val, as: famAs }).then(function () { famMsg = "Invite sent to " + val + "."; famMsgBad = false; }).catch(function (x) { famMsg = (x && x.message) || "Could not send the invite."; famMsgBad = true; }).then(function () { famBusy = false; famPaint(); hidSync(); });
      return;
    }
    var km = e.target.closest("[data-fmenu]"); if (km) { famMenuOpen(km); return; }
    var fa = e.target.closest("[data-fact]");
    if (fa) {
      if (fa.dataset.fact === "copy") { var tx = fa.dataset.email || ""; try { navigator.clipboard.writeText(tx).then(function () { fa.textContent = "Copied"; setTimeout(famMenuClose, 700); }, function () { famMenuClose(); }); } catch (x2) { famMenuClose(); } return; }
      if (fa.dataset.fact === "shared") { famMenuClose(); var sb = document.querySelector('#tabs [data-tab="subs"]'); if (sb) sb.click(); setTimeout(function () { var l = $("#list"); if (l) { l.scrollIntoView({ behavior: "smooth", block: "start" }); l.querySelectorAll(".ac-hide").forEach(function (h2) { h2.classList.add("ac-pulse"); setTimeout(function () { h2.classList.remove("ac-pulse"); }, 2200); }); } }, 80); return; }
    }
    var f = e.target.closest("[data-fam]");
    if (f && f.dataset.confirm && f.dataset.armed !== "1") { f.dataset.armed = "1"; f.textContent = "Tap again to confirm"; return; }
    if (!f && !e.target.closest(".ac-fmenu")) famMenuClose();
    if (f && !famBusy) { famBusy = true; f.disabled = true; famMenuClose(); famPost({ op: f.dataset.fam, id: +f.dataset.id }).then(function () { famMsg = f.dataset.fam === "resend" ? "Invite sent again." : ""; famMsgBad = false; }).catch(function (x) { famMsg = (x && x.message) || "Something went wrong."; famMsgBad = true; }).then(function () { famBusy = false; famPaint(); hidSync(); }); return; }
  });
  function renderCore(d) {
    if (!renderCore.pk) { renderCore.pk = 1; setTimeout(offerPk, 3500); }
    var ld2 = $("#ldr"); if (ld2) ld2.hidden = true;
    $("#login").hidden = true; $("#app").hidden = false; $("#who").textContent = d.email; var fw = $("#fwho"); if (fw) fw.textContent = d.email;
    var pf = d.profile || {}, nm = pf.name || "", av = $("#av"); av.innerHTML = ""; try { if (pf.name) localStorage.setItem("sx_nm", pf.name); if (pf.picture) localStorage.setItem("sx_av", JSON.stringify({ p: pf.picture })); else localStorage.removeItem("sx_av"); } catch (e) {}
    if (pf.picture) { var im = new Image(); im.alt = ""; im.referrerPolicy = "no-referrer"; im.onerror = function () { av.textContent = (nm || d.email)[0].toUpperCase(); }; im.src = pf.picture; av.appendChild(im); } else av.textContent = (nm || d.email)[0].toUpperCase();
    $("#gr").textContent = greet(); $("#hi").textContent = nm || d.email.split("@")[0];
    var pe = $("#pedit"), pe2 = $("#pedit2"); if (pe) pe.hidden = pf.editable === false; if (pe2) pe2.hidden = pf.editable === false; var pvEl = $("#pv"); pvEl.hidden = !pf.provider; pvEl.textContent = ""; if (pf.provider) pvEl.textContent = "Signed in with " + (NM[pf.provider] || pf.provider); var fpv = $("#fpv"); if (fpv) { fpv.hidden = !pf.provider; fpv.textContent = pf.provider ? "Signed in with " + (NM[pf.provider] || pf.provider) : ""; } var lvEl = $("#lvl"); if (lvEl) { var lv = d.level; lvEl.hidden = !(lv && lv.name); if (lv && lv.name) { lvEl.setAttribute("data-k", lv.key || ""); lvEl.textContent = lv.name + " member \u00b7 " + lv.pct + "% cashback";  var lp = $("#lvp"); if (lp) { var nx = lv && lv.next; lp.hidden = !(lv && lv.name && nx && nx.min > 0); if (nx && nx.min > 0) { var pr = Math.max(0, Math.min(100, Math.round(((lv.spend || 0) / nx.min) * 100))); lp.querySelector("i").style.width = pr + "%"; lp.querySelector("span").textContent = taka(nx.need) + " more to reach " + nx.name + " \u00b7 " + nx.pct + "% cashback"; } else if (lv && lv.name) { lp.hidden = true; } } } }
    try { localStorage.setItem("sx_me", JSON.stringify({ n: pf.name || "", e: d.email, today: d.today, subs: (d.subscriptions || []).map(function (x) { return x.end_date; }), sv: (d.subscriptions || []).map(function (x) { return { i: x.id, s: x.service, e: x.end_date }; }) })); } catch (e) {}
    /* A renewal is its own record that starts the day the earlier one ends: show one plan (the latest period), like the admin does, so the old period is never counted or listed as a second plan. */
    (function () {
      var all = d.subscriptions || [], d10 = function (v) { return String(v || "").slice(0, 10); };
      d.subscriptions = all.filter(function (r) { return !all.some(function (o) { return o !== r && o.service === r.service && d10(o.start_date) && d10(o.start_date) === d10(r.end_date) && d10(o.end_date) > d10(r.end_date); }); });
    })();
    HIDSRV = d.hidden_ok === true; HID = HIDSRV ? (d.hidden || []).slice() : hidLocal(); FAM = d.family || null;
    DATA = d; var today = d.today, rows = d.subscriptions.map(function (s) { s._left = days(today, s.end_date); return s; });
    var live = groupRows(rows.filter(function (s) { return s._left >= 0; }).sort(function (a, b) { return a._left - b._left; }));
    var GRACE = 7; /* expired plans stay renewable for 7 days, then move to the history archive */
    var gone = groupRows(rows.filter(function (s) { return s._left < 0 && s._left >= -GRACE; }).sort(function (a, b) { return b._left - a._left; }));
    var arch = groupRows(rows.filter(function (s) { return s._left < -GRACE; }).sort(function (a, b) { return b._left - a._left; }));
    $("#sub").textContent = live.length ? live.length + " active " + (live.length === 1 ? "subscription" : "subscriptions") + ". Expiry dates are in Bangladesh time." : "You have no active subscription right now.";
    /* Reseller account: renewals use the price each plan was sold at, and support is on the reseller WhatsApp line. */
    WA = d.reseller ? RWA : "8801312850241";
    var rb = $("#rsbanner"); if (!rb && d.reseller && $("#list")) { rb = document.createElement("div"); rb.id = "rsbanner"; rb.className = "ac-note"; rb.style.cssText = "margin:0 0 14px;padding:12px 14px;border:1px solid var(--line,#2a2f4a);border-radius:12px;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:space-between"; $("#list").parentNode.insertBefore(rb, $("#list")); }
    if (rb) { rb.hidden = !d.reseller; rb.innerHTML = '<span><b>Reseller account.</b> Renewals use the price you were sold at. Pay from your balance or online.</span><a class="ac-rwa" target="_blank" rel="noopener" href="https://wa.me/' + RWA + '"><span>WhatsApp 01956476739</span></a>'; }
    var sl = $("#subl"); if (sl) sl.textContent = $("#sub").textContent;
    try { var act = rows.filter(function (s) { return s._left >= 0; }), nx = act.length ? Math.min.apply(null, act.map(function (s) { return s._left; })) : null; document.dispatchEvent(new CustomEvent("ac:data", { detail: { live: live.length, next: nx, hasOrders: (d.orders || []).length } })); } catch (e) {}
    PENDING = []; paintLater = null; ANN = Array.isArray(d.notices) ? d.notices : [];
    var idx = 0, html;
    if (!rows.length) html = '<div class="ac-card ac-empty">Welcome to StreamX. You have no subscriptions yet.<br><small class="ac-empty-s">Netflix, Spotify, YouTube Premium, ChatGPT and more, at fixed prices in BDT.</small><br><a class="ac-btn ac-sm" style="margin-top:14px" href="/#pricing">Browse plans</a></div>';
    else html = live.concat(gone).map(function (s) {
      var secH = function (t, n) { return '<h3 class="ac-sech"><span>' + t + '</span><em>' + n + '</em></h3>'; }, pre = idx === 0 && live.length ? secH("Active", live.length) : idx === live.length && gone.length ? secH("Expired", gone.length) : "";
      var st = s._left < 0 ? ["Expired", "#ef4444"] : s._left <= 7 ? ["Expires soon", "#f59e0b"] : ["Active", "#22c55e"];
      var total = Math.max(1, days(s.start_date, s.end_date)), left = Math.min(100, Math.max(0, Math.round(s._left / total * 100)));
      var L = s._left, big = L < 0 ? "Ended" : L === 0 ? "Today" : String(L), small = L < 0 ? (-L) + "d ago" : L === 0 ? "last day" : (L === 1 ? "day left" : "days left");
      var msg = "Hi StreamX! I want to renew my " + s.service + " (" + s.plan + "), " + (s._left < 0 ? "expired on " : "expires on ") + fmt(s.end_date) + ". My email: " + d.email;
      var nt = s._left >= 0 ? noticeOf(s) : null;
      if (nt) PENDING.push({ name: s.service, tile: tile(s), lines: nt.lines, at: nt.at, ids: s.members.map(function (m) { return m.id; }) });
      var ring = '<div class="ac-ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="bg" cx="32" cy="32" r="27"/><circle class="fg" cx="32" cy="32" r="27" data-p="' + left + '"/></svg><div class="ac-left"><b' + (L > 0 ? ' data-n="' + L + '"' : "") + ">" + esc(big) + "</b><small>" + esc(small) + "</small></div></div>";
      var calmRn = s._left > 7 && !isGift(s);
      var ref = s.order_ref ? "#" + esc(String(s.order_ref).slice(-8).toUpperCase()) : "#" + s.id;
      return pre + '<article class="ac-sub-card ac-v3' + (s._left < 0 ? " is-off" : "") + (cardOpen(s, idx) ? " is-open" : "") + '" data-hk="' + esc(hkey(s)) + '" style="--st:' + st[1] + ';--i:' + (idx++) + '"><div class="ac-hd">' + tile(s) +
        '<div class="ac-id"><div class="ac-name">' + esc(s.service) + '<span class="ac-chip">' + st[0] + '</span></div><div class="ac-plan">' + esc(sxPn(s.plan)) + '</div>' + '</div>' + ring + tgl(cardOpen(s, idx)) + '</div><div class="ac-more">' +
        (calmRn ? "" : renewBar(s, msg)) +
        '<div class="ac-m3"><span>Started<b>' + fmt(s.start_date) + '</b></span><span>Expires<b>' + fmt(s.end_date) + '</b></span><span>Order<b>' + ref + '</b></span></div>' +
        (s._left >= 0 ? loginBox(s) + (calmRn ? renewBar(s, msg) : "") + helpBox(s) : "") + (s._left >= 0 && !isGift(s) ? '<button type="button" class="ac-hide" data-hide="1" aria-pressed="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+EYEP+'</svg><span>Shared with family</span></button>' : "") + '</div></article>';
    }).join("");
    if (rows.length) html = groupBanner() + html;
    if (arch.length) html = (html || "") + '<details class="ac-arch"><summary><span class="ac-archi">' + ic('<path d="M4 7h16M5 7v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7M9 11h6M6 4h12l1 3H5z"/>') + '</span><span class="ac-archt"><b>Subscription history</b><small>Past plans, kept for your records</small></span><em>' + arch.length + '</em><svg class="ac-archc" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></summary><ul class="ac-archl">' +
      arch.map(function (s) {
        var ag = -s._left, ref = s.order_ref ? "Order #" + esc(String(s.order_ref).slice(-8).toUpperCase()) : "";
        return '<li>' + tile(s) + '<div class="ac-archn"><b>' + esc(SN(s.service)) + '</b><small>' + esc(sxPn(s.plan)) + (ref ? " · " + ref : "") + '</small></div><div class="ac-archd"><span>Ended ' + fmt(s.end_date) + '</span><small>' + (ag >= 60 ? Math.floor(ag / 30) + " months ago" : ag + " days ago") + "</small></div></li>";
      }).join("") + "</ul></details>";
    if (!html) html = '<div class="ac-card ac-empty">Welcome to StreamX. You have no subscriptions yet.<br><small class="ac-empty-s">Netflix, Spotify, YouTube Premium, ChatGPT and more, at fixed prices in BDT.</small><br><a class="ac-btn ac-sm" style="margin-top:14px" href="/#pricing">Browse plans</a></div>';
    var paint = function () { renderOrders(d.orders || [], d.plan_changes || []); $("#list").innerHTML = html; hidSync(); famPaint(); renderDue(d); animateIn(); };
    setBell();
    if (PENDING.length) { $("#list").innerHTML = ""; $("#hist").hidden = true; paintLater = paint; openNotice(); } else paint();
  }

  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function animateIn() {
    var rings = document.querySelectorAll(".ac-ring .fg"), bars = document.querySelectorAll(".ac-track i"), nums = document.querySelectorAll(".ac-left b[data-n]");
    requestAnimationFrame(function () { requestAnimationFrame(function () { bars.forEach(function (i) { i.style.width = i.dataset.p + "%"; }); rings.forEach(function (c) { c.style.strokeDashoffset = 169.6 * (1 - c.dataset.p / 100); }); }); });
    if (calm) return;
    nums.forEach(function (b) {
      var to = parseInt(b.dataset.n, 10); if (!(to > 0)) return;
      var t0 = performance.now(), dur = 900 + Math.min(600, to);
      (function step(t) { var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); b.textContent = Math.round(to * e); if (k < 1) requestAnimationFrame(step); })(t0);
    });
  }
  function copyText(txt) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(txt);
    return new Promise(function (ok, no) { try { var t = document.createElement("textarea"); t.value = txt; t.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(t); t.select(); document.execCommand("copy") ? ok() : no(); t.remove(); } catch (e) { no(e); } });
  }
  function subById(id) { return DATA && DATA.subscriptions.filter(function (x) { return String(x.id) === String(id); })[0]; }
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-copy]"), v = e.target.closest("[data-eye]");
    if (c) {
      var s = subById(c.dataset.sid), lg = s && s.login; if (!lg) return;
      var map = { p: lg.password, f: lg.profile, n: lg.pin, e: lg.email, e0: lg.email || localPh(lg.phone) || (DATA && DATA.email), t: localPh(lg.phone), m: lg.family, g: lg.gift && lg.gift.code };
      var tip = function (msg, bad) { var t = document.createElement("i"); t.className = "ac-tip" + (bad ? " bad" : ""); t.innerHTML = (bad ? "" : CHECK) + "<span>" + msg + "</span>"; c.appendChild(t); setTimeout(function () { t.remove(); }, 1700); };
      copyText(map[c.dataset.copy] || "").then(function () {
        c.classList.remove("ok"); void c.offsetWidth; c.classList.add("ok"); c.setAttribute("aria-label", "Copied"); tip("Copied to clipboard"); clearTimeout(c._t);
        c._t = setTimeout(function () { c.classList.remove("ok"); c.setAttribute("aria-label", "Copy"); }, 1800);
      }).catch(function () { tip("Press Ctrl+C to copy", true); });
    }
    if (v) {
      var s2 = subById(v.dataset.eye), k = v.dataset.k, el = document.querySelector('[data-sv="' + v.dataset.eye + ":" + k + '"]'); if (!s2 || !el) return;
      var l2 = s2.login, val = k === "pin" ? l2.pin : k === "gift" ? l2.gift.code : l2.password, show = !el.classList.contains("shown");
      el.classList.toggle("shown", show); el.textContent = show ? val : el.dataset.mask; v.classList.toggle("on", show); v.setAttribute("aria-label", show ? "Hide" : "Show");
    }
  });

  function renderOrders(os, pcs) {
    pcs = pcs || []; var box = $("#hist"); box.hidden = !os.length && !pcs.length; if (box.hidden) return;
    window.sxOrders = os; window.sxWho = { name: (DATA && DATA.profile && DATA.profile.name) || "", email: (DATA && DATA.email) || "", phone: (DATA && DATA.profile && DATA.profile.phone) || "" };
    $("#hn").textContent = "· " + os.length + (os.length === 1 ? " purchase" : " purchases") + (pcs.length ? " · " + pcs.length + (pcs.length === 1 ? " plan change" : " plan changes") : "");
    var dt = function (iso) { return fmt(new Date(Date.parse(iso) + 6 * 3600000).toISOString().slice(0, 10)); };
    var pcHtml = function (c) {
      return '<article class="ac-ord ac-och"><div class="ac-oh"><div><b>Plan change</b><small>' + dt(c.at) + ' \u00b7 ' + esc(c.service) + '</small></div><span class="ac-os ok">Changed</span></div>' +
        '<div class="ac-chg"><span>' + esc(c.from) + '</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg><b>' + esc(c.to) + '</b></div>' +
        '<div class="ac-of"><span>' + (c.paid ? "Extra paid for the change" : "No extra payment") + '</span>' + (c.paid ? "<b>" + taka(c.paid) + "</b>" : "") + '</div></article>';
    };
    var items = os.map(function (o, oi) { return { t: Date.parse(o.date) || 0, o: o, oi: oi }; }).concat(pcs.map(function (c) { return { t: Date.parse(c.at) || 0, c: c }; })).sort(function (a, b) { return b.t - a.t; });
    $("#orders").innerHTML = items.map(function (it) { if (it.c) return pcHtml(it.c); var o = it.o, oi = it.oi; return orderHtml(o, oi); }).join("");
    function orderHtml(o, oi) {
      var off = o.kind === "offline", ok = o.delivery === "delivered", rf = o.delivery === "refunded", priced = o.lines.length && o.lines.every(function (l) { return l.price > 0; }),
        tot = o.lines.reduce(function (t, l) { return t + (l.price > 0 ? l.price * (l.q || 1) : 0); }, 0);
      if (!off && !priced) tot = 0;
      var foot = off ? [o.pay_method ? "Paid with " + esc(o.pay_method) : "", o.txn_id ? "Transaction " + esc(o.txn_id) : "", o.end ? "Valid until " + fmt(o.end) : ""].filter(Boolean).join(" · ") || "Added by StreamX"
        : (ok && o.delivered_at ? (os.some(function (x) { return x !== o && (Date.parse(x.date) || 0) < (Date.parse(o.date) || 0) && (x.lines || []).some(function (l) { return (o.lines || []).some(function (m) { return m.name === l.name; }); }); }) ? "Renewed " : "Delivered ") + dt(o.delivered_at) : rf ? "Refunded to your payment method" : "We deliver to your email and WhatsApp");
      return '<article class="ac-ord"><div class="ac-oh"><div><b>' + (off ? "Purchase" : "Order") + " #" + esc(String(o.id).slice(-8).toUpperCase()) + '</b><small>' + dt(o.date) + (off ? (o.channel ? " · via " + esc(o.channel) : "") : " · Online") + '</small></div><span class="ac-os ' + (ok ? "ok" : rf ? "rf" : "wait") + '">' + (off ? "Completed" : ok ? "Delivered" : rf ? "Refunded" : "Processing") + '</span></div>' +
        '<ul class="ac-ol">' + o.lines.map(function (l) { return "<li><span>" + esc(SN(l.name)) + (l.plan ? "<small>" + esc(sxPn(l.plan)) + "</small>" : "") + '</span><em>×' + (l.q || 1) + "</em>" + (l.price > 0 ? "<b>" + taka(l.price * (l.q || 1)) + (l.usdt ? " <small>(" + l.usdt + ' USDT)</small>' : "") + "</b>" : "") + "</li>"; }).join("") + "</ul>" +
        (!off && !ok && !rf ? '<div class="ac-eta"><span class="ac-eta-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><div><b>Delivery in 30 minutes to 3 hours</b><p>Most accounts arrive within 30 minutes and some take up to 3 hours. We email you the moment it is ready.</p><p class="ac-eta-c">Do not want this subscription? <a target="_blank" rel="noopener" href="https://wa.me/' + WA + '?text=' + encodeURIComponent("Hi StreamX! I want to cancel my order #" + String(o.id).slice(-8).toUpperCase() + " before it is delivered.") + '">Request cancellation</a> <small>(charges may apply)</small></p></div></div>' : "") +
        '<div class="ac-of"><span>' + foot + "</span>" + (tot ? "<b>Total " + taka(tot) + "</b>" : "") + "</div>" +
        '<div class="ac-rcw"><button type="button" class="ac-rc" data-rv="' + oi + '" aria-label="View receipt"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><span>View receipt</span></button><button type="button" class="ac-rc" data-rc="' + oi + '" aria-label="Download receipt"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M5 21h14"/></svg><span>Download receipt</span></button></div></article>';
    }
  }

  /* The home page fetches the account data in the background (on idle and when the account icon is touched), so it is often ready here. */
  function takePre(t) { try { var j = JSON.parse(sessionStorage.getItem("sx_acc_pre") || "null"); sessionStorage.removeItem("sx_acc_pre"); if (j && j.t === t && Date.now() - j.at < 90000) return j.d; } catch (e) {} return null; }
  function load() {
    var t = get(); if (!t) return showLogin();
    var pre = takePre(t); if (pre) { render(pre); return; }
    var fail = function (e) { if (e.status === 401) { set(null); showLogin("Your session ended. Please sign in again."); } else { showLogin(e.message); } };
    var early = window.__acc; window.__acc = null;   // the request the page started before this script had loaded
    var slow = function () { api("me", { headers: { Authorization: "Bearer " + t } }).then(render).catch(fail); };
    if (early && early.t === t) early.p.then(function (r) {
      if (!r) return slow();
      if (r.ok) return render(r.j);
      var e = new Error((r.j && r.j.error) || "Error"); e.status = r.status; fail(e);
    }); else slow();
  }

  var curEmail = "", lockT = null;
  var post = function (a, o) { return api(a, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o) }); };
  var resends = 0;
  function resendLock(sec) {
    var r = $("#cr"); r.disabled = true; r.classList.remove("ac-busy"); var n = sec; clearInterval(lockT); r.textContent = "Resend in " + n + "s";
    lockT = setInterval(function () { n--; if (n <= 0) { clearInterval(lockT); r.disabled = false; r.textContent = "Resend code"; } else r.textContent = "Resend in " + n + "s"; }, 1000);
  }
  function sendCode(em, quiet) {
    var m = $("#lm"), b = $("#lb"), r = $("#cr"); b.disabled = true; m.className = "ac-msg"; m.textContent = "";
    if (quiet) { clearInterval(lockT); r.disabled = true; r.classList.add("ac-busy"); r.textContent = "Sending\u2026"; $("#cm").textContent = ""; }
    else { resends = 0; $("#crh").hidden = true; }
    return post("login", { email: em }).then(function (j) {
      var wait = j && j.wait > 0 ? Math.ceil(j.wait) : 0;
      curEmail = em; $("#lf").hidden = true; $("#pwf").hidden = true; $("#cf").hidden = false; $("#cd").value = ""; if (!quiet) $("#cm").textContent = "";
      $("#cs").textContent = wait ? "We sent a code to " + em + " a moment ago. Please use that one, or request a new one in " + wait + " seconds. Check spam too." : "A 6-digit code is on its way to " + em + ". Check spam too.";
      if (wait) { $("#cm").className = "ac-msg"; $("#cm").textContent = quiet ? "A code was sent just now. Please wait " + wait + " seconds before asking for another." : ""; resendLock(wait); setTimeout(function () { $("#cd").focus(); }, 50); return; }
      if (quiet) { resends++; $("#crh").hidden = false; $("#crw").href = "https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX, I can't get my sign-in code for " + em + "."); }
      resendLock(60); setTimeout(function () { $("#cd").focus(); }, 50);
    }).catch(function (er) {
      (quiet ? $("#cm") : m).className = "ac-msg"; (quiet ? $("#cm") : m).textContent = er.message;
      if (quiet) { r.classList.remove("ac-busy"); r.disabled = false; r.textContent = "Resend code"; }
    }).then(function () { b.disabled = false; });
  }
  $("#lf").addEventListener("submit", function (e) {
    e.preventDefault();
    var em = $("#em").value.trim(), m = $("#lm");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { m.className = "ac-msg"; m.textContent = "Please enter a valid email address."; return; }
    sendCode(em, false);
  });
  $("#cd").addEventListener("input", function () { this.value = this.value.replace(/\D/g, "").slice(0, 6); if (this.value.length === 6) $("#cf").requestSubmit ? $("#cf").requestSubmit() : $("#cb").click(); });
  $("#cf").addEventListener("submit", function (e) {
    e.preventDefault();
    var code = $("#cd").value, m = $("#cm"), b = $("#cb");
    if (code.length !== 6) { m.className = "ac-msg"; m.textContent = "Enter the 6-digit code from your email."; return; }
    b.disabled = true; m.className = "ac-msg"; m.textContent = "";
    post("code", { email: curEmail, code: code })
      .then(function (j) { set(j.session); $("#cf").hidden = true; $("#lf").hidden = false; load(); })
      .catch(function (er) { m.textContent = er.message; $("#cd").select(); })
      .then(function () { b.disabled = false; });
  });
  $("#cr").addEventListener("click", function () { sendCode(curEmail, true).then(function () { var m = $("#cm"); if (!m.textContent) { m.className = "ac-msg ok"; m.textContent = "A new code was sent to " + curEmail + ". The old one no longer works."; } }); });
  $("#cx").addEventListener("click", function () { $("#cf").hidden = true; $("#lf").hidden = false; $("#em").focus(); });
  $("#out").addEventListener("click", function () { set(null); showLogin(); });
  /* Account menu (3 dots in the header): edit profile, billing, family, gift, help, sign out */
  (function () {
    var ub = $("#acm"), um = $("#umenu"); if (!ub || !um) return;
    var help = $("#umHelp"); if (help && typeof WA !== "undefined") help.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX, I need help with my account.");
    function items() { return [].slice.call(um.querySelectorAll("[role=menuitem]")).filter(function (x) { return !x.hidden && x.getClientRects().length; }); }
    function close(refocus) { if (um.hidden) return; um.hidden = true; ub.setAttribute("aria-expanded", "false"); if (refocus) ub.focus(); }
    function open() {
      um.querySelectorAll("[data-go]").forEach(function (x) { var t = document.querySelector('#tabs [data-tab="' + x.dataset.go + '"]'); x.hidden = !t || t.hidden; });
      um.hidden = false; ub.setAttribute("aria-expanded", "true");
      var r = ub.getBoundingClientRect(), w = um.offsetWidth;
      um.style.top = Math.round(r.bottom + 8) + "px"; um.style.left = Math.round(Math.max(8, Math.min(innerWidth - w - 8, r.right - w))) + "px";
      var f = items()[0]; if (f) f.focus();
    }
    ub.addEventListener("click", function (e) { e.stopPropagation(); if (um.hidden) open(); else close(); });
    um.addEventListener("click", function (e) {
      var it = e.target.closest("[role=menuitem]"); if (!it) return;
      var g = it.dataset.go; close();
      if (g) { var t = document.querySelector('#tabs [data-tab="' + g + '"]'); if (t) { t.click(); try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (x) {} } }
    });
    document.addEventListener("click", function (e) { if (!um.hidden && !um.contains(e.target) && e.target !== ub && !ub.contains(e.target)) close(); });
    addEventListener("resize", function () { close(); }); addEventListener("scroll", function () { close(); }, { passive: true });
    document.addEventListener("keydown", function (e) {
      if (um.hidden) return;
      if (e.key === "Escape") { e.preventDefault(); close(true); return; }
      if (e.key === "Tab") { close(); return; }
      var k = e.key; if (k !== "ArrowDown" && k !== "ArrowUp" && k !== "Home" && k !== "End") return;
      var its = items(), i = its.indexOf(document.activeElement); e.preventDefault();
      its[k === "Home" ? 0 : k === "End" ? its.length - 1 : (i + (k === "ArrowDown" ? 1 : -1) + its.length) % its.length].focus();
    });
  })();


  /* Password sign-in (optional): shown instead of the email-code form; the last way used on this device is remembered. */
  function lastMode() { try { return localStorage.getItem("sx_lm") || ""; } catch (e) { return ""; } }
  function setMode(v) { try { localStorage.setItem("sx_lm", v); } catch (e) {} }
  function pwMode(on) {
    $("#lf").hidden = !!on; $("#pwf").hidden = !on;
    if (on) { var e = $("#em").value.trim(); if (e && !$("#pwem").value) $("#pwem").value = e; $("#pwm").textContent = ""; }
  }
  $("#pwgo").addEventListener("click", function () { setMode("pw"); pwMode(true); setTimeout(function () { $($("#pwem").value ? "#pwpw" : "#pwem").focus(); }, 30); });
  $("#pwsh").addEventListener("click", function () { var i = $("#pwpw"), show = i.type === "password"; i.type = show ? "text" : "password"; this.textContent = show ? "Hide" : "Show"; this.setAttribute("aria-label", show ? "Hide password" : "Show password"); });
  $("#pwf").addEventListener("submit", function (e) {
    e.preventDefault();
    var em = $("#pwem").value.trim(), pw = $("#pwpw").value, m = $("#pwm"), b = $("#pwb");
    m.className = "ac-msg";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { m.textContent = "Please enter a valid email address."; $("#pwem").focus(); return; }
    if (!pw) { m.textContent = "Please enter your password."; $("#pwpw").focus(); return; }
    b.disabled = true; b.textContent = "Signing in\u2026"; m.textContent = "";
    post("pw-login", { email: em, password: pw })
      .then(function (j) { setMode("pw"); $("#pwpw").value = ""; set(j.session); load(); })
      .catch(function (er) { m.textContent = er.message; $("#pwpw").select(); })
      .then(function () { b.disabled = false; b.textContent = "Sign in"; });
  });
  $("#pwx").addEventListener("click", function () { setMode("code"); var e = $("#pwem").value.trim(); if (e) $("#em").value = e; pwMode(false); $("#em").focus(); });
  $("#pwfg").addEventListener("click", function () {
    var em = $("#pwem").value.trim(), m = $("#pwm"); m.className = "ac-msg";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) { m.textContent = "Enter your email above first, then tap this again."; $("#pwem").focus(); return; }
    $("#em").value = em; $("#lm").textContent = "";
    sendCode(em, false).then(function () { if ($("#cf").hidden) m.textContent = $("#lm").textContent; else { $("#cs").textContent += " After you sign in, open Edit profile to set a new password."; } });
  });

  /* Edit profile: display name and a small profile photo, saved to the customer's account. */
  var pm = $("#pm"), pPic = null, setup = false, phoneMode = false, needName = false; // pPic: undefined = keep, "" = remove, data URL = new photo
  function paint(el, pic, nm) { el.innerHTML = ""; if (pic) { var im = new Image(); im.alt = ""; im.referrerPolicy = "no-referrer"; im.src = pic; el.appendChild(im); } else el.textContent = ((nm || (DATA && DATA.email) || "?")[0] || "?").toUpperCase(); }
  /* Country-code picker for the mobile number */
  var CCS = [["bd","Bangladesh","880"],["ca","Canada","1"],["cn","China","86"],["cy","Cyprus","357"],["dk","Denmark","45"],["fi","Finland","358"],["fr","France","33"],["de","Germany","49"],["hu","Hungary","36"],["in","India","91"],["it","Italy","39"],["kw","Kuwait","965"],["my","Malaysia","60"],["mv","Maldives","960"],["np","Nepal","977"],["om","Oman","968"],["pk","Pakistan","92"],["qa","Qatar","974"],["sa","Saudi Arabia","966"],["sg","Singapore","65"],["kr","South Korea","82"],["es","Spain","34"],["se","Sweden","46"],["ch","Switzerland","41"],["th","Thailand","66"],["ae","United Arab Emirates","971"],["gb","United Kingdom","44"],["us","United States","1"]];
  var CC_PRI = { "1": "us", "7": "ru", "44": "gb", "262": "re" }; /* which country wins when a dial code is shared */
  var ppIso = "bd";
  /* Pre-select the visitor's country: Vercel's IP country first, then the browser language, else Bangladesh. */
  function geoIso() { var g = (DATA && DATA.geo) || "", m = /[-_]([A-Za-z]{2})\b/.exec(navigator.language || ""); [g, m && m[1].toLowerCase()].forEach(function (c) { if (c && !geoIso.r && CCS.some(function (x) { return x[0] === c; })) geoIso.r = c; }); return geoIso.r || "bd"; }
  function ppSet(iso) { var c = CCS.filter(function (x) { return x[0] === iso; })[0] || CCS.filter(function (x) { return x[0] === "bd"; })[0]; ppIso = c[0]; $("#ppf").innerHTML = flagImg(c[0]); $("#ppd").textContent = "+" + c[2]; var f = $("#ppf"); f.classList.remove("pop"); void f.offsetWidth; f.classList.add("pop"); }
  function ppList(q) { q = (q || "").toLowerCase().replace(/^\+/, ""); var h = ""; CCS.forEach(function (c, i) { if (q && c[1].toLowerCase().indexOf(q) < 0 && c[2].indexOf(q) !== 0 && c[0] !== q) return; h += '<li role="option" data-c="' + c[0] + '" aria-selected="' + (c[0] === ppIso) + '" style="--i:' + Math.min(i, 12) + '">' + flagImg(c[0]) + '<span>' + esc(c[1]) + '</span><em>+' + c[2] + '</em></li>'; }); $("#ppl").innerHTML = h || '<li class="none">No match</li>'; }
  function ppOpen(on) { var m = $("#ppm"); if (on) { ppList(""); $("#pps").value = ""; m.hidden = false; requestAnimationFrame(function () { m.classList.add("on"); var sel = $("#ppl").querySelector("[aria-selected=true]"), ul = $("#ppl"); if (sel) ul.scrollTop = Math.max(0, sel.getBoundingClientRect().top - ul.getBoundingClientRect().top + ul.scrollTop - 70); try { m.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {} }); setTimeout(function () { try { $("#pps").focus({ preventScroll: true }); } catch (e) { $("#pps").focus(); } }, 60); } else { m.classList.remove("on"); setTimeout(function () { if (!m.classList.contains("on")) m.hidden = true; }, 180); } $("#ppc").setAttribute("aria-expanded", on ? "true" : "false"); }
  function ppFill(phone) { phone = String(phone || "").replace(/[\s\-()]/g, ""); if (!phone) { ppSet(geoIso()); $("#pphone").value = ""; return; } if (phone.charAt(0) === "+") { var d = phone.slice(1), best = null; CCS.forEach(function (c) { if (d.indexOf(c[2]) === 0 && (!best || c[2].length > best[2].length || (c[2].length === best[2].length && CC_PRI[c[2]] === c[0]))) best = c; }); if (best) { ppSet(best[0]); $("#pphone").value = d.slice(best[2].length); return; } } ppSet("bd"); $("#pphone").value = phone.replace(/^(?:\+?880|0)/, ""); }
  function ppValue() { var n = $("#pphone").value.replace(/\D/g, ""); if (!n) return { v: "" }; var c = CCS.filter(function (x) { return x[0] === ppIso; })[0]; if (ppIso === "bd") { n = n.replace(/^(?:880|0)/, ""); return /^1[3-9]\d{8}$/.test(n) ? { v: "0" + n } : { err: "Enter a valid Bangladesh mobile number, for example 01712345678." }; } n = n.replace(/^0+/, ""); return n.length >= 6 && n.length + c[2].length <= 15 ? { v: "+" + c[2] + n } : { err: "That mobile number does not look right for " + c[1] + "." }; }
  $("#ppc").addEventListener("click", function () { ppOpen($("#ppm").hidden || !$("#ppm").classList.contains("on")); });
  $("#pps").addEventListener("input", function () { ppList(this.value); });
  $("#ppl").addEventListener("click", function (e) { var li = e.target.closest("li[data-c]"); if (!li) return; ppSet(li.dataset.c); ppOpen(false); $("#pphone").focus(); });
  document.addEventListener("click", function (e) { if (!$("#ppm").hidden && !e.target.closest(".pp-w")) ppOpen(false); });
  $("#pm").addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("#ppm").hidden) { e.stopPropagation(); ppOpen(false); } }, true);
  var SNZ = "sx_pf_snooze";
  function waAsked() { try { return localStorage.getItem("sx_wa_asked") === "1"; } catch (e) { return false; } }
  function snooze() { try { localStorage.setItem(SNZ, String(Date.now() + 86400000)); } catch (e) {} }
  function snoozed() { try { return Number(localStorage.getItem(SNZ) || 0) > Date.now(); } catch (e) { return false; } }
  /* Preferred chat channel: one of three pills; tapping the selected one again clears it */
  var chSel = "";
  function chPick(v) { chSel = v || ""; document.querySelectorAll("#pch [data-c]").forEach(function (b) { var on = b.dataset.c === chSel; b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); }); }
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("#pch [data-c]"); if (b) chPick(chSel === b.dataset.c ? "" : b.dataset.c); });
  function openProfile(force) { if (!DATA) return; var pf = DATA.profile || {}; setup = force === true; pPic = undefined; $("#pname").value = pf.name || ""; $("#pwa").value = pf.wa_name || ""; var cc = DATA.chat || {}; $("#pfb").value = cc.fb || ""; $("#pig").value = cc.ig || ""; chPick(cc.pref || ""); $("#pgender").value = pf.gender || ""; $("#pbirth").value = pf.birth_date || ""; $("#pbirth").max = new Date().toISOString().slice(0, 10); ppFill(pf.phone); ppOpen(false); pkPaint(); pwPaint(); $("#ppm").hidden = true; $("#pemail").textContent = DATA.email; $("#pe").textContent = ""; paint($("#pav"), pf.picture, pf.name); $("#prm").hidden = !pf.picture; phoneMode = setup && (!pf.phone || !pf.name || (!pf.wa_name && !waAsked())); needName = phoneMode && !pf.name; pm.classList.toggle("needname", needName); pm.classList.toggle("setup", setup); pm.classList.toggle("phone", phoneMode); pm.classList.toggle("pg", !setup); if (!setup && !pgPushed && location.hash !== "#profile") { try { history.pushState(null, "", "#profile"); pgPushed = true; } catch (e) {} } $("#plead").hidden = !setup || phoneMode; $("#ptr").hidden = !phoneMode; $("#phero").hidden = !setup; $("#pskip").hidden = !setup; $("#pskip").textContent = phoneMode ? "Remind me later" : "Skip for now"; $("#peb").textContent = phoneMode ? "One quick step" : setup ? "Welcome to StreamX" : "Your profile"; $("#pmt").textContent = phoneMode ? "Complete your contact details" : setup ? "Let\u2019s get you set up" : "Edit profile"; $("#psave").textContent = phoneMode ? "Save details" : setup ? "Save" : "Save changes"; pm.hidden = false; document.documentElement.style.overflow = "hidden"; pm.scrollTop = 0; if (!setup) return; setTimeout(function () { $((phoneMode || (DATA.profile && DATA.profile.name) ? "#pphone" : "#pname")).focus(); }, 380); }
  var pgPushed = false;
  function closeProfile() {
    if (setup) snooze(); pm.hidden = true; document.documentElement.style.overflow = "";
    if (pgPushed) { pgPushed = false; try { history.back(); } catch (e) {} }
    else if (location.hash === "#profile") { try { history.replaceState(null, "", location.pathname); } catch (e) {} }
  }
  /* The browser's Back button closes the profile page; opening #profile directly shows it */
  addEventListener("popstate", function () { if (!pm.hidden && pm.classList.contains("pg") && location.hash !== "#profile") { pgPushed = false; closeProfile(); } });
  document.addEventListener("click", function (e) { var g = e.target.closest("[data-gobal]"); if (!g) return; var t = $("#tabBal"); if (t && !t.hidden) { t.click(); window.scrollTo({ top: 0, behavior: "smooth" }); } });
  if ($("#pedit")) $("#pedit").addEventListener("click", function () { openProfile(); }); $("#pedit2").addEventListener("click", function () { openProfile(); }); $("#pskip").addEventListener("click", closeProfile);
  pm.addEventListener("click", function (e) { if (phoneMode) return; if (e.target === pm || e.target.closest("[data-pclose]")) closeProfile(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !pm.hidden && !phoneMode) closeProfile(); });
  $("#pfile").addEventListener("change", function () {
    var f = this.files && this.files[0]; this.value = ""; if (!f) return; var er = $("#pe"); er.textContent = "";
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { er.textContent = "Please choose a JPG or PNG photo."; return; }
    var rd = new FileReader(); rd.onerror = function () { er.textContent = "That photo could not be read."; };
    rd.onload = function () { var im = new Image(); im.onerror = function () { er.textContent = "That photo could not be read."; }; im.onload = function () {
      var S = 160, c = document.createElement("canvas"); c.width = c.height = S; var x = c.getContext("2d"), m = Math.min(im.width, im.height);
      x.fillStyle = "#fff"; x.fillRect(0, 0, S, S); x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, S, S);
      pPic = c.toDataURL("image/jpeg", 0.82); paint($("#pav"), pPic, $("#pname").value); $("#prm").hidden = false; };
      im.src = rd.result; };
    rd.readAsDataURL(f);
  });
  $("#prm").addEventListener("click", function () { pPic = ""; paint($("#pav"), "", $("#pname").value); this.hidden = true; });
  $("#pname").addEventListener("input", function () { var a = $("#pav"); if (!a.querySelector("img")) a.textContent = ((this.value || DATA.email)[0] || "?").toUpperCase(); });
  $("#pf").addEventListener("submit", function (e) {
    e.preventDefault(); var nm = $("#pname").value.trim(), er = $("#pe"), b = $("#psave");
    var pv = ppValue(), ph = pv.v || "";
    if (nm && nm.length < 2) { er.textContent = "Your name needs at least 2 letters."; $("#pname").focus(); return; }
    if (needName && !nm) { er.textContent = "Please enter your full name."; $("#pname").focus(); return; }
    if (phoneMode && !ph) { er.textContent = "Please enter your WhatsApp number so we can reach you about your orders."; $("#pphone").focus(); return; }
    if (pv.err) { er.textContent = pv.err; $("#pphone").focus(); return; }
    er.textContent = ""; b.disabled = true; b.textContent = "Saving…";
    var bd = $("#pbirth").value; if (bd && (bd < "1920-01-01" || bd > new Date().toISOString().slice(0, 10))) { er.textContent = "Please check your birth date."; b.disabled = false; b.textContent = phoneMode ? "Save details" : setup ? "Save" : "Save changes"; $("#pbirth").focus(); return; }
    var body = { name: nm, phone: ph, wa_name: $("#pwa").value, gender: $("#pgender").value, birth_date: bd, fb_name: $("#pfb").value, ig_name: $("#pig").value, chat_pref: chSel }; if (pPic !== undefined) body.picture = pPic;
    fetch("/api/account?a=profile", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + get() }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401) { set(null); closeProfile(); showLogin("Your session ended. Please sign in again."); throw new Error("signed out"); } if (!r.ok) throw new Error(j.error || "Could not save. Please try again."); return j; }); })
      .then(function (j) {
        if (j && j.chat) DATA.chat = j.chat; try { sessionStorage.removeItem("sx_acc_pre"); } catch (x) {}
        DATA.profile = Object.assign({}, DATA.profile, { name: nm, phone: ph, wa_name: $("#pwa").value.replace(/\s+/g, " ").trim().slice(0, 60), gender: $("#pgender").value, birth_date: bd }); var wasSetup = setup, wasPhone = phoneMode && ph; if (wasSetup) { try { localStorage.setItem("sx_wa_asked", "1"); } catch (x) {} } setup = false; phoneMode = false; try { localStorage.removeItem(SNZ); } catch (x) {} if (pPic !== undefined) DATA.profile.picture = pPic;
        paint($("#av"), DATA.profile.picture, nm); $("#gr").textContent = greet(); $("#hi").textContent = nm || DATA.email.split("@")[0]; closeProfile(); flash(wasPhone ? "Contact details saved" : wasSetup && nm ? "Welcome aboard, " + nm.split(" ")[0] + "!" : "Profile updated");
      })
      .catch(function (x) { if (x.message !== "signed out") er.textContent = x.message; })
      .then(function () { b.disabled = false; b.textContent = phoneMode ? "Save details" : setup ? "Save" : "Save changes"; });
  });
  /* Zoom Pro: 1 month = 28 days. Others: calendar months (a part month counts 28 days a month). */
  function endAfter(service, base, m) {
    var d = new Date(Date.parse(base + "T00:00:00Z")); m = Number(m);
    if (service === "Zoom Pro" || (m > 0 && m < 1)) return new Date(d.getTime() + Math.round(m * 28) * 86400000);
    d.setUTCMonth(d.getUTCMonth() + m); return d;
  }
  var monthsText = function (m) { return m === 0.25 ? "1 week" : m === 0.5 ? "14 days" : m === 12 ? "1 year" : m + (m === 1 ? " month" : " months"); };
  /* Renew: confirm the contact details, then open the EPS payment page. Expiry is extended automatically once payment is confirmed. */
  var rm = $("#rm"), cur = null, famFor = null; /* famFor = {email, name} while a family member's plan is being renewed */
  function rpmInit() { var m = "online"; try { if (localStorage.getItem("sx_pm") === "manual") m = "manual"; } catch (x) {} if ($("#rpm")) rpmSet(m); }
  function closeRenew() { rm.hidden = true; document.documentElement.style.overflow = ""; if (famFor) { famFor = null; $("#rpm").style.display = ""; } $("#rgoBal").hidden = true; }
  function rnMail() { var l = document.querySelector('label[for="remail"]'), n = $("#remailn"); if (!n) return; if (!n.dataset.d) { n.dataset.d = n.textContent; l.dataset.d = l.textContent; } l.textContent = famFor ? "Your email (payer)" : l.dataset.d; n.textContent = famFor ? "Your payment confirmation is sent here. The renewal is added to " + famFor.name + "'s account." : n.dataset.d; }
  /* family renewal: pay from the payer's own balance when it covers the price */
  var famBal = 0, famWallet = false;
  function famBalPaint() { var b = $("#rgoBal"); if (!b) return; var pl = famFor && cur && (planOf(cur, selM) || planOf(cur)); if (pl && famBal >= pl.price) { b.hidden = false; b.textContent = "Pay " + taka(pl.price) + " from my balance (" + taka(famBal) + ")"; } else b.hidden = true; }
  var esc0 = function (v) { return String(v == null ? "" : v); }; /* textContent only, no escaping needed */
  var selM = 0; /* months chosen in the single renew popup */
  function paintDur() {
    var pl = planOf(cur, selM) || planOf(cur), opts = durOpts(cur), box = $("#rdur"); if (!pl) return;
    var base = cur.end_date, end = endAfter(cur.service, base, selM || cur.months);
    var one = opts.filter(function (x) { return x.m === 1; })[0];
    box.hidden = !opts.length;
    box.innerHTML = opts.map(function (x) {
      var save = one && x.m > 1 ? one.p * x.m - x.p : 0;
      return '<button type="button" class="rn-d' + (x.m === selM ? " on" : "") + '" data-dm="' + x.m + '" aria-pressed="' + (x.m === selM) + '"><b>' + esc(x.v) + "</b><span>" + taka(x.p) + "</span>" + (save > 0 ? "<em>Save " + taka(save) + "</em>" : "") + "</button>";
    }).join("");
    var lab = pl.vr ? pl.vr + " · " : "";
    $("#rn").textContent = lab + pl.v; $("#rp").textContent = taka(pl.price);
    $("#rnn").textContent = famFor ? esc0(famFor.name) + "'s plan will run until about " + fmt(end.toISOString().slice(0, 10)) + ". It is added after their current expiry, so no days are lost. The renewal is added to their account and they are told you paid." : "Your plan will run until about " + fmt(end.toISOString().slice(0, 10)) + ". It is added after your current expiry, so no days are lost." + (cur._left >= 0 && bonusOf(pl.price) ? " Paying online or from your balance on time gives you " + lvPct() + "% cashback." : "");
    $("#rgo").textContent = "Pay " + taka(pl.price) + " securely"; rpmRefresh(); famBalPaint();
  }
  $("#rdur").addEventListener("click", function (e) { var b = e.target.closest("[data-dm]"); if (!b || !cur) return; selM = +b.dataset.dm; paintDur(); });
  var multi = null; /* {items:[{s,pl,members,on}]} while the "renew together" list is open */
  function paintMulti() {
    var on = multi.items.filter(function (x) { return x.on; }), total = on.reduce(function (a, x) { return a + x.pl.price; }, 0), box = $("#rmulti"), all = on.length === multi.items.length;
    var rows = multi.items.map(function (x, i) {
      var base = x.s.end_date, end = endAfter(x.s.service, base, x.s.months), L = x.s._left;
      var st = L < 0 ? "Expired " + (-L) + (-L === 1 ? " day" : " days") + " ago" : L === 0 ? "Ends today" : "Ends in " + L + (L === 1 ? " day" : " days");
      return '<label class="rm-row' + (x.on ? " on" : "") + '"><input type="checkbox" data-mi="' + i + '"' + (x.on ? " checked" : "") + '><span class="rm-tile">' + tile(x.s) + '</span><span class="rm-t"><b>' + esc(x.s.service) + '</b><small class="rm-st' + (L < 0 ? " late" : L <= 7 ? " soon" : "") + '">' + esc(x.pl.v) + ' \u00b7 ' + st + '</small><small>' + fmt(base).replace(/ \d{4}$/, "") + ' \u2192 about ' + fmt(end.toISOString().slice(0, 10)) + '</small></span><span class="rm-p">' + taka(x.pl.price) + '</span></label>';
    }).join("");
    box.innerHTML = '<div class="rm-sel"><span>' + on.length + ' of ' + multi.items.length + ' selected</span><button type="button" data-msel="' + (all ? "none" : "all") + '">' + (all ? "Clear all" : "Select all") + '</button></div>' + rows;
    $("#rgo").disabled = !on.length; $("#rgo").textContent = on.length ? "Pay " + taka(total) + " securely" : "Select a plan to renew"; rpmRefresh();
  }
  $("#list").addEventListener("click", function (e) {
    var all = e.target.closest("[data-renew-all]");
    if (all && DATA) {
      var its = renewItems(); if (its.length < 2) return;
      famFor = null; $("#rgoBal").hidden = true; $("#rpm").style.display = ""; multi = { items: its.map(function (it) { return { s: it.s, pl: it.pl, on: it.s._left <= 7 }; }) }; cur = null;
      $("#rm").classList.add("multi"); $("#rmulti").hidden = false; $("#rdur").hidden = true; $("#rmeye").textContent = "Renew several plans";
      $("#rnn").textContent = "Plans can have different end dates. Each one is added after its own current expiry, so no days are lost. One payment covers everything you select.";
      $("#remail").value = DATA.email || ""; $("#rname").value = (DATA.contact && DATA.contact.name) || ""; $("#rphone").value = (DATA.contact && DATA.contact.phone) || "";
      $("#re").textContent = ""; paintMulti(); rpmInit(); rnMail(); rm.hidden = false; document.documentElement.style.overflow = "hidden"; return;
    }
    var b = e.target.closest("[data-renew]"); if (!b || !DATA) return;
    famFor = null; $("#rpm").style.display = ""; multi = null; $("#rm").classList.remove("multi"); $("#rmulti").hidden = true; $("#rmeye").textContent = "Renew subscription";
    cur = DATA.subscriptions.filter(function (x) { return String(x.id) === b.dataset.renew; })[0]; var pl = cur && planOf(cur); if (!pl) return;
    $("#rtile").innerHTML = tile(cur); $("#rt").textContent = cur.service; selM = cur.months; paintDur();
    $("#remail").value = DATA.email || ""; $("#rname").value = (DATA.contact && DATA.contact.name) || ""; $("#rphone").value = (DATA.contact && DATA.contact.phone) || "";
    $("#re").textContent = ""; $("#rgo").disabled = false;
    rpmInit(); rnMail(); rm.hidden = false; document.documentElement.style.overflow = "hidden";
  });
  /* A payer renews a family member's plan: same popup, online payment only, the plan extends on the member's account. */
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-frenew]"); if (!b || !DATA || !FAM) return;
    var ids = b.dataset.frenew.split(":"), m = FAM.members.filter(function (x) { return String(x.id) === ids[0]; })[0], p = m && m.plans.filter(function (x) { return String(x.id) === ids[1]; })[0];
    if (!p) return;
    var c = Object.assign({}, p); c._left = days(DATA.today, p.end_date); var pl = planOf(c); if (!pl) { famMsg = "This plan can't be renewed here yet. Please ask StreamX on WhatsApp."; famMsgBad = true; famPaint(); return; }
    cur = c; famFor = { email: m.email, name: m.name }; multi = null; $("#rm").classList.remove("multi"); $("#rmulti").hidden = true; $("#rmeye").textContent = "Renew for " + m.name;
    $("#rtile").innerHTML = tile(cur); $("#rt").textContent = cur.service; selM = cur.months; paintDur();
    $("#remail").value = DATA.email || ""; $("#rname").value = (DATA.contact && DATA.contact.name) || ""; $("#rphone").value = (DATA.contact && DATA.contact.phone) || "";
    $("#re").textContent = ""; $("#rgo").disabled = false; $("#rpm").style.display = "none"; rpmSet("online");
    famBal = 0; famBalPaint(); try { fetch("/api/account?a=wallet", { headers: { Authorization: "Bearer " + get() }, cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (w) { if (w && w.enabled && famFor) { famBal = Number(w.balance) || 0; famBalPaint(); } }).catch(function () {}); } catch (x) {}
    rnMail(); rm.hidden = false; document.documentElement.style.overflow = "hidden";
  });
  $("#rgoBal").addEventListener("click", function () { famWallet = true; $("#rf").requestSubmit(); });
  $("#rmulti").addEventListener("click", function (e) { var b = e.target.closest("[data-msel]"); if (!b || !multi) return; var v = b.dataset.msel === "all"; multi.items.forEach(function (x) { x.on = v; }); paintMulti(); });
  $("#rmulti").addEventListener("change", function (e) { var c = e.target.closest("[data-mi]"); if (!c || !multi) return; multi.items[+c.dataset.mi].on = c.checked; paintMulti(); });
  rm.addEventListener("click", function (e) { if (e.target === rm || e.target.closest("[data-close]")) closeRenew(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeRenew(); });
  /* Keyboard focus stays inside whichever popup is open (renew, profile, receipts...) instead of wandering to the page behind it. */
  document.addEventListener("click", function (e) {
    var hd = e.target.closest(".ac-sub-card .ac-hd"); if (!hd || e.target.closest("a, button:not(.ac-tgl)")) return;
    var c = hd.closest(".ac-sub-card"), on = !c.classList.contains("is-open"); c.classList.toggle("is-open", on); var tb = c.querySelector(".ac-tgl"); if (tb) tb.setAttribute("aria-expanded", String(on));
    var k = c.getAttribute("data-hk"); if (k) OPENS[k] = on;
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var dlg = [].slice.call(document.querySelectorAll("[role=dialog]")).filter(function (d) { return !d.hidden && d.getClientRects().length > 0; }).pop();
    if (!dlg) return;
    var f = [].slice.call(dlg.querySelectorAll("a[href],button,input,select,textarea,[tabindex]")).filter(function (x) { return !x.disabled && x.tabIndex >= 0 && x.getClientRects().length > 0 && getComputedStyle(x).visibility !== "hidden"; });
    if (!f.length) return;
    var a = document.activeElement, first = f[0], last = f[f.length - 1];
    if (!dlg.contains(a)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  });
  /* Pay online / Pay manually: manual opens the /pay page with the amount and what it is for */
  function rpmSet(m) { var f = $("#rf"), s = $("#rpm"); f.dataset.pm = m; if (m === "manual") rpmMount(); s.dataset.m = m; s.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.m === m); }); try { localStorage.setItem("sx_pm", m); } catch (x) {} }
  $("#rpm").addEventListener("click", function (e) { var b = e.target.closest("button[data-m]"); if (b) rpmSet(b.dataset.m); });
  var RPM = null;
  function ensurePM(cb) {
    if (window.PayMethods) return cb();
    if (!document.querySelector('link[href*="pay-methods.css"]')) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/css/components/pay-methods.css?v=15"; document.head.appendChild(l); }
    var s = document.querySelector('script[src*="pay-methods.js"]'); if (!s) { s = document.createElement("script"); s.src = "/assets/js/features/pay-methods.js?v=20261230t"; document.head.appendChild(s); }
    s.addEventListener("load", cb);
  }
  function rpmAmt() { var amt = 0; if (multi) multi.items.forEach(function (x) { if (x.on) amt += x.pl.price; }); else { var pl = cur && (planOf(cur, selM) || planOf(cur)); if (pl) amt = pl.price; } return amt; }
  function rpmWhat() { var names = []; if (multi) multi.items.forEach(function (x) { if (x.on) names.push(x.s.service); }); else if (cur) { var pl = planOf(cur, selM) || planOf(cur); names.push(cur.service + (pl && pl.v ? " (" + pl.v + ")" : "")); } return "Renewal: " + names.join(", ") + " \u00b7 " + ($("#remail").value || ""); }
  function rpmRefresh() { if (RPM) RPM.refresh(); }
  function rpmMount() {
    ensurePM(function () {
      if (!RPM) { RPM = window.PayMethods.mount($("#rpmm"), { getTotal: function () { return rpmAmt() || null; }, getLines: function () { return [rpmWhat()]; }, onName: function () {} }); }
      try { RPM.setName($("#rname").value); } catch (x) {}
      RPM.refresh();
    });
  }
  $("#rf").addEventListener("submit", function (e) {
    e.preventDefault(); var pl = cur && (planOf(cur, selM) || planOf(cur)), name = $("#rname").value.trim(), phone = $("#rphone").value.replace(/[\s\-()]/g, ""), er = $("#re"), go = $("#rgo");
    var mi = multi ? multi.items.filter(function (x) { return x.on; }) : null, label = go.textContent;
    if (multi ? !mi.length : !pl) return;
    if (name.length < 2) { er.textContent = "Please enter your name."; return; }
    if (!/^(?:(?:\+?88)?01[3-9]\d{8}|\+[1-9]\d{7,14})$/.test(phone)) { er.textContent = "Enter a valid mobile number: 01712345678, or with country code, e.g. +358442354993."; return; }
    var usedWallet = famWallet && !!famFor; famWallet = false; er.textContent = ""; go.disabled = true; $("#rgoBal").disabled = true; go.textContent = usedWallet ? "Paying from your balance…" : "Opening secure payment…";
    fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + get() }, body: JSON.stringify({ renew: true, for: famFor ? famFor.email : undefined, wallet: usedWallet || undefined, name: name, phone: phone, items: multi ? mi.map(function (x) { return { name: x.pl.name, vr: x.pl.vr, v: x.pl.v, q: 1 }; }) : [{ name: pl.name, vr: pl.vr, v: pl.v, q: 1 }] }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.status === 401) { set(null); closeRenew(); showLogin("Your session ended. Please sign in again."); throw new Error("signed out"); } if (!r.ok || !j.redirectUrl) throw new Error(j.error || "Online payment is unavailable right now. Please renew on WhatsApp."); location.href = j.redirectUrl; }); })
      .catch(function (x) { if (x.message === "signed out") return; er.textContent = /failed to fetch|load failed|networkerror|network request failed/i.test(x.message || "") ? "Connection problem. Please check your internet and try again, or renew on WhatsApp." : x.message; go.disabled = false; $("#rgoBal").disabled = false; go.textContent = label; });
  });

  /* Passkeys: fingerprint / Face ID sign-in. Needs a device that supports it; email code and Google/Microsoft stay as the fallback. */
  var PKF = "sx_pk", PKN = "sx_pk_no";
  var pkOk = !!(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create && window.isSecureContext);
  var b2u = function (b) { var a = new Uint8Array(b), s = ""; for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  var u2b = function (u) { u = String(u).replace(/-/g, "+").replace(/_/g, "/"); while (u.length % 4) u += "="; var s = atob(u), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
  var pkPost = function (a, body) { return api(a, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + (get() || "") }, body: JSON.stringify(body || {}) }); };
  var pkMsg = function (x) { return x && x.name === "NotAllowedError" ? "Cancelled. Nothing was changed." : x && x.name === "InvalidStateError" ? "This device is already set up." : (x && x.message) || "Could not do that. Please try again."; };
  function pkEnable() {
    return pkPost("pk-ropts").then(function (r) {
      var o = r.options; o.challenge = u2b(o.challenge); o.user.id = u2b(o.user.id); o.excludeCredentials = (o.excludeCredentials || []).map(function (c) { return { type: c.type, id: u2b(c.id) }; });
      return navigator.credentials.create({ publicKey: o }).then(function (c) {
        return pkPost("pk-reg", { token: r.token, id: c.id, clientDataJSON: b2u(c.response.clientDataJSON), attestationObject: b2u(c.response.attestationObject) });
      });
    }).then(function (j) { try { localStorage.setItem(PKF, "1"); localStorage.removeItem(PKN); } catch (x) {} return j; });
  }
  function pkSignIn() {
    var m = $("#lm"); m.textContent = ""; var b = $("#pkb"); b.disabled = true;
    api("pk-lopts", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(function (r) {
      var o = r.options; o.challenge = u2b(o.challenge);
      return navigator.credentials.get({ publicKey: o }).then(function (c) {
        return api("pk-login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: r.token, id: c.id, clientDataJSON: b2u(c.response.clientDataJSON), authenticatorData: b2u(c.response.authenticatorData), signature: b2u(c.response.signature), userHandle: c.response.userHandle ? b2u(c.response.userHandle) : "" }) });
      });
    }).then(function (j) { set(j.session); load(); })
      .catch(function (x) { if (x && x.status === 401 && /not set up/.test(x.message || "")) { try { localStorage.removeItem(PKF); } catch (e) {} b.hidden = true; } m.className = "ac-msg"; m.textContent = x && x.name === "NotAllowedError" ? "Cancelled. You can use your email code instead." : pkMsg(x); })
      .then(function () { b.disabled = false; });
  }
  var PKB = '<span class="pk-ic" aria-hidden="true"><svg class="pk-fp" viewBox="0 0 24 24" fill="none" stroke="url(#pkg)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="pkg" x1="3" y1="3" x2="21" y2="22" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffb199"/><stop offset=".55" stop-color="#ff6a5c"/><stop offset="1" stop-color="#ed3124"/></linearGradient></defs><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg><svg class="pk-fc" viewBox="0 0 24 24" fill="none" stroke="url(#pkg)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><g class="pk-br"><path d="M7 3H5a2 2 0 0 0-2 2v2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M17 21h2a2 2 0 0 0 2-2v-2"/></g><path class="pk-eye" d="M9 9v1.6"/><path class="pk-eye" d="M15 9v1.6"/><path d="M12 9v4.2a1 1 0 0 1-1 1"/><path d="M9 16.8c1.8 1.5 4.2 1.5 6 0"/></svg><svg class="pk-ok" viewBox="0 0 24 24" fill="none" stroke="url(#pkg)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2" pathLength="1"/><path d="M7.8 12.4l2.9 2.9 5.6-6" pathLength="1"/></svg><i class="pk-sc"></i></span>';
  var PKI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 11c0 3-.5 5.5-1.5 8M8.5 8.5A4.5 4.5 0 0 1 16.5 11c0 1.5-.1 3-.4 4.4M5 11a7 7 0 0 1 11.5-5.4M19 11c0 2.4-.2 4.5-.7 6.5M12 11v.01"/></svg>';
  (function () {
    var b = $("#pkb"); if (!b) return;
    var on = false; try { on = localStorage.getItem(PKF) === "1"; } catch (e) {}
    if (pkOk && on) { b.hidden = false; b.innerHTML = PKI + "Sign in with passkey"; b.addEventListener("click", pkSignIn); }
  })();
  /* Profile: turn it on for this device, see and remove devices */
  function pkPaint() {
    var w = $("#pfpk"); if (!w) return; if (!pkOk) { w.hidden = true; return; }
    api("pk-list", { headers: { Authorization: "Bearer " + (get() || "") } }).then(function (j) {
      if (!j.available) { w.hidden = true; return; }
      w.hidden = false; var here = false; try { here = localStorage.getItem(PKF) === "1"; } catch (e) {}
      w.innerHTML = '<div class="pk-h">' + PKB + '<div><b>Passkey sign-in</b><small>Use your fingerprint or Face ID on this device instead of an email code.</small></div></div>' +
        (j.items.length ? '<ul class="pk-l">' + j.items.map(function (x) { return "<li><span>" + esc(x.name || "Device") + "</span><button type=\"button\" class=\"ac-lnk\" data-pkdel=\"" + esc(x.id) + "\">Remove</button></li>"; }).join("") + "</ul>" : "") +
        '<button type="button" class="pk-on" id="pkon">' + (here && j.items.length ? "Add this device again" : "Turn on for this device") + "</button><p class=\"ac-msg\" id=\"pkm\"></p>";
    }).catch(function () { w.hidden = true; });
  }
  document.addEventListener("click", function (e) {
    var d = e.target.closest("[data-pkdel]"), on = e.target.closest("#pkon"), ok = e.target.closest("#pko-yes"), no = e.target.closest("#pko-no");
    if (d) { pkPost("pk-del", { id: d.getAttribute("data-pkdel") }).then(function () { try { localStorage.removeItem(PKF); } catch (x) {} pkPaint(); flash("Device removed"); }).catch(function (x) { var m = $("#pkm"); if (m) m.textContent = pkMsg(x); }); }
    if (on) { on.disabled = true; pkEnable().then(function () { flash("Passkey sign-in is on"); pkPaint(); }).catch(function (x) { var m = $("#pkm"); if (m) { m.className = "ac-msg"; m.textContent = pkMsg(x); } on.disabled = false; }); }
    if (ok) { ok.disabled = true; pkEnable().then(function () { var o = $("#pko"); if (o) o.remove(); flash("Passkey sign-in is on"); }).catch(function (x) { var o = $("#pko"); if (o) o.remove(); if (x && x.name !== "NotAllowedError") flash(pkMsg(x)); }); }
    if (no) { try { localStorage.setItem(PKN, String(Date.now())); } catch (x) {} var o2 = $("#pko"); if (o2) o2.remove(); }
  });
  /* Profile: set, change or remove the optional password */
  var PWI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 15v2"/></svg>';
  var pwIsSet = false;
  function pwAuth(a, o) { o = o || {}; o.headers = Object.assign({ "Content-Type": "application/json", Authorization: "Bearer " + (get() || "") }, o.headers || {}); return api(a, o); }
  function pwPaint() {
    var w = $("#pfpw"); if (!w) return;
    pwAuth("pw-state").then(function (j) {
      if (!j.available) { w.hidden = true; return; }
      pwIsSet = !!j.set; w.hidden = false;
      w.innerHTML = '<div class="pk-h">' + PWI + '<div><b>Password</b><small>' + (pwIsSet ? "Password sign-in is on. You can still use an email code any time." : "Optional. Sign in with your email and a password instead of waiting for an email code.") + '</small></div></div>' +
        '<button type="button" class="pk-on" id="pwopen">' + (pwIsSet ? "Change password" : "Set a password") + '</button>' +
        '<div class="pw-box" id="pwbox" hidden>' +
          '<label for="pwn1">New password <small>(at least 8 characters)</small></label>' +
          '<input class="ac-in" id="pwn1" type="password" autocomplete="new-password" maxlength="128">' +
          '<label for="pwn2">Type it again</label>' +
          '<input class="ac-in" id="pwn2" type="password" autocomplete="new-password" maxlength="128">' +
          '<p class="ac-msg" id="pwsm" role="alert"></p>' +
          '<button type="button" class="ac-btn rn-go" id="pwsave">Save password</button>' +
          (pwIsSet ? '<button type="button" class="ac-lnk pw-rm" id="pwdel">Remove my password</button>' : "") +
        "</div>";
    }).catch(function () { w.hidden = true; });
  }
  document.addEventListener("click", function (e) {
    var op = e.target.closest("#pwopen"), sv = e.target.closest("#pwsave"), dl = e.target.closest("#pwdel");
    if (op) { var bx = $("#pwbox"); bx.hidden = !bx.hidden; if (!bx.hidden) setTimeout(function () { $("#pwn1").focus(); }, 30); }
    if (sv) {
      var a = $("#pwn1").value, b2 = $("#pwn2").value, m = $("#pwsm"); m.className = "ac-msg";
      if (a.length < 8) { m.textContent = "Your password needs at least 8 characters."; return; }
      if (a !== b2) { m.textContent = "The two passwords do not match."; return; }
      sv.disabled = true; sv.textContent = "Saving\u2026"; m.textContent = "";
      pwAuth("pw-set", { method: "POST", body: JSON.stringify({ password: a }) })
        .then(function () { setMode("pw"); flash(pwIsSet ? "Password changed" : "Password saved. You can now sign in with it."); pwPaint(); })
        .catch(function (x) { m.textContent = x.message; sv.disabled = false; sv.textContent = "Save password"; });
    }
    if (dl) {
      if (!dl.getAttribute("data-sure")) { dl.setAttribute("data-sure", "1"); dl.textContent = "Tap again to remove your password"; return; }
      dl.disabled = true;
      pwAuth("pw-del", { method: "POST", body: "{}" }).then(function () { setMode("code"); flash("Password removed"); pwPaint(); }).catch(function (x) { var m3 = $("#pwsm"); if (m3) { m3.className = "ac-msg"; m3.textContent = x.message; } dl.disabled = false; });
    }
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target && (e.target.id === "pwn1" || e.target.id === "pwn2")) { e.preventDefault(); var s = $("#pwsave"); if (s) s.click(); } });
  /* One friendly offer after signing in, once every 60 days at most */
  function offerPk() {
    if (!pkOk || !get() || $("#pko")) return;
    try { if (localStorage.getItem(PKF) === "1") return; var n = Number(localStorage.getItem(PKN) || 0); if (n && Date.now() - n < 60 * 86400000) return; } catch (e) { return; }
    api("pk-list", { headers: { Authorization: "Bearer " + (get() || "") } }).then(function (j) {
      if (!j.available || $("#pko")) return;
      var o = document.createElement("div"); o.id = "pko"; o.className = "ac-pko"; o.setAttribute("role", "dialog");
      o.innerHTML = PKI + '<div><b>Sign in faster next time</b><small>Set up a passkey and use your fingerprint or Face ID instead of an email code.</small></div><button type="button" id="pko-yes">Turn on</button><button type="button" class="pko-x" id="pko-no" aria-label="Not now">Not now</button>';
      document.body.appendChild(o); requestAnimationFrame(function () { o.classList.add("on"); });
    }).catch(function () {});
  }

  var ICO = {
    google: '<svg viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.5-4.1 7-10.2 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>',
    microsoft: '<svg viewBox="0 0 24 24"><path fill="#F25022" d="M2 2h9.5v9.5H2z"/><path fill="#7FBA00" d="M12.5 2H22v9.5h-9.5z"/><path fill="#00A4EF" d="M2 12.5h9.5V22H2z"/><path fill="#FFB900" d="M12.5 12.5H22V22h-9.5z"/></svg>',
  };
  fetch("/api/oauth?a=config").then(function (r) { return r.json(); }).then(function (c) {
    var on = ["google", "microsoft"].filter(function (k) { return c[k]; });
    if (!on.length) return;
    $("#soc").innerHTML = '<div class="ac-or">or continue with</div><div class="ac-sbr">' + on.map(function (k) { return '<a class="ac-sb" aria-label="Continue with ' + NM[k] + '" href="/api/oauth?a=start&p=' + k + '">' + ICO[k] + "<span>" + NM[k] + "</span></a>"; }).join("") + "</div>";
    $("#soc").hidden = false;
  }).catch(function () {});

  var eh = location.hash.match(/^#e=(.+)/);
  if (eh) { history.replaceState(null, "", location.pathname); var em = ""; try { em = decodeURIComponent(eh[1]); } catch (x) {} showLogin(em); return; }
  var h = location.hash.match(/^#t=([\w.\-]+)/);
  if (h) {
    history.replaceState(null, "", location.pathname);
    api("session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: h[1] }) })
      .then(function (j) { set(j.session); load(); }).catch(function (e) { showLogin(e.message); });
  } else load();
})();
