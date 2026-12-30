/* Service pages: "Buy" opens a short checkout form, then goes straight to the secure EPS payment page. */
(function () {
  "use strict";
  var KEY = "sx_buyer", WA = "8801312850241";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var CC = [["BD","\uD83C\uDDE7\uD83C\uDDE9","Bangladesh","880"],["SA","\uD83C\uDDF8\uD83C\uDDE6","Saudi Arabia","966"],["AE","\uD83C\uDDE6\uD83C\uDDEA","United Arab Emirates","971"],["QA","\uD83C\uDDF6\uD83C\uDDE6","Qatar","974"],["KW","\uD83C\uDDF0\uD83C\uDDFC","Kuwait","965"],["OM","\uD83C\uDDF4\uD83C\uDDF2","Oman","968"],["BH","\uD83C\uDDE7\uD83C\uDDED","Bahrain","973"],["MY","\uD83C\uDDF2\uD83C\uDDFE","Malaysia","60"],["SG","\uD83C\uDDF8\uD83C\uDDEC","Singapore","65"],["IN","\uD83C\uDDEE\uD83C\uDDF3","India","91"],["GB","\uD83C\uDDEC\uD83C\uDDE7","United Kingdom","44"],["US","\uD83C\uDDFA\uD83C\uDDF8","United States","1"],["CA","\uD83C\uDDE8\uD83C\uDDE6","Canada","1"],["AU","\uD83C\uDDE6\uD83C\uDDFA","Australia","61"],["IT","\uD83C\uDDEE\uD83C\uDDF9","Italy","39"],["DE","\uD83C\uDDE9\uD83C\uDDEA","Germany","49"],["FR","\uD83C\uDDEB\uD83C\uDDF7","France","33"],["ES","\uD83C\uDDEA\uD83C\uDDF8","Spain","34"],["FI","\uD83C\uDDEB\uD83C\uDDEE","Finland","358"],["JP","\uD83C\uDDEF\uD83C\uDDF5","Japan","81"],["KR","\uD83C\uDDF0\uD83C\uDDF7","South Korea","82"],["MV","\uD83C\uDDF2\uD83C\uDDFB","Maldives","960"]];
  var PHONE = /^(?:(?:\+?88)?01[3-9]\d{8}|\+[1-9]\d{7,14})$/, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var m = document.createElement("div"); m.className = "co"; m.hidden = true; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-labelledby", "co-t");
  m.innerHTML = '<form class="co-box" novalidate><button class="co-x" type="button" data-x aria-label="Close">✕</button><span class="co-eb">Secure checkout</span><h3 id="co-t">Pay online</h3><div class="co-amt" id="co-amt" hidden><div class="co-chips">'+[500,1000,2000].map(function(n){return '<button type="button" class="co-chip" data-amt="'+n+'">৳'+n.toLocaleString("en-US")+'</button>';}).join("")+'</div><input id="co-amti" type="number" inputmode="numeric" min="50" max="20000" placeholder="Amount to add" aria-label="Amount to add in taka"></div><div class="co-sum" id="co-s"></div>' +
    '<button type="button" class="co-cpt" aria-expanded="false"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/></svg>Have a coupon?</button>' +
    '<div class="co-cp" hidden><label for="co-cpi" class="co-l">Coupon code <em>(optional)</em></label><div class="co-cprow"><input id="co-cpi" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. EID10" maxlength="24"><button type="button" class="co-cpgo">Apply</button></div><p class="co-cpm" role="status"></p></div>' +
    '<div class="pmx" id="co-pm" role="tablist" aria-label="How do you want to pay?" data-m="online"><i class="pmx-th" aria-hidden="true"></i><button type="button" role="tab" aria-selected="true" data-m="online"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20"/></svg><span>Pay online</span></button><button type="button" role="tab" aria-selected="false" data-m="manual"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/></svg><span>Pay manually</span></button></div>' +
    '<label><span class="co-l">Your name</span><input id="co-n" type="text" autocomplete="name" placeholder="e.g. Rafiq Ahmed" maxlength="60"></label>' +
    '<div class="co-fld"><label for="co-p" class="co-l">Mobile number</label><div class="co-ph"><span class="co-cc"><span class="co-ccv" id="co-ccv" aria-hidden="true"></span><select id="co-cc" aria-label="Country code">' + CC.map(function (c, i) { return '<option value="' + i + '">' + c[1] + " " + c[2] + " +" + c[3] + "</option>"; }).join("") + '</select></span><input id="co-p" type="tel" inputmode="tel" autocomplete="tel-national" placeholder="01XXXXXXXXX" maxlength="20"></div></div>' +
    '<label><span class="co-l">Email</span><input id="co-e" type="email" autocomplete="email" placeholder="you@example.com" maxlength="100"></label>' +
    '<div id="co-prof"></div><p class="co-er" role="alert"></p><button class="co-go" type="submit"></button><div class="co-pmm" id="co-pmm"></div><button class="co-bal" type="button" hidden></button>' +
    '<img class="co-eps" src="/assets/img/pay/eps-dark.webp?v=3" alt="Pay with EPS: Visa, Mastercard, American Express, bKash, Nagad, Rocket and more" loading="lazy" width="1012" height="162">' +
    '<small class="co-fine co-agree">By paying, you agree to our <a href="https://streamx.bd/terms/" target="_blank" rel="noopener">Terms &amp; Conditions</a> and <a href="https://streamx.bd/refund-policy/" target="_blank" rel="noopener">Refund Policy</a>.</small>' +
    '</form>';
  document.body.appendChild(m);
  var ccEl = $("#co-cc", m), ccv = $("#co-ccv", m);
  function ccPaint() { var c = CC[+ccEl.value]; ccv.textContent = c[1] + " +" + c[3]; $("#co-p").placeholder = c[0] === "BD" ? "01XXXXXXXXX" : "Mobile number"; }
  ccEl.addEventListener("change", ccPaint);
  /* Local number + country → what the server expects: Bangladesh as 01XXXXXXXXX, anywhere else as +<code><number> */
  function fullPhone() {
    var raw = $("#co-p").value.replace(/[\s\-()]/g, ""), c = CC[+ccEl.value];
    if (raw.charAt(0) === "+") return raw;
    var d = raw.replace(/\D/g, "");
    if (c[0] === "BD") { if (d.indexOf("880") === 0) d = d.slice(3); if (d.charAt(0) !== "0") d = "0" + d; return d; }
    return "+" + c[3] + d.replace(/^0+/, "");
  }
  function splitPhone(p) {
    var i = 0, d = String(p || "");
    if (d.charAt(0) === "+") { var best = -1; CC.forEach(function (c, k) { if (d.indexOf("+" + c[3]) === 0 && (best < 0 || c[3].length > CC[best][3].length)) best = k; }); if (best >= 0) { ccEl.value = best; ccPaint(); return d.slice(CC[best][3].length + 1); } }
    ccEl.value = 0; ccPaint(); return d.replace(/^\+?88/, "");
  }
  ccPaint();
  var f = $("form", m), er = $(".co-er", m), go = $(".co-go", m), cur = null;
  /* Signed in and we already know their name (saved from My account): no name box */
  function knownName() { try { var n = sessEmail() ? (localStorage.getItem("sx_nm") || "").trim() : ""; return n.length >= 2 ? n : ""; } catch (e) { return ""; } }
  function nameBox() { var kn = knownName(), el = $("#co-n"); if (kn) el.value = kn; el.closest("label").style.display = kn ? "none" : ""; }
  /* Private profile plans: profile name + 4-digit PIN chosen here (features/profile-req.js, loaded only when needed) */
  var PQ = null;
  function maybeProf() { return !!cur && !window.spGift && !cur.topup && cur.items.some(function (x) { return /private|signature|crunchyroll|sonyliv|prime video|chorki|entertainment combo/i.test(x.name + " " + (x.vr || "")); }); }
  function ensureProf(cb) { if (window.ProfReq) return cb(); var s = document.querySelector('script[src*="profile-req.js"]'); if (!s) { s = document.createElement("script"); s.src = "/assets/js/features/profile-req.js?v=20261217d"; document.head.appendChild(s); } s.addEventListener("load", cb); }
  function paintProf() { if (!maybeProf()) { if (PQ) PQ.show([]); return; } ensureProf(function () { if (!PQ) PQ = window.ProfReq.mount($("#co-prof", m)); PQ.show(cur.items); }); }
  function profErr() { return !maybeProf() ? null : !PQ ? "One moment, the form is still loading. Please try again." : PQ.check(); }
  function close() { window.spGift = null; m.hidden = true; m.classList.remove("is-top"); $("#co-amt").hidden = true; $("#co-t").textContent = "Pay online"; f.hidden = false; document.documentElement.style.overflow = ""; }
function sessEmail(){try{var t=localStorage.getItem("sx_session");if(!t)return "";var o=JSON.parse(atob(t.split(".")[0].replace(/-/g,"+").replace(/_/g,"/")));return o&&o.t==="sess"&&o.exp>Date.now()&&o.e?String(o.e):""}catch(e){return ""}}
  function lockEmail() {
    var el = $("#co-e"), se = sessEmail(), h = $("#co-lock");
    if (se) { el.value = se; el.readOnly = true; el.classList.add("is-lock"); if (!h) { h = document.createElement("small"); h.id = "co-lock"; h.className = "co-lock"; el.parentNode.appendChild(h); } h.textContent = "You are signed in, so your order uses your account email."; }
    else { el.readOnly = false; el.classList.remove("is-lock"); if (h) h.remove(); }
    return se;
  }
  /* Pay online / Pay manually: manual shows the payment methods right here */
  var PM = null;
  function ensurePM(cb) {
    if (window.PayMethods) return cb();
    if (!document.querySelector('link[href*="pay-methods.css"]')) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/css/components/pay-methods.css?v=15"; document.head.appendChild(l); }
    var s = document.querySelector('script[src*="pay-methods.js"]'); if (!s) { s = document.createElement("script"); s.src = "/assets/js/features/pay-methods.js?v=20261230t"; document.head.appendChild(s); }
    s.addEventListener("load", cb);
  }
  function mountPM() {
    if (!cur) return;
    ensurePM(function () {
      if (!PM) {
        PM = window.PayMethods.mount($("#co-pmm"), {
          getTotal: function () { return Number(String(cur.price).replace(/[^\d.]/g, "")) || null; },
          getLines: function () { if (cur.topup) return ["Balance top-up: \u09F3" + fmt(cur.base) + " (please add it to my StreamX balance)"]; return cur.items.map(function (x, i) { return (i + 1) + ". " + x.name + (x.vr ? " \u00b7 " + x.vr : "") + " \u00b7 " + x.v + " \u00d7" + x.q; }).concat(cp ? ["Coupon: " + cp.code] : []).concat(PQ ? PQ.lines() : []); },
          validate: function () { return profErr(); },
          knownName: knownName,
          onName: function (n) { try { var b = JSON.parse(localStorage.getItem(KEY) || "{}"); b.n = n; localStorage.setItem(KEY, JSON.stringify(b)); } catch (x) {} }
        });
        try { PM.setName($("#co-n").value || JSON.parse(localStorage.getItem(KEY) || "{}").n); } catch (e) {}
      }
      PM.refresh();
    });
  }
  function pmSet(mode) { f.dataset.pm = mode; if (mode === "manual") mountPM(); if (!m.classList.contains("is-top")) $("#co-t").textContent = mode === "manual" ? "Pay manually" : "Pay online"; var sw = $("#co-pm", m); sw.dataset.m = mode; sw.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.m === mode); }); }
  function pmSaved() { try { return localStorage.getItem("sx_pm") === "manual" ? "manual" : "online"; } catch (e) { return "online"; } }
  m.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("#co-pm button[data-m]"); if (b) { pmSet(b.dataset.m); try { localStorage.setItem("sx_pm", b.dataset.m); } catch (x) {} return; }
  });
  var cp = null, SLOTMAX = 5;
  (function () { var st = document.createElement("style"); st.textContent = ".co-sum .co-slots{align-items:center}.co-slots small{opacity:.65}.co-qs{display:inline-flex;align-items:center;gap:10px}.co-qs b{min-width:18px;text-align:center}.co-qs button{width:30px;height:30px;border-radius:9px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:#fff;font-size:17px;line-height:1;cursor:pointer}.co-qs button:disabled{opacity:.35;cursor:default}"; document.head.appendChild(st); })();
  function setSlots(n) {
    if (!cur || !cur.unit) return; n = Math.max(1, Math.min(SLOTMAX, n)); if (n === cur.items[0].q) return;
    cur.items[0].q = n; cur.rows = [Object.assign({}, cur.rows[0], { q: n, priceTxt: cur.pre + fmt(cur.unit * n) + cur.suf })];
    cur.base = cur.unit * n; cur.baseTxt = cur.pre + fmt(cur.base) + cur.suf;
    cp = null; $("#co-cpi").value = ""; $(".co-cpm", m).textContent = ""; $(".co-cpm", m).className = "co-cpm";
    paintSum();
  }
  m.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-sl]"); if (b && !b.disabled) setSlots(cur.items[0].q + Number(b.dataset.sl)); });
  function paintSum() {
    var d = cp ? cp.discount : 0, tot = cur.baseTxt;
    if (d) { tot = cur.pre + fmt(Math.max(1, cur.base - d)) + cur.suf; }
    cur.price = tot;
    $("#co-s").innerHTML = cur.rows.map(function (x) { return '<div><span>' + esc(x.label) + ' <em>×' + (x.q || 1) + '</em></span><b>' + esc(x.priceTxt) + '</b></div>'; }).join("") +
      (cur.unit ? '<div class="co-slots"><span>Devices <small>(1 device each)</small></span><span class="co-qs"><button type="button" data-sl="-1" aria-label="Fewer devices"' + (cur.items[0].q <= 1 ? " disabled" : "") + '>\u2212</button><b>' + cur.items[0].q + '</b><button type="button" data-sl="1" aria-label="More devices"' + (cur.items[0].q >= SLOTMAX ? " disabled" : "") + '>+</button></span></div>' : "") +
      (d ? '<div class="co-disc"><span>Coupon ' + esc(cp.code) + '</span><b>−' + esc(cur.pre + fmt(d)) + '</b></div>' : cp && cp.cashback ? '<div class="co-disc"><span>Coupon ' + esc(cp.code) + ' <em>cashback to balance</em></span><b>+' + esc(cur.pre + fmt(cp.cashback)) + '</b></div>' : "") +
      '<div class="co-tot"><span>Total</span><b>' + esc(tot) + "</b></div>";
    go.textContent = "Pay " + tot + " securely";
    var okM = cur.pre === "\u09F3" && !window.spGift;   /* a gift is paid online only: the link is created when the payment is confirmed */ $("#co-pm", m).hidden = !okM; pmSet(okM ? pmSaved() : "online");
    balUi();
    var gb = $(".co-cpgo", m), gi = $("#co-cpi"); gi.readOnly = !!cp; gb.textContent = cp ? "Remove" : "Apply"; gb.classList.toggle("on", !!cp);
  }
  /* Pay with balance: only for signed-in customers, when the balance feature is on and the total is in taka. */
  var BAL = null;
  function balLoad() {
    BAL = null; var se = sessEmail(); if (!se) return balUi();
    fetch("/api/account?a=wallet", { headers: { Authorization: "Bearer " + localStorage.getItem("sx_session") }, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { BAL = j && j.enabled !== false && typeof j.balance === "number" ? j.balance : null; balUi(); }).catch(function () { BAL = null; balUi(); });
  }
  function balUi() {
    var b = $(".co-bal", m); if (!b) return;
    var tot = cur ? Number(String(cur.price).replace(/[^\d.]/g, "")) || 0 : 0;
    /* Only offered when the balance covers the whole total. */
    if (BAL === null || !cur || cur.topup || cur.pre !== "৳" || !tot || BAL < tot) { b.hidden = true; return; }
    b.hidden = false; b.disabled = false; b.className = "co-bal"; b.textContent = "Pay with balance · ৳" + fmt(BAL) + " available";
  }
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function cpToggle(on) { $(".co-cp", m).hidden = !on; $(".co-cpt", m).hidden = on; $(".co-cpt", m).setAttribute("aria-expanded", on ? "true" : "false"); }
  function cpApply() {
    var msg = $(".co-cpm", m), gi = $("#co-cpi"), gb = $(".co-cpgo", m);
    if (cp) { cp = null; gi.value = ""; msg.textContent = ""; msg.className = "co-cpm"; paintSum(); return; }
    var code = gi.value.trim();
    if (!code) { msg.className = "co-cpm bad"; msg.textContent = "Enter a coupon code."; return; }
    gb.disabled = true; msg.className = "co-cpm"; msg.textContent = "Checking…";
    var se = sessEmail(), em = se || $("#co-e").value.trim();
    fetch("/api/checkout", { method: "POST", headers: se ? { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("sx_session") } : { "Content-Type": "application/json" }, body: JSON.stringify({ check: true, coupon: code, email: EMAIL.test(em) ? em : "", deal: (function () { try { return sessionStorage.getItem("sx_deal") || undefined; } catch (e) { return undefined; } })(), items: cur.items }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !(j.discount || j.cashback)) throw new Error(j.error || "Couldn't check the coupon. Please try again."); cp = { code: j.coupon, discount: j.discount || 0, cashback: j.cashback || 0 }; gi.value = j.coupon; msg.className = "co-cpm ok"; msg.textContent = j.cashback ? "Coupon applied. You get " + cur.pre + fmt(j.cashback) + " cashback on your StreamX balance after payment." : "Coupon applied. You save " + cur.pre + fmt(j.discount) + "."; paintSum(); }); })
      .catch(function (x) { msg.className = "co-cpm bad"; msg.textContent = x.message; })
      .then(function () { gb.disabled = false; });
  }
  function show(items, totalTxt, label) {
    var mt = String(totalTxt).match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/);
    cur = { items: items.map(function (x) { return { name: x.name, vr: x.vr || undefined, v: x.v, q: x.q || 1 }; }), price: totalTxt, label: label, rows: items, baseTxt: totalTxt, pre: mt ? mt[1] : "৳", base: mt ? Number(mt[2].replace(/,/g, "")) : 0, suf: mt ? mt[3] : "" };
    cur.unit = items.length === 1 && items[0].name === "ChatGPT" && /^Share/i.test(items[0].vr || "") && (items[0].q || 1) === 1 && cur.base > 0 && !cur.topup ? cur.base : 0;
    m.classList.remove("is-top"); $("#co-amt").hidden = true; $("#co-t").textContent = "Pay online";
    cp = null; $("#co-cpi").value = ""; $(".co-cpm", m).textContent = ""; $(".co-cpm", m).className = "co-cpm"; cpToggle(false);
    paintSum(); paintProf();
    var s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
    $("#co-n").value = s.n || ""; $("#co-p").value = splitPhone(s.p); $("#co-e").value = s.e || "";
    lockEmail(); nameBox(); balLoad(); er.textContent = ""; go.disabled = false; go.textContent = "Pay " + totalTxt + " securely";
    f.hidden = false; m.hidden = false; document.documentElement.style.overflow = "hidden"; setTimeout(function () { ($("#co-n").value ? $("#co-p") : $("#co-n")).focus(); }, 50); return true;
  }
  /* Add balance: the same checkout popup, with an amount picker. Pays online (EPS) or manually, like an order. */
  function topSet(n) {
    n = Math.floor(Number(n)) || 0;
    var ok = n >= 50 && n <= 20000;
    cur.topup = true; cur.items = []; cur.base = n; cur.baseTxt = "৳" + fmt(n); cur.price = cur.baseTxt;
    cur.rows = [{ label: "Balance top-up", q: 1, priceTxt: cur.baseTxt }]; cur.ok = ok;
    paintSum(); go.disabled = !ok; if (!ok) go.textContent = "Enter an amount to continue";
    document.querySelectorAll(".co-chip").forEach(function (c) { c.classList.toggle("on", Number(c.dataset.amt) === n); });
  }
  function topup(start) {
    cur = { topup: true, items: [], rows: [], pre: "৳", suf: "", price: "৳0", baseTxt: "৳0", base: 0, label: "Balance top-up" }; if (PQ) PQ.show([]);
    /* open first, then fill in: a problem with saved details must never leave the button doing nothing */
    cp = null; m.classList.add("is-top"); $("#co-amt").hidden = false; $("#co-t").textContent = "Add balance";
    f.hidden = false; m.hidden = false; document.documentElement.style.overflow = "hidden";
    try { cpToggle(false); } catch (x) {}
    try {
      var s = {}; try { s = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
      var tp = ""; try { tp = localStorage.getItem("sx_tp") || ""; } catch (e) {}
      $("#co-n").value = s.n || ""; $("#co-p").value = splitPhone(s.p || tp); lockEmail(); nameBox(); er.textContent = "";
    } catch (x) { if (window.console) console.error(x); }
    var ai = $("#co-amti"); ai.value = start || "";
    try { topSet(start || 0); } catch (x) { if (window.console) console.error(x); }
    setTimeout(function () { try { (ai.value ? $("#co-n") : ai).focus(); } catch (x) {} }, 50); return true;
  }
  window.spTopup = topup;
  m.addEventListener("click", function (e) { var c = e.target.closest && e.target.closest(".co-chip"); if (c) { $("#co-amti").value = c.dataset.amt; topSet(c.dataset.amt); } });
  m.addEventListener("input", function (e) { if (e.target.id === "co-amti") topSet(e.target.value); });
  function open(a) {
    var d; try { d = JSON.parse(a.dataset.buy); } catch (e) { return false; }
    var price = ($("b", a) || {}).textContent || (d.p > 0 ? "\u09F3" + fmt(d.p) : ""), label = d.n + (d.vr ? " · " + d.vr : "") + " · " + d.v;
    return show([{ name: d.n, vr: d.vr, v: d.v, q: 1, label: label, priceTxt: price }], price, label);
  }
  m.addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("button"); if (!t) return;
    if (t.classList.contains("co-cpt")) { cpToggle(true); setTimeout(function () { $("#co-cpi").focus(); }, 50); }
    else if (t.classList.contains("co-cpgo")) cpApply();
  });
  m.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.id === "co-cpi") { e.preventDefault(); cpApply(); } });
  window.spCheckout = show;
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("[data-buy]");
    if (a && !(e.metaKey || e.ctrlKey || e.shiftKey) && open(a)) e.preventDefault();
    else if (e.target === m || (e.target.closest && e.target.closest("[data-x]"))) close();
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !m.hidden) close(); });
  $(".co-bal", m).addEventListener("click", function () {
    if (!cur) return; var b = this, tot = Number(String(cur.price).replace(/[^\d.]/g, "")) || 0;
    if (BAL !== null && BAL < tot) { location.href = "/account/#balance"; return; }
    var name = $("#co-n").value.trim(), phone = fullPhone(), se = sessEmail(), email = se || $("#co-e").value.trim();
    if (name.length < 2) { er.textContent = "Please enter your name."; return; }
    if (!PHONE.test(phone)) { er.textContent = "Enter a valid mobile number for the selected country."; return; }
    if (!se) { er.textContent = "Please sign in to pay with balance."; return; }
    var pe = profErr(); if (pe) { er.textContent = pe; return; }
    er.textContent = ""; b.disabled = true; var old = b.textContent; b.textContent = "Paying…";
    try { localStorage.setItem(KEY, JSON.stringify({ n: name, p: phone, e: "" })); } catch (x) {}
    fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("sx_session") }, body: JSON.stringify({ name: name, phone: phone, email: email, tip: 0, coupon: cp ? cp.code : "", comment: "", wallet: true, deal: (function () { try { return sessionStorage.getItem("sx_deal") || undefined; } catch (e) { return undefined; } })(), items: cur.items, gift: window.spGift || undefined, profile: PQ && !window.spGift ? PQ.read() : undefined }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.redirectUrl) { if (typeof j.balance === "number") { BAL = j.balance; } throw new Error(j.error || "Could not pay with balance. Please try again."); } location.href = j.redirectUrl; }); })
      .catch(function (x) { er.textContent = x.message; b.disabled = false; b.textContent = old; balUi(); });
  });
  f.addEventListener("submit", function (e) {
    e.preventDefault(); if (!cur) return;
    if (cur.topup && !cur.ok) { er.textContent = "Enter an amount between ৳50 and ৳20,000."; return; }
    var name = $("#co-n").value.trim(), phone = fullPhone(), se = sessEmail(), email = se || $("#co-e").value.trim();
    if (name.length < 2) { er.textContent = "Please enter your name."; return; }
    if (!PHONE.test(phone)) { er.textContent = "Enter a valid mobile number for the selected country."; return; }
    if (!EMAIL.test(email)) { er.textContent = "Enter a valid email address."; return; }
    if (cur.topup && !se) { er.textContent = "Please sign in to add balance."; return; }
    var pe = profErr(); if (pe) { er.textContent = pe; return; }
    er.textContent = ""; go.disabled = true; go.textContent = "Opening secure payment…";
    try { localStorage.setItem(KEY, JSON.stringify({ n: name, p: phone, e: se ? "" : email })); } catch (x) {}
    fetch("/api/checkout", { method: "POST", headers: se ? { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("sx_session") } : { "Content-Type": "application/json" }, body: JSON.stringify({ name: name, phone: phone, email: email, tip: 0, coupon: cp ? cp.code : "", comment: "", deal: (function () { try { return sessionStorage.getItem("sx_deal") || undefined; } catch (e) { return undefined; } })(), items: cur.items, topup: cur.topup ? cur.base : undefined, gift: window.spGift || undefined, profile: PQ && !window.spGift ? PQ.read() : undefined }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.redirectUrl) throw new Error(j.error || "Online payment is unavailable right now. Please order on WhatsApp."); location.href = j.redirectUrl; }); })
      .catch(function (x) { er.textContent = x.message; go.disabled = false; go.textContent = "Pay " + cur.price + " securely"; });
  });
})();
