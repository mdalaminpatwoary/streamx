/* Owner page: orders, subscriptions, and how each customer signs in (account access). */
(function () {
  "use strict";
  var PROD = typeof PRODUCTS !== "undefined" ? PRODUCTS : [];
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var key = "", tok = ""; /* the admin key is only held while signing in; after that the page keeps a signed token that expires */ try { tok = sessionStorage.getItem("sx_tok") || ""; sessionStorage.removeItem("sx_admin"); } catch (e) {}
  /* Identical GET calls made at the same moment (sign-in asks for the vault twice, for instance) share one request. */
  var INF = {};
  var api = function (qs, opt) {
    var get = !opt || !opt.method || /^get$/i.test(opt.method), k = get ? String(qs || "") : "";
    if (get && INF[k]) return INF[k];
    var p = api0(qs, opt);
    if (get) { INF[k] = p; var done = function () { delete INF[k]; }; p.then(done, done); }
    return p;
  };
  var api0 = function (qs, opt) { opt = opt || {}; opt.headers = Object.assign({ "x-admin-key": key, "x-admin-token": tok, "Content-Type": "application/json" }, opt.headers || {}); return fetch("/api/admin" + (qs || ""), opt).then(function (r) { return r.json().catch(function () { return { error: r.ok ? "The server sent an unexpected reply (HTTP " + r.status + "). Your change may or may not have been saved: check Active Users before trying again." : "Server answered " + r.status + ". The API may not be deployed yet.", _bad: 1 }; }).then(function (j) { if (!r.ok || j._bad) { var e = new Error(j.error || "Error"); e.status = r.status; e.data = j; throw e; } return j; }); }); };
  var today = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10);
  var days = function (a, b) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000); };
  var isPrime = function (n) { return /prime video/i.test(n || ""); }, isSpot = function (n) { return /^spotify$/i.test(String(n || "").trim()); }, hasFs = function (n) { return isPrime(n) || isSpot(n); };
  var isGift = function (n) { return /gift card$/i.test(n || ""); };
  var isCombo = function (n) { return n === "Entertainment Combo"; }, COMBO_PARTS = ["Netflix", "Prime Video"];
  /* Devices are optional, so every service gets the Devices section (it used to need an exact catalog name match, so manual or renamed services never showed it). */
  var isStream = function () { return true; };

  /* ---------- Account access editor (used in the Add form and in the edit dialog) ---------- */
  var MODES = [
    ["email_pass", "Email + password", "✉️"], ["email_otp", "Email + OTP", "✉️"],
    ["phone_otp", "Number + OTP", "📱"], ["own", "Customer mail/number", "👤"]
  ];
  var MODE_NAME = { email_pass: "Email + password", email_otp: "Email + OTP", phone_otp: "Number + OTP", own: "Customer mail/number", phone_pass: "Number + password", number: "Number only", none: "Not set yet" };
  var VPN_C = [["IN", "India"], ["US", "United States"]];
  var CCS = [["BD", "+880", "Bangladesh"], ["IN", "+91", "India"]];
  var PLATS = [["web", "Web"], ["ios", "iOS"], ["android", "Android"], ["tablet", "Tablet"], ["tv", "TV"]];
  var vOpts = function (sel) { return '<option value="">Choose a country</option>' + VPN_C.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === sel ? " selected" : "") + ">" + esc(c[1]) + "</option>"; }).join(""); };
  var cOpts = function (sel) { return COUNTRIES.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === sel ? " selected" : "") + ">" + esc(c[1]) + "</option>"; }).join(""); };
  var uid = 0;
  /* "+8801712345678" -> {cc:"BD", local:"1712345678"} */
  function splitPhone(p) { p = String(p || "").replace(/[^\d+]/g, ""); if (/^\+?880/.test(p)) return { cc: "BD", local: p.replace(/^\+?880/, "") }; if (/^\+?91/.test(p)) return { cc: "IN", local: p.replace(/^\+?91/, "") }; return { cc: "BD", local: p.replace(/^\+/, "") }; }
  function giftRow(g, n) { return '<div class="adm-gr"><span class="adm-gn">' + n + '</span><input class="ac-in" data-g="amount" placeholder="Amount e.g. $10" value="' + esc(g.amount) + '" autocomplete="off"><input class="ac-in" data-g="code" placeholder="Redeem code" value="' + esc(g.code) + '" autocomplete="off"><button type="button" class="adm-x" data-grm aria-label="Remove card">✕</button></div>'; }
  function accessHTML(a, svc, multi) {
    a = a || {}; var g = a.gift || {}, v = a.vpn || {}, d = a.devices || {}, n = "m" + (++uid), mode = a.mode, ph = splitPhone(a.phone);
    if (mode === "phone_pass" || mode === "number") mode = "phone_otp"; else if (!MODE_NAME[mode] || mode === "none") mode = "email_pass";
    var stream = isStream(svc), devs = (d.items || []);
    return '<div class="adm-acc" data-svc="' + esc(svc) + '"' + (multi ? ' data-multi="1"' : "") + ">" +
      '<div class="adm-sec" data-only="login"><div class="adm-lab">How does the customer sign in?</div><div class="adm-modes">' + MODES.map(function (m) { return '<label class="adm-mode"><input type="radio" name="' + n + '" value="' + m[0] + '"' + (m[0] === mode ? " checked" : "") + '><span><i>' + m[2] + "</i>" + m[1] + "</span></label>"; }).join("") + "</div>" +
      '<div class="adm-grid2">' +
        '<div data-m="email_pass email_otp"><label>Account email</label><input class="ac-in" data-a="acct_email" value="' + esc(mode === "own" ? "" : a.email) + '" autocomplete="off"></div>' +
        '<div data-m="phone_otp"><label>Account number</label><div class="adm-ph"><select class="ac-in" data-a="acct_cc">' + CCS.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === ph.cc ? " selected" : "") + ">" + c[0] + " " + c[1] + "</option>"; }).join("") + '</select><input class="ac-in" data-a="acct_local" value="' + esc(ph.local) + '" inputmode="tel" placeholder="1712345678" autocomplete="off"></div></div>' +
        '<div data-m="email_pass"><label>Password</label><input class="ac-in" data-a="acct_pass" value="' + esc(a.password) + '" autocomplete="off"></div>' +
        '<div data-m="own"><label>Activated on <small>(mail or number, blank = customer\'s email)</small></label><input class="ac-in" data-a="own_val" value="' + esc(a.email || a.phone) + '" autocomplete="off"></div>' +
        '<div data-m="own"><label>' + "Family mail" + ' <small>(optional)</small></label><input class="ac-in" data-a="acct_family" value="' + esc(a.family) + '" autocomplete="off"></div>' +
        '<div data-m="email_pass email_otp phone_otp' + (/spotify/i.test(svc) ? " own" : "") + '"><label>Profile name <small>(optional)</small></label><input class="ac-in" data-a="acct_profile" value="' + esc(a.profile) + '" autocomplete="off"></div>' +
        '<div data-m="email_pass email_otp phone_otp"><label>Profile PIN <small>(optional)</small></label><input class="ac-in" data-a="acct_pin" value="' + esc(a.pin) + '" inputmode="numeric" autocomplete="off"></div>' +
      "</div>" +
      '<div class="adm-vpn"><label class="adm-sw"><input type="checkbox" data-a="vpn_required"' + (v.required ? " checked" : "") + '><b></b><span>VPN required</span></label><div class="adm-vc" hidden><span class="adm-flag"></span><select class="ac-in" data-a="vpn_country">' + vOpts(v.country) + "</select></div></div></div>" +
      (stream ? '<div class="adm-sec" data-only="login"><div class="adm-lab">Devices <small>(optional, shown to the customer, up to 3)</small></div><div class="adm-devs">' + [0, 1, 2].map(function (i) { var x = devs[i] || {}; return '<div class="adm-dev"><select class="ac-in" data-dt="' + i + '" aria-label="Device ' + (i + 1) + ' type"><option value="">Type</option>' + PLATS.map(function (p) { return '<option value="' + p[0] + '"' + (x.type === p[0] ? " selected" : "") + ">" + p[1] + "</option>"; }).join("") + '</select><input class="ac-in" data-dn="' + i + '" maxlength="120" placeholder="Device name" value="' + esc(x.name || "") + '" autocomplete="off"></div>'; }).join("") + '</div><div class="adm-lab2">Device login limit <small>(optional)</small></div><input class="ac-in adm-lim" data-a="dev_limit" type="number" min="1" max="20" placeholder="e.g. 3" value="' + esc(d.limit || "") + '"></div>' : "") +
      '<div class="adm-sec" data-only="gift" hidden><div class="adm-lab">Gift card' + (multi ? "s <small>(one order can hold several cards with different amounts)</small>" : "") + "</div>" +
        (multi ? '<div class="adm-glist">' + giftRow({}, 1) + '</div><button type="button" class="ac-btn ac-ghost ac-sm" data-gadd>+ Add another card</button><div style="margin-top:14px;max-width:260px"><label>Region</label><select class="ac-in" data-a="gift_region">' + cOpts(g.region || "US") + "</select></div>"
               : '<div class="adm-grid2"><div class="adm-wide"><label>Redeem code</label><input class="ac-in" data-a="gift_code" value="' + esc(g.code) + '" autocomplete="off"></div><div><label>Region</label><select class="ac-in" data-a="gift_region">' + cOpts(g.region || "US") + '</select></div><div><label>Amount</label><input class="ac-in" data-a="gift_amount" value="' + esc(g.amount) + '" placeholder="$10" autocomplete="off"></div></div>') +
        '<p class="ac-note">Valid for 6 months from the start date.</p></div></div>';
  }
  function syncAccess(root) {
    var svc = root.dataset.svc, gift = isGift(svc), mode = (root.querySelector("input[type=radio]:checked") || {}).value || "email_pass";
    root.querySelectorAll('[data-only="login"]').forEach(function (s) { s.hidden = gift; }); root.querySelector('[data-only="gift"]').hidden = !gift;
    root.querySelectorAll("[data-m]").forEach(function (d) { d.hidden = d.dataset.m.split(" ").indexOf(mode) < 0; });
    var vc = root.querySelector(".adm-vc"), on = root.querySelector('[data-a="vpn_required"]').checked; vc.hidden = !on;
    var cc = root.querySelector('[data-a="vpn_country"]').value; vc.querySelector(".adm-flag").innerHTML = cc ? flagImg(cc) : "";
  }
  /* Returns a message if something typed is not usable, otherwise "". */
  function accessError(root) {
    if (isGift(root.dataset.svc)) return "";
    var m = (root.querySelector("input[type=radio]:checked") || {}).value;
    if (m === "phone_otp") { var l = root.querySelector('[data-a="acct_local"]').value.replace(/\D/g, "").replace(/^0/, ""); if (l && l.length !== 10) return "Enter the 10-digit mobile number without the country code."; }
    return "";
  }
  function readAccess(root) {
    var q = function (k) { var e = root.querySelector('[data-a="' + k + '"]'); return e ? (e.type === "checkbox" ? e.checked : e.value.trim()) : ""; };
    if (isGift(root.dataset.svc)) {
      if (root.dataset.multi) return { gift_region: q("gift_region"), gifts: [].map.call(root.querySelectorAll(".adm-gr"), function (r) { return { amount: r.querySelector('[data-g="amount"]').value.trim(), code: r.querySelector('[data-g="code"]').value.trim() }; }).filter(function (g) { return g.amount; }) };
      return { gift_code: q("gift_code"), gift_region: q("gift_region"), gift_amount: q("gift_amount") };
    }
    var m = (root.querySelector("input[type=radio]:checked") || {}).value || "email_pass", em = m === "email_pass" || m === "email_otp", ph = m === "phone_otp", own = m === "own", pw = m === "email_pass", lg = !own;
    var local = q("acct_local").replace(/\D/g, "").replace(/^0/, ""), cc = q("acct_cc") === "IN" ? "+91" : "+880", ov = q("own_val");
    var out = { acct_mode: m, acct_email: em ? q("acct_email") : own && ov.indexOf("@") > -1 ? ov : "", acct_phone: ph ? (local ? cc + local : "") : own && ov && ov.indexOf("@") < 0 ? ov : "", acct_pass: pw ? q("acct_pass") : "", acct_profile: lg || /spotify/i.test(root.dataset.svc) ? q("acct_profile") : "", acct_pin: lg ? q("acct_pin") : "", acct_family: own ? q("acct_family") : "", vpn_required: q("vpn_required"), vpn_country: q("vpn_required") ? q("vpn_country") : "" };
    if (isStream(root.dataset.svc)) {
      var lim = parseInt(q("dev_limit"), 10), items = [0, 1, 2].map(function (i) { return { type: root.querySelector('[data-dt="' + i + '"]').value, name: root.querySelector('[data-dn="' + i + '"]').value.trim() }; }).filter(function (x) { return x.type || x.name; }).map(function (x) { return { type: x.type || "web", name: x.name }; });
      out.acct_devices = { items: items, limit: lim >= 1 && lim <= 20 ? lim : null };
    }
    return out;
  }
  document.addEventListener("change", function (e) { var r = e.target.closest(".adm-acc"); if (r) syncAccess(r); });
  document.addEventListener("click", function (e) {
    var add = e.target.closest("[data-gadd]"), rm = e.target.closest("[data-grm]");
    if (add) { var l = add.parentNode.querySelector(".adm-glist"); if (l.children.length < 20) { l.insertAdjacentHTML("beforeend", giftRow({}, l.children.length + 1)); l.lastChild.querySelector("input").focus(); } }
    if (rm) { var list = rm.closest(".adm-glist"); if (list.children.length > 1) { rm.closest(".adm-gr").remove(); [].forEach.call(list.children, function (r, i) { r.querySelector(".adm-gn").textContent = i + 1; }); } }
  });

  /* ---------- Add form ---------- */
  var P = PROD;
  $("#svc").innerHTML = P.map(function (p) { return "<option>" + esc(p.name) + "</option>"; }).join("");
  function plans() {
    var name = $("#svc").value, p = P.filter(function (x) { return x.name === name; })[0], o = [], gift = isGift(name);
    $("#pwrap").hidden = gift; $("#mwrap").hidden = gift;
    DUR = !gift && p.variants.every(function (v) { return v.plans.every(function (pl) { return /^\d+ (Month|Months|Year)$/.test(pl.v); }); });
    if (DUR) { /* every plan is just a length: pick the type here and the length with Months */
      $("#pln").innerHTML = p.variants.map(function (v, i) { return '<option value="' + i + '" data-m="1">' + esc(v.n) + "</option>"; }).join("");
      $("#pwrap").hidden = p.variants.length === 1;
    } else if (!gift) { p.variants.forEach(function (v) { v.plans.forEach(function (pl) { o.push({ t: (p.variants.length > 1 ? v.n + " · " : "") + pl.v, m: pl.m, p: pl.p }); }); }); $("#pln").innerHTML = o.map(function (x) { return '<option data-m="' + x.m + '" data-p="' + (Number(x.p) || 0) + '">' + esc(x.t) + "</option>"; }).join(""); }
    var box = $("#accbox");
    if (isCombo(name)) { /* the combo is two separate accounts: Netflix + Prime Video, each with its own login */
      box.innerHTML = COMBO_PARTS.map(function (n) { return '<div class="adm-part"><div class="adm-lab" style="margin:0 0 8px"><b>' + esc(n) + ' account</b></div>' + accessHTML({ mode: "email_pass" }, name, false) + "</div>"; }).join("");
    } else box.innerHTML = accessHTML({ mode: "email_pass" }, name, true);
    [].forEach.call(box.querySelectorAll(".adm-acc"), syncAccess);
  }
  var DUR = false, USDT_RATE = 120;
  var durLabel = function (n) { return n === 0.25 ? "1 Week" : n === 0.5 ? "14 Days" : n === 12 ? "1 Year" : n + " Month" + (n === 1 ? "" : "s"); };
  var curProd = function () { return P.filter(function (x) { return x.name === $("#svc").value; })[0]; };
  var setMon = function () { if (DUR) { $("#mon").value = $("#mon").value || "1"; } else { var o = $("#pln").selectedOptions[0]; if (o && o.dataset.m) $("#mon").value = o.dataset.m; } paintMon(); };
  /* The plan text that is saved: type + length ("Share Profile · 6 Months") */
  var RSMAP = null;   // merged reseller prices for the reseller picked in Add user
  var planText = function (mo) { var p = curProd(), o = $("#pln").selectedOptions[0]; if (DUR) return (p.variants.length > 1 && o ? p.variants[+o.value].n + " \u00b7 " : "") + durLabel(mo); return planLabel(o ? o.value : "", o ? +o.dataset.m : 1, mo); };
  function paintMon() { var n = +$("#mon").value; document.querySelectorAll("#mchips [data-mc]").forEach(function (b) { b.classList.toggle("on", +b.dataset.mc === n); }); $("#mchips").hidden = !DUR; paintHint(); }
  /* Website price for this plan and length, shown under the amount (you can type any amount) */
  /* Admin discount: "200" = \u09f3200 off, "10%" = ten percent off the price */
  function discOf(base) { var t = String(($("#af").discount || {}).value || "").trim(), n = parseFloat(t.replace(/[^0-9.]/g, "")); if (!(n > 0)) return 0; return Math.min(base, Math.round(/%/.test(t) ? base * n / 100 : n)); }
  function paintFs() { var w = document.querySelector('#af [name="first_slot"]'); if (!w) return; var box = w.closest(".adm-wide"); var nm = $("#svc").value, on = hasFs(nm); box.hidden = !on; if (!on) w.checked = false; var sm = box.querySelector("small"); if (sm) sm.textContent = isSpot(nm) ? "(the Activated mail is the account mail in the sheet)" : "(this customer gets the OTP for the shared account)"; }
  function paintHint() {
    var h = $("#phint"), mo = Math.floor(+$("#mon").value) || 0, p = curProd(), o = $("#pln").selectedOptions[0], bdt = 0, how = "";
    if (!p || isGift(p.name) || !o || mo < 1) { h.hidden = true; return; }
    if (DUR) {
      var v = p.variants[+o.value] || p.variants[0], ex = v.plans.filter(function (x) { return x.m === mo; })[0], one = v.plans.filter(function (x) { return x.m === 1; })[0];
      if (ex) { bdt = Number(ex.p) || 0; how = "Website price"; } else if (one) { bdt = (Number(one.p) || 0) * mo; how = "At the 1-month rate"; }
    } else { var pp = Number(o.dataset.p) || 0, pm = +o.dataset.m || 1; if (pp) { bdt = mo === pm ? pp : Math.round(pp / pm * mo); how = mo === pm ? "Website price" : "At this plan\u2019s rate"; } }
    var rv = $("#rsel") && $("#rsel").value;   // a reseller sale: the price comes from the reseller list
    if (rv && RSMAP) { var rk = $("#svc").value + "|" + planText(mo); if (RSMAP[rk] > 0) { bdt = RSMAP[rk]; how = "Reseller price"; } else if (bdt) how = "No reseller price set, normal price"; }
    if (!bdt) { h.hidden = true; return; }
    var dsc = discOf(bdt); if (dsc > 0) { how += " \u09f3" + bdt.toLocaleString("en-US") + " \u2212 discount \u09f3" + dsc.toLocaleString("en-US"); bdt = Math.max(0, bdt - dsc); }
    var usdt = /^binance/i.test(addF_pm().value), val = usdt ? Math.round(bdt / USDT_RATE * 100) / 100 : bdt;
    if (rv && how === "Reseller price" && $("#af").price.dataset.man !== "1") $("#af").price.value = val;
    h.innerHTML = how + ": <b>\u09f3" + bdt.toLocaleString("en-US") + "</b>" + (usdt ? " \u2248 <b>" + val + " USDT</b>" : "") + ' <button type="button" data-useprice="' + val + '">Use ' + (usdt ? val + " USDT" : "\u09f3" + bdt.toLocaleString("en-US")) + "</button>"; h.hidden = false;
  }
  var addF_pm = function () { return document.querySelector('#af [name="pay_method"]'); };
  $("#svc").addEventListener("change", function () { plans(); $("#mon").value = ""; setMon(); }); $("#pln").addEventListener("change", setMon); $("#mon").addEventListener("input", paintMon);
  $("#mchips").addEventListener("click", function (e) { var b = e.target.closest("[data-mc]"); if (b) { $("#mon").value = b.dataset.mc; paintMon(); } });
  $("#phint").addEventListener("click", function (e) { var b = e.target.closest("[data-useprice]"); if (b) { $("#af").price.value = b.dataset.useprice; } });
  addF_pm().addEventListener("change", paintHint); $("#af").discount.addEventListener("input", paintHint);
  $("#svc").addEventListener("change", paintFs);
  /* Supplier: JioHotstar only, kept for you (sheet), never shown to the customer */
  function supOn() { var n = $("#svc").value, own = $("#af").querySelector('input[type=radio][value=own]:checked'); return n === "JioHotstar" || (n === "Spotify" && !!own); }
  function paintSup() { var w = $("#supw"); if (w) { w.hidden = !supOn(); if (w.hidden && $("#af").supplier) $("#af").supplier.value = ""; } }
  $("#af").addEventListener("change", function (e) { if (e.target && e.target.type === "radio") paintSup(); });
  $("#svc").addEventListener("change", function () { setTimeout(paintSup, 0); }); $("#af").addEventListener("reset", function () { setTimeout(paintSup, 0); }); paintSup();
  /* ---------- Vault pick: Netflix Single Slot / Combo Pack 3 take a ready account from the vault; Share Profile / Combo Pack 1 take a shared account with a free slot ---------- */
  var vSel = null, vC = { single: null, share: null, chatgpt: null }, vAt = 0, vBusy = false, vErr = { single: false, share: false, chatgpt: false }, vHold = 0;
  var gptPlanKind = function () { var o = $("#pln").selectedOptions[0], t = o ? o.textContent : ""; return /renew/i.test(t) && !/ready-?made|non-?renew/i.test(t) ? "renewable" : "ready"; };
  var vKind = function () {
    var n = $("#svc").value, o = $("#pln").selectedOptions[0], t = o ? o.textContent : "";
    if (n === "ChatGPT") return /^share/i.test(t.trim()) ? "chatgpt" : "";
    if (n === "Netflix") return /single/i.test(t) ? "single" : /share/i.test(t) ? "share" : "";
    if (isCombo(n)) return /^pack\s*3\b/i.test(t) ? "single" : /^pack\s*1\b/i.test(t) ? "share" : "";
    return "";
  };
  var vRoot = function () { return $("#accbox").querySelector(".adm-acc"); };
  function vFields(c) {   /* fills (or empties) the login fields of the Netflix account and locks them while a vault account is used */
    var r = vRoot(); if (!r) return;
    if (c) { var rad = r.querySelector('input[type=radio][value="' + (c.kind === "share" || c.ck === "renewable" ? "email_otp" : "email_pass") + '"]'); if (rad) rad.checked = true; syncAccess(r); }
    [["acct_email", "email"], ["acct_pass", "password"], ["acct_profile", "profile"], ["acct_pin", "pin"]].forEach(function (k) { var e = r.querySelector('[data-a="' + k[0] + '"]'); if (e) { e.value = c ? (c[k[1]] || "") : ""; e.readOnly = !!c; } });
  }
  function vReset() { if (vSel) { vSel = null; vFields(null); } }
  function vLoad() {
    if (vBusy) return; vBusy = true;
    var vFail = { single: false, share: false, chatgpt: false }, gs = /ChatGPT/i.test($("#svc").value);
    Promise.all([api("?view=vault").catch(function () { vFail.single = true; return { rows: [] }; }), api("?view=share").catch(function () { vFail.share = true; return { rows: [] }; }), (gs ? api("?view=chatgpt") : Promise.resolve({ rows: [] })).catch(function () { vFail.chatgpt = true; return { rows: [] }; })]).then(function (r) {
      vErr = vFail; vHold = ((r[1].rows || []).filter(function (a) { return a.active && /netflix/i.test(a.service); }).reduce(function (t, a) { return t + (a.customers || []).filter(function (c) { return String(c.end_date) < new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10); }).length; }, 0));
      vC.single = (r[0].rows || []).filter(function (v) { return v.status === "ready" && /^netflix$/i.test(v.service) && /single/i.test(v.plan); }).map(function (v) { return Object.assign({ kind: "single" }, v); });
      vC.share = (r[1].rows || []).filter(function (a) { return a.active && a.used < a.slots && /netflix/i.test(a.service); }).map(function (a) { return Object.assign({ kind: "share" }, a); });
      var td2 = new Date(Date.now() + 6 * 3600e3).toISOString().slice(0, 10), gi = 0;
      vC.chatgpt = !gs ? null : (r[2].rows || []).map(function (a) { var act = a.customers.filter(function (c) { return String(c.end_date) >= td2; }).length; return { kind: "chatgpt", ck: a.kind, id: 0, email: a.email, password: a.kind === "renewable" ? "" : a.password, used: act, slots: 12, bad: !!(a.stock && a.stock.status === "needs_password") || (a.kind !== "renewable" && !a.password) }; }).filter(function (a) { return !a.bad && a.used < 12; }).sort(function (x, y) { return y.used - x.used; }).map(function (a) { a.id = ++gi; return a; });
      vAt = Date.now(); vBusy = false; paintVault();
    });
  }
  function paintVault() {
    var box = $("#vpick"); if (!box) return;
    var kind = vKind();
    if (!kind) { vReset(); box.hidden = true; box.innerHTML = ""; return; }
    if (vSel && vSel.kind !== kind) vReset();
    box.hidden = false;
    var title = kind === "share" ? "Shared accounts" : kind === "chatgpt" ? "ChatGPT accounts" : "Account vault";
    if (vC[kind] === null || Date.now() - vAt > 30000) { box.innerHTML = '<div class="adm-vp"><span class="adm-vh"><b>' + title + '</b></span><p class="adm-hint">Checking for an available account\u2026</p></div>'; vLoad(); return; }
    if (vSel) {
      box.innerHTML = '<div class="adm-vp on"><span class="adm-vh"><b>' + (kind === "share" ? "Using a shared account" : "Using a vault account") + '</b><em class="adm-pill ok">Selected</em></span><p><b>' + esc(vSel.email) + "</b>" + (vSel.profile ? " \u00b7 profile " + esc(vSel.profile) : "") + (kind === "share" || kind === "chatgpt" ? " \u00b7 slot " + (vSel.used + 1) + " of " + vSel.slots : "") + "</p><p class=\"adm-hint\">" +
        (kind === "chatgpt" ? "Login filled in below. It takes one of the 12 slots on this account when you press Add user." : kind === "share" ? "Login filled in below. It takes one slot on this account when you press Add user." : "Login filled in below. When you press Add user it is saved on the customer and the account leaves the vault.") + '</p><button type="button" class="ac-btn ac-ghost ac-sm" data-vclear>Choose a different account</button></div>';
      return;
    }
    var L = kind === "chatgpt" ? (vC.chatgpt || []).filter(function (a) { return a.ck === gptPlanKind(); }) : vC[kind];
    if (!L.length && vErr[kind]) { box.innerHTML = '<div class="adm-vp"><span class="adm-vh"><b>' + title + '</b><em class="adm-pill warn">Not checked</em></span><p class="adm-hint">Could not load the list, so I cannot tell if an account is free. Try again, or fill the login below by hand.</p><button type="button" class="ac-btn ac-ghost ac-sm" data-vretry>Check again</button></div>'; return; }
    if (!L.length && kind === "chatgpt") { box.innerHTML = '<div class="adm-vp"><span class="adm-vh"><b>' + title + '</b><em class="adm-pill">None free</em></span><p class="adm-hint">No ' + (gptPlanKind() === "renewable" ? "Renewable" : "Ready-made") + ' ChatGPT account has a free slot (or its password is missing). Fill the login below by hand.</p></div>'; return; }
    if (!L.length) { box.innerHTML = '<div class="adm-vp"><span class="adm-vh"><b>' + title + '</b><em class="adm-pill">' + (kind === "share" ? "Full" : "Empty") + '</em></span><p class="adm-hint">' + (kind === "share" ? "All shared Netflix accounts are full right now." + (vHold ? " " + vHold + " expired customer(s) are still holding a slot: delete them in Shared accounts to free it." : "") : "No ready Netflix Single Slot account right now.") + " Fill the login below by hand.</p></div>"; return; }
    box.innerHTML = '<div class="adm-vp"><span class="adm-vh"><b>' + title + '</b><em class="adm-pill ok">' + L.length + (kind === "share" || kind === "chatgpt" ? " with free slots" : " ready") + '</em></span><p class="adm-hint">' + (kind === "chatgpt" ? "Pick an account with a free slot and the login is filled in for you. Fullest accounts are listed first." : kind === "share" ? "Pick an account with a free slot and the login (email, profile, PIN) is filled in for you." : "A Single Slot account is waiting. Use it and the login is filled in for you, then it leaves the vault when you add the user.") + "</p>" +
      '<div class="adm-vrow"><select class="ac-in" data-vsel>' + L.map(function (v) { return '<option value="' + v.id + '">' + esc(v.email) + (v.profile ? " \u00b7 " + esc(v.profile) : "") + (kind === "share" || kind === "chatgpt" ? " \u00b7 " + v.used + "/" + v.slots + " used" : v.prev_customer ? " \u00b7 was " + esc(v.prev_customer) : "") + "</option>"; }).join("") + '</select><button type="button" class="ac-btn" data-vuse>Use this account</button></div></div>';
  }
  $("#vpick").addEventListener("click", function (e) {
    var kind = vKind();
    if (e.target.closest("[data-vuse]")) { var id = +($("#vpick").querySelector("[data-vsel]") || {}).value, c = (vC[kind] || []).filter(function (v) { return v.id === id; })[0]; if (!c) return; vSel = c; vFields(c); paintVault(); }
    else if (e.target.closest("[data-vretry]")) { vC.single = vC.share = vC.chatgpt = null; vAt = 0; paintVault(); }
    else if (e.target.closest("[data-vclear]")) { vReset(); vC.single = vC.share = vC.chatgpt = null; paintVault(); }
  });
  $("#svc").addEventListener("change", function () { vSel = null; if (/ChatGPT/i.test($("#svc").value) && vC.chatgpt === null) vAt = 0; paintVault(); }); $("#pln").addEventListener("change", function () { if (vSel && vSel.kind !== vKind()) vReset(); paintVault(); });
  $("#af").addEventListener("reset", function () { vSel = null; vC.single = vC.share = vC.chatgpt = null; setTimeout(paintVault, 30); });
  plans(); setMon(); paintFs(); paintVault();

  /* ---------- Returning customer lookup (Add form) ---------- */
  var addF = $("#af"), emIn = addF.email, sugBox = $("#sug"), retBox = $("#ret"), sugT = 0, sugSeq = 0, SUG = [], RET = null;

  /* ---------- Add user: graphic layer (service tiles, plan chips, step badges). The real fields stay underneath, so every existing rule still applies. ---------- */
  var svTile = function (name, big) {
    var pr = P.filter(function (x) { return x.name === name; })[0] || {}, col = pr.color || "#1e2545", L = null;
    try { L = typeof LOGOS !== "undefined" && typeof LOGO_OF !== "undefined" ? LOGOS[LOGO_OF[name]] : null; } catch (e) { L = null; }
    var inner = L ? '<svg viewBox="' + L.vb + '" fill="' + L.fg + '" aria-hidden="true"><path d="' + L.p + '"/></svg>' : "<b>" + esc(String(name).charAt(0)) + "</b>";
    return '<span class="svt-lg' + (big ? " big" : "") + '" style="background:' + (L ? L.bg : col) + '">' + inner + "</span>";
  };
  var RECK = "sxAdmRecentSvc", getRec = function () { try { return JSON.parse(localStorage.getItem(RECK) || "[]").filter(function (n) { return PROD.some(function (x) { return x.name === n; }); }); } catch (e) { return []; } };
  var pushRec = function (n) { try { var a = getRec().filter(function (x) { return x !== n; }); a.unshift(n); localStorage.setItem(RECK, JSON.stringify(a.slice(0, 6))); } catch (e) { /* optional */ } };
  function paintRail() {
    var box = $("#svcrail"); if (!box) return;
    var cur = $("#svc").value, rec = getRec(), pop = PROD.filter(function (x) { return x.cat !== "18+"; }).slice(0, 10).map(function (x) { return x.name; }), seen = {}, list = [];
    rec.concat(pop).forEach(function (n) { if (!seen[n] && list.length < 10) { seen[n] = 1; list.push(n); } });
    if (cur && !seen[cur]) list.unshift(cur);
    box.innerHTML = list.map(function (n) { return '<button type="button" class="svt' + (n === cur ? " on" : "") + '" data-svn="' + esc(n) + '" aria-pressed="' + (n === cur) + '" title="' + (rec.indexOf(n) >= 0 ? "Recently used" : "Popular") + '">' + svTile(n) + "<span>" + esc(n) + "</span></button>"; }).join("");
  }
  function paintPlans() {
    var box = $("#planchips"), sel = $("#pln"); if (!box || !sel) return;
    var os = [].slice.call(sel.options), use = os.length > 1 && os.length <= 8;
    box.hidden = !use; sel.style.display = use ? "none" : "";
    if (!use) { box.innerHTML = ""; return; }
    box.innerHTML = os.map(function (o, i) { var pr = Number(o.dataset.p) || 0; return '<button type="button" class="plb' + (o.selected ? " on" : "") + '" data-pi="' + i + '" aria-pressed="' + !!o.selected + '"><b>' + esc(o.textContent) + "</b>" + (pr ? "<small>\u09f3" + pr.toLocaleString("en-US") + "</small>" : "") + "</button>"; }).join("");
  }
  function paintSteps() {
    var ok = function (n, v) { var e = document.querySelector('#af [data-step="' + n + '"]'); if (e) e.classList.toggle("done", !!v); };
    var f = addF, em = /^\S+@\S+\.\S+$/.test((f.email.value || "").trim());
    ok(1, em); ok(2, !!$("#svc").value && (isGift($("#svc").value) || !!$("#pln").value)); ok(3, !!(f.price.value || "").trim());
    var r = vRoot(), a = r && r.querySelector('[data-a="acct_email"],[data-a="acct_phone"]'); ok(4, !!(vSel || (a && a.value.trim())));
  }
  (function () {
    [].forEach.call(document.querySelectorAll("#af .adm-sec"), function (sec, i) {
      var lab = sec.querySelector(":scope > .adm-lab"); if (!lab) return;
      var m = /^(\d)\s*\u00b7\s*/.exec(lab.firstChild && lab.firstChild.nodeType === 3 ? lab.firstChild.nodeValue : "");
      if (m) { lab.firstChild.nodeValue = lab.firstChild.nodeValue.replace(m[0], ""); lab.insertAdjacentHTML("afterbegin", '<span class="adm-stepn" aria-hidden="true">' + m[1] + "</span>"); sec.setAttribute("data-step", m[1]); }
    });
    $("#svcrail").addEventListener("click", function (e) { var b = e.target.closest("[data-svn]"); if (!b) return; $("#svc").value = b.dataset.svn; $("#svc").dispatchEvent(new Event("change", { bubbles: true })); });
    $("#planchips").addEventListener("click", function (e) { var b = e.target.closest("[data-pi]"); if (!b) return; $("#pln").selectedIndex = +b.dataset.pi; $("#pln").dispatchEvent(new Event("change", { bubbles: true })); });
    $("#svc").addEventListener("change", function () { pushRec($("#svc").value); setTimeout(function () { paintRail(); paintPlans(); paintSteps(); }, 0); });
    $("#pln").addEventListener("change", function () { setTimeout(function () { paintPlans(); paintSteps(); }, 0); });
    $("#af").addEventListener("reset", function () { setTimeout(function () { paintRail(); paintPlans(); paintSteps(); }, 40); });
    $("#af").addEventListener("input", function () { paintSteps(); });
    $("#af").addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); var sb = $("#asub"); if (sb) sb.click(); } });
    setTimeout(function () { paintRail(); paintPlans(); paintSteps(); }, 0);
  })();
  var todayBD = function () { return new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); };
  function hideSug() { sugBox.hidden = true; }
  function setIfEmpty(el, v) { if (v && !el.value.trim()) el.value = v; }
  function fillCustomer(c) { emIn.value = c.email; setIfEmpty(addF.name, c.name); setIfEmpty(addF.phone, c.phone); setIfEmpty(addF.wa, c.wa_name); hideSug(); lookup(); }
  function paintRet() {
    if (!RET) { retBox.hidden = true; addRefresh(); return; }
    if (!RET.c) { retBox.className = "adm-ret new"; retBox.innerHTML = "<span>New customer</span>"; retBox.hidden = false; addRefresh(); return; }
    var c = RET.c, svc = addF.service.value, t = todayBD(), dup = RET.subs.filter(function (r) { return r.service === svc && r.end_date >= t; })[0], h = "<span><b>Returning customer</b> " + esc(c.name || "") + (c.phone ? " · " + esc(c.phone) : "") + " · " + c.subs + " order" + (c.subs === 1 ? "" : "s") + (c.active ? " · " + c.active + " active" : "") + "</span>";
    if ((c.name && !addF.name.value.trim()) || (c.phone && !addF.phone.value.trim()) || (c.wa_name && !addF.wa.value.trim())) h += '<button type="button" class="ac-btn ac-ghost ac-sm" data-fillc>Fill details</button>';
    if (dup) h += '<span class="adm-retw">Already has an active ' + esc(svc) + " plan until " + esc(dup.end_date) + "</span>";
    retBox.className = "adm-ret"; retBox.innerHTML = h; retBox.hidden = false; addRefresh();
  }
  function lookup() {
    var v = emIn.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { RET = null; paintRet(); return; }
    var my = ++sugSeq;
    Promise.all([api("?view=customers&q=" + encodeURIComponent(v)), api("?q=" + encodeURIComponent(v))]).then(function (r) {
      if (my !== sugSeq) return;
      var c = (r[0].rows || []).filter(function (x) { return String(x.email).toLowerCase() === v; })[0] || null;
      RET = { c: c, subs: (r[1].rows || []).filter(function (x) { return String(x.email).toLowerCase() === v; }) };
      if (c || RET.subs.length) { var pick = function (k) { var v = c && c[k]; if (v) return v; var m = RET.subs.filter(function (x) { return x[k]; })[0]; return m ? m[k] : ""; }; c = c || { email: v, subs: RET.subs.length, active: 0 }; c.name = pick("name"); c.phone = pick("phone"); c.wa_name = pick("wa_name"); RET.c = c; setIfEmpty(addF.name, c.name); setIfEmpty(addF.phone, c.phone); setIfEmpty(addF.wa, c.wa_name); } /* known email: fill only the customer details (section 1), from the profile or the latest order */
      paintRet();
    }).catch(function () { RET = null; paintRet(); });
  }
  emIn.addEventListener("input", function () {
    clearTimeout(sugT); RET = null; paintRet(); var v = emIn.value.trim();
    if (v.length < 3) { hideSug(); return; }
    sugT = setTimeout(function () {
      var my = ++sugSeq;
      api("?view=customers&q=" + encodeURIComponent(v)).then(function (d) {
        if (my !== sugSeq) return; SUG = (d.rows || []).slice(0, 6);
        if (!SUG.length || (SUG.length === 1 && String(SUG[0].email).toLowerCase() === v.toLowerCase())) { hideSug(); lookup(); return; }
        sugBox.innerHTML = SUG.map(function (c, i) { return '<button type="button" role="option" data-si="' + i + '"><b>' + esc(c.email) + "</b><small>" + esc(c.name || "No name") + (c.phone ? " · " + esc(c.phone) : "") + " · " + c.subs + " order" + (c.subs === 1 ? "" : "s") + (c.active ? " · " + c.active + " active" : "") + "</small></button>"; }).join("");
        sugBox.hidden = false;
      }).catch(hideSug);
    }, 250);
  });
  sugBox.addEventListener("mousedown", function (e) { var b = e.target.closest("[data-si]"); if (b) { e.preventDefault(); fillCustomer(SUG[+b.dataset.si]); } });
  emIn.addEventListener("blur", function () { setTimeout(function () { hideSug(); if (RET === null) lookup(); }, 150); });
  emIn.addEventListener("keydown", function (e) { if (e.key === "Escape") hideSug(); });
  retBox.addEventListener("click", function (e) { if (e.target.closest("[data-fillc]") && RET && RET.c) { setIfEmpty(addF.name, RET.c.name); setIfEmpty(addF.phone, RET.c.phone); setIfEmpty(addF.wa, RET.c.wa_name); paintRet(); } });
  $("#svc").addEventListener("change", paintRet);
  addF.addEventListener("reset", function () { RET = null; hideSug(); paintRet(); });

  /* Add user: live summary, payment chips, "added" card */
  var PMO = false, MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function addMonthsIso(iso, m) { var p = iso.split("-").map(Number), t = new Date(Date.UTC(p[0], p[1] - 1 + m, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(p[2], last)); return t.toISOString().slice(0, 10); }
  function endForIso(svc, iso, m) { m = Number(m); var per = svc === "Zoom Pro" ? 28 : 0; if (per || (m > 0 && m < 1)) return new Date(Date.parse(iso + "T00:00:00Z") + Math.round(m * (per || 28)) * 86400000).toISOString().slice(0, 10); return addMonthsIso(iso, m); }
  function fmtD(iso) { var p = String(iso).split("-"); return p.length === 3 ? +p[2] + " " + MONS[+p[1] - 1] + " " + p[0] : iso; }
  function paintPm() {
    var s = addF.pay_method, v = s.value, known = false;
    [].forEach.call(document.querySelectorAll("#pmchips [data-pm]"), function (b) { var k = b.dataset.pm; if (k === "__o") return; var on = v === k; if (on) known = true; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    var other = (!!v && !known) || PMO, ob = document.querySelector('#pmchips [data-pm="__o"]');
    if (ob) { ob.classList.toggle("on", other); ob.setAttribute("aria-pressed", other ? "true" : "false"); }
    s.style.display = other ? "" : "none";
  }
  function addRefresh() {
    paintPm();
    var box = $("#asumb"); if (!box) return;
    try {
      var f = addF, svc = f.service.value, gift = isGift(svc), o = f.plan.selectedOptions[0], n = Number(f.months.value),
        mo = (n > 0 && n < 1 ? Math.round(n * 100) / 100 : Math.floor(n)) || (o ? +o.dataset.m : 1) || 1,
        t = todayBD(), run = RET && RET.subs.filter(function (r) { return r.service === svc && r.end_date >= t; }).map(function (r) { return r.end_date; }).sort().pop(),
        st = f.start.value || run || t, end = gift ? "" : endForIso(svc, st, mo),
        nm = f.name.value.trim(), em = f.email.value.trim(), price = f.price.value.trim(), pm = f.pay_method.value, usdt = /^binance/i.test(pm), later = f.pay_later && f.pay_later.checked, due = f.pay_due && f.pay_due.value;
      var row = function (k, v) { return '<div class="adm-asr"><span>' + k + "</span><div>" + v + "</div></div>"; }, h = "";
      h += '<div class="adm-sumhd">' + svTile(svc, true) + "<div><b>" + esc(svc) + "</b>" + (gift ? "" : "<small>" + esc(planText(mo)) + "</small>") + "</div>" + (price ? '<em>' + (usdt ? esc(price) + " USDT" : "\u09f3" + esc(price)) + "</em>" : "") + "</div>";
      h += row("Customer", em || nm ? "<b>" + esc(nm || em) + "</b>" + (nm && em ? "<small>" + esc(em) + "</small>" : "") : '<span class="adm-sx">Enter an email</span>');
      h += row("Plan", "<b>" + esc(svc) + "</b>" + (gift ? "" : "<small>" + esc(planText(mo)) + "</small>"));
      if (!gift) h += row("Runs", "<b>" + esc(fmtD(st)) + " \u2192 " + esc(fmtD(end)) + "</b>" + (run && !f.start.value ? "<small>Starts when the current plan ends</small>" : ""));
      h += row("Amount", price ? "<b>" + (usdt ? esc(price) + " USDT" : "\u09f3" + esc(price)) + "</b>" + (later ? "<small>Pay later" + (due ? " \u00b7 by " + esc(fmtD(due)) : "") + "</small>" : "") : '<span class="adm-sx">' + (later ? "Pay later" + (due ? " \u00b7 by " + esc(fmtD(due)) : "") : "Not entered") + "</span>");
      h += row("Paid with", pm ? "<b>" + esc(pm) + "</b>" : '<span class="adm-sx">Not recorded</span>');
      var w = []; if (em) { if (!nm) w.push("No name yet. Adding one helps us know who a code email or a message belongs to."); if (!f.phone.value.trim()) w.push("No mobile number."); }
      if (w.length) h += '<ul class="adm-sw2">' + w.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
      box.innerHTML = h; try { paintSteps(); } catch (e2) { /* steps are decoration */ }
    } catch (e) { box.innerHTML = ""; }
  }
  function addDone(b, d) {
    var el = $("#adone"); if (!el) return; var r = d.row || {}, end = r.end_date || "", who = b.name || b.email, first = String(b.name || "").trim().split(/\s+/)[0],
      txt = "Hi" + (first ? " " + first : "") + ", your " + b.service + (b.plan && b.plan !== "Gift card" ? " (" + b.plan + ")" : "") + " is active" + (end ? " until " + fmtD(end) : "") + ". You can see it any time in My account: https://streamx.bd/account/ . Thank you for choosing StreamX!";
    el.dataset.txt = txt;
    el.innerHTML = '<div class="adm-dk"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg></div><div><b>Added</b><small>' + esc(who) + " \u00b7 " + esc(b.service) + (end ? " \u00b7 expires " + esc(fmtD(end)) : "") + '</small></div><div class="adm-db"><button type="button" class="ac-btn ac-sm" data-ad="copy">Copy message</button><button type="button" class="ac-btn ac-ghost ac-sm" data-ad="new">Add another</button></div>';
    el.hidden = false; PMO = false;
  }
  $("#adone").addEventListener("click", function (e) {
    var b = e.target.closest("[data-ad]"); if (!b) return;
    if (b.dataset.ad === "new") { this.hidden = true; $("#am").textContent = ""; addF.scrollIntoView({ behavior: "smooth", block: "start" }); emIn.focus(); return; }
    var t = this.dataset.txt || "", ok = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy message"; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { window.prompt("Copy this message:", t); }); else window.prompt("Copy this message:", t);
  });
  $("#pmchips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-pm]"); if (!b) return; var s = addF.pay_method;
    if (b.dataset.pm === "__o") PMO = !PMO; else { PMO = false; s.value = s.value === b.dataset.pm ? "" : b.dataset.pm; s.dispatchEvent(new Event("change", { bubbles: true })); }
    addRefresh();
  });
  /* Loading state on the Add user button: follows the hidden form button, which the save handler disables while the request runs */
  (function () {
    var hb = addF.querySelector('[type="submit"]'), ab = $("#asub"); if (!hb || !ab || !window.MutationObserver) return;
    new MutationObserver(function () {
      var on = hb.disabled; ab.classList.toggle("is-load", on); ab.disabled = on; ab.textContent = on ? "Adding\u2026" : "Add user"; ab.setAttribute("aria-busy", on ? "true" : "false"); addF.setAttribute("aria-busy", on ? "true" : "false");
      if (on) { var d = $("#adone"), u = $("#adup"); if (d) d.hidden = true; if (u) u.hidden = true; $("#am").textContent = ""; }
    }).observe(hb, { attributes: true, attributeFilter: ["disabled"] });
  })();
  $("#asub").addEventListener("click", function () { var sb = addF.querySelector('[type="submit"]'); if (sb && sb.disabled) return; addF.requestSubmit(); });
  addF.addEventListener("input", function () { var d = $("#adone"); if (d) d.hidden = true; var u = $("#adup"); if (u) u.hidden = true; addRefresh(); });
  addF.addEventListener("change", addRefresh);
  addF.addEventListener("reset", function () { PMO = false; setTimeout(addRefresh, 0); });
  /* Same customer, same service, still running: ask before adding a second entry */
  var DUPOK = false;
  addF.addEventListener("submit", function (e) {
    if (DUPOK) { DUPOK = false; return; }
    var svc = addF.service.value; if (!RET || !RET.subs || isGift(svc)) return;
    var t = todayBD(), same = RET.subs.filter(function (r) { return r.service === svc && r.end_date >= t; }); if (!same.length) return;
    var n = Number(addF.months.value), mo = (n > 0 && n < 1 ? Math.round(n * 100) / 100 : Math.floor(n)) || 1, pl = ""; try { pl = planText(mo); } catch (x) {}
    var twin = same.filter(function (r) { return pl && r.plan === pl; })[0], r0 = twin || same[0], box = $("#adup");
    e.preventDefault(); e.stopImmediatePropagation();
    box.className = "adm-dup" + (twin ? " hard" : "");
    box.innerHTML = "<b>" + (twin ? "This looks like the same order" : "Already has an active " + esc(svc) + " plan") + "</b><small>" + esc(r0.plan || svc) + " \u00b7 runs until " + esc(fmtD(r0.end_date)) + (same.length > 1 ? " (+" + (same.length - 1) + " more active)" : "") + ". Adding this creates a second entry. Only continue for a renewal or an extra slot; otherwise it is the same order twice.</small>" +
      '<div class="adm-db"><button type="button" class="ac-btn ac-sm" data-du="go">Add anyway</button><button type="button" class="ac-btn ac-ghost ac-sm" data-du="no">Cancel</button></div>';
    box.hidden = false; $("#adone").hidden = true; $("#am").textContent = ""; box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
  $("#adup").addEventListener("click", function (e) {
    var b = e.target.closest("[data-du]"); if (!b) return; this.hidden = true;
    if (b.dataset.du === "go") { DUPOK = true; addF.requestSubmit(); }
  });
  setTimeout(addRefresh, 0);

  /* ---------- Subscriptions ---------- */
  function accSummary(s) {
    var a = s.access || {}, g = a.gift || {}, v = a.vpn || {}, h = "";
    if (isGift(s.service)) return '<span class="adm-pill ' + (g.code ? "ok" : "warn") + '">' + (g.code ? "Code added" : "Code needed") + "</span>" + (g.amount ? '<span class="adm-pill">' + esc(g.amount) + (g.region ? " · " + esc(g.region) : "") + "</span>" : "");
    var m = a.mode || "none"; h = '<span class="adm-pill ' + (m === "none" ? "warn" : "ok") + '">' + esc(MODE_NAME[m] || m) + "</span>";
    var who = /phone|number/.test(m) ? a.phone : (a.email || a.phone); if (who) h += '<small class="adm-who">' + esc(who) + "</small>";
    if (v.required) h += '<span class="adm-pill">VPN ' + (v.country ? flagImg(v.country) + " " + esc(v.country) : "") + "</span>";
    if (a.family) h += '<small class="adm-who">' + "Family mail" + ': ' + esc(a.family) + "</small>";
    if (s.supplier) h += '<small class="adm-who">Supplier: ' + esc(s.supplier) + "</small>";
    return h;
  }
  function list() {
    api("?q=" + encodeURIComponent($("#q").value.trim())).then(function (d) {
      $("#gate").hidden = true; $("#panel").hidden = false; orders(); mpLoad(); notices(); reviews(); rwList(); coupons(); balance(); vaultList(); custs(); prodPrefetch();
      var by = $("#sortby").value, cmp = {
        unpaid: function (a, b) { return (b.unpaid ? 1 : 0) - (a.unpaid ? 1 : 0) || (a.unpaid ? String(a.pay_due || "").localeCompare(String(b.pay_due || "")) : String(a.end_date).localeCompare(String(b.end_date))) || a.id - b.id; },
        soon: function (a, b) { return String(a.end_date).localeCompare(String(b.end_date)) || a.id - b.id; },
        late: function (a, b) { return String(b.end_date).localeCompare(String(a.end_date)) || b.id - a.id; },
        "new": function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)) || b.id - a.id; },
        old: function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id; },
        name: function (a, b) { return String(a.name || a.email).toLowerCase().localeCompare(String(b.name || b.email).toLowerCase()); }
      }[by] || null;
      if (cmp) d.rows.sort(cmp); /* default: fewest days left first */
      var ctf = $("#ctf") ? $("#ctf").value : ""; if (ctf) d.rows = d.rows.filter(function (x) { return ctf === "reseller" ? !!x.reseller_email : !x.reseller_email; });
      if ($("#fsonly") && $("#fsonly").checked) d.rows = d.rows.filter(function (x) { return x.first_slot && hasFs(x.service); });
      /* A renewal is its own record that starts exactly when the earlier plan ends. Show the customer once (latest expiry) and note the earlier period(s). A second purchase that starts on another day, or one that uses a different login (another account), is a separate row and is never merged. */
      (function () {
        var key = function (r) { return String(r.email || "").trim().toLowerCase() + "|" + r.service; }, ids = {};
        d.rows.forEach(function (r) { ids[r.id] = r; });
        var next = function (r) { var best = null; d.rows.forEach(function (o) { if (o.id !== r.id && key(o) === key(r) && String(o.end_date) > String(r.end_date) && String(o.start_date) === String(r.end_date) && String(o.acct_email || "").trim().toLowerCase() === String(r.acct_email || "").trim().toLowerCase() && (!best || String(o.end_date) < String(best.end_date))) best = o; }); return best; };
        var hide = {};
        d.rows.forEach(function (r) { var n = next(r), top = n; while (n) { top = n; n = next(n); } if (top) { hide[r.id] = 1; (top._prev = top._prev || []).push(r); if (!top.name && r.name) top.name = r.name; } });
        d.rows = d.rows.filter(function (r) { return !hide[r.id]; });
      })();
      SUBS = d.rows; if (typeof bPaint === "function") bPaint();   /* the selection bar only counts rows on screen */
      $("#rows").innerHTML = d.rows.map(function (s, i) {
        var left = days(today, s.end_date), c = left < 0 ? "#ef4444" : left <= 7 ? "#f59e0b" : "#22c55e";
        return '<tr><td data-l="Customer"><div><b><input type="checkbox" class="adm-bx" data-bx="' + s.id + '" aria-label="Select for bulk extend"' + (BSEL[s.id] ? " checked" : "") + '>' + esc(s.name || s.email) + "</b>" + (s.reseller_email ? ' <span class="adm-pill">Reseller</span>' : "") + (s.first_slot && hasFs(s.service) ? ' <span class="adm-fs">1st slot</span>' : "") + (s.name ? '<br><span class="adm-em">' + emailCp(s.email) + "</span>" : "") + flagBadge(s.flag, s.note) + "<br>" + phoneCp(s.phone) + (s.manual_id ? ' <span class="adm-mid" title="Manual ID">ID ' + esc(s.manual_id) + "</span>" : "") + chatBtns(s) + (s._prev && s._prev.length ? '<br><span class="adm-pill ok" title="Renewal stacked after the earlier period">Renewed</span> <small class="adm-who">earlier: ' + s._prev.map(function (r) { return esc(r.start_date) + " \u2192 " + esc(r.end_date) + (r.manual_id ? " (ID " + esc(r.manual_id) + ")" : ""); }).join(", ") + "</small>" : "") + (s.unpaid ? '<br><span class="adm-pill ' + (s.pay_due && s.pay_due < today ? "bad" : "warn") + '">Unpaid \u00b7 ' + (s.pay_due && s.pay_due < today ? "overdue since " : "due ") + esc(s.pay_due || "") + (s.price > 0 ? " \u00b7 \u09f3" + esc(s.price) : "") + "</span>" : "") + '' + (hasFs(s.service) ? '<label class="adm-sw adm-fsw"><input type="checkbox" data-fs="' + s.id + '"' + (s.first_slot ? " checked" : "") + '><b></b><span>First slot</span></label>' : "") + '</div></td><td data-l="Service"><div><b>' + esc(s.service) + "</b><br>" + esc(s.plan) + totalNote(s) + "<br><small>" + esc(s.source) + '</small>' + (Number(s.refund_amount) > 0 ? '<br><small class="adm-who" style="color:#f59e0b">Refunded ৳' + esc(s.refund_amount) + "</small>" : "") + '</div></td><td data-l="Access"><div class="adm-accs">' + accSummary(s) + '</div></td><td data-l="Expires"><input class="ac-in" type="date" value="' + esc(s.end_date) + '" data-end="' + s.id + '" style="padding:6px 8px;width:150px"></td><td data-l="Left"><span class="adm-chip" style="color:' + c + '">' + (left < 0 ? "Expired" : left + " days") + '</span></td><td data-l=""><div class="adm-btns">' + (s.unpaid ? '<button class="ac-btn ac-sm" data-paid="' + i + '">Mark paid</button>' : "") + '<button class="ac-btn ac-sm" data-edit="' + i + '">Edit</button><button class="ac-btn ac-sm ac-ghost" data-ext="' + i + '">Extend</button><details class="adm-more"><summary class="ac-btn ac-sm ac-ghost" aria-label="More actions">More \u22ef</summary><div class="adm-mm">' + (isGift(s.service) ? "" : '<button class="ac-btn ac-sm ac-ghost" data-rep="' + i + '">Replace</button>') + (isGift(s.service) ? "" : '<button class="ac-btn ac-sm ac-ghost" data-chg="' + i + '">Change plan</button>') + (s.unpaid ? "" : '<button class="ac-btn ac-sm ac-ghost" data-owe="' + i + '">Pay later</button>') + '<button class="adm-x" data-del="' + s.id + '">Delete</button></div></details></div></td></tr>';
      }).join("");
      stats(); todayPaint(); var qv = $("#q").value.trim(); $("#cnt").textContent = qv ? d.rows.length + (d.rows.length === 1 ? " match" : " matches") + " for \u201c" + qv + "\u201d. Change a date and click away to save." : d.rows.length + " shown (latest 300). Change a date and click away to save.";
    }).catch(function (e) { if (e.status === 401) { key = ""; tok = ""; try { sessionStorage.removeItem("sx_admin"); sessionStorage.removeItem("sx_tok"); } catch (x) {} $("#panel").hidden = true; $("#gate").hidden = false; $("#gm").textContent = e.message; } else { $("#cnt").textContent = e.message; $("#gm").textContent = e.message; } });
  }
  var ORD = [], SUBS = [];
  /* The plan name shows the latest extension; when the total time differs, show it underneath. */
  function totalNote(s) {
    var m = /(\d+(?:\.\d+)?)\s+Months?\b/.exec(String(s.plan || "")), tot = parseFloat(s.months), lab = m ? parseFloat(m[1]) : (/\b1 Year\b/.test(s.plan || "") ? 12 : 0);
    return lab && tot > lab ? '<br><small class="adm-who">Total ' + (tot === 12 ? "1 year" : tot + " month" + (tot === 1 ? "" : "s")) + "</small>" : "";
  }
  function stats() {
    var p = ORD.filter(function (o) { return (o.delivery || "pending") === "pending"; }).length, dn = ORD.filter(function (o) { return o.delivery === "delivered"; }).length;
    var act = SUBS.filter(function (s) { return days(today, s.end_date) >= 0; }).length, soon = SUBS.filter(function (s) { var l = days(today, s.end_date); return l >= 0 && l <= 7; }).length;
    $("#s1").textContent = p; $("#s2").textContent = dn; $("#s3").textContent = act; $("#s4").textContent = soon; $("#tc1").textContent = p; $("#tc2").textContent = SUBS.length;
  }

  /* ---------- Overview: live business numbers from the database ---------- */
  var OVW = null;
  function ovwLoad() {
    var t = $("#ovt"); if (!t) return;
    if (!OVW) t.innerHTML = '<p class="ac-note">Loading\u2026</p>';
    api("?view=overview").then(function (d) { OVW = d; ovwPaint(); }).catch(function (e) { if (!OVW) t.innerHTML = '<p class="ac-note">' + esc(e.message || "Could not load the overview.") + "</p>"; });
  }
  function ovwPaint() {
    var d = OVW, T = d.tiles, fmt = function (n) { return Number(n || 0).toLocaleString("en-US"); };
    var tiles = [["To deliver", T.deliver, "paid, waiting for you", "#f59e0b", "orders"], ["Delivered", T.delivered, "orders completed", "#22c55e", "orders"], ["Refunded", T.refunded, "money returned", "#ef4444", "orders"], ["Paid orders", T.paid, "website + manual sales", "#60a5fa"], ["Revenue", "\u09f3" + fmt(T.revenue), "after refunds", "#ed3124"], ["Customers", T.customers, "people in your customer list", "#a78bfa", "cust"]];
    $("#ovt").innerHTML = tiles.map(function (x) { return '<' + (x[4] ? 'button type="button" data-go="' + x[4] + '"' : "div") + ' class="ovw-tile" style="--sc:' + x[3] + '"><span>' + x[0] + "</span><b>" + x[1] + "</b><small>" + x[2] + "</small></" + (x[4] ? "button" : "div") + ">"; }).join("");
    var days = d.month.days, mx = Math.max.apply(null, days.map(function (x) { return x.v; }).concat([1])), tot = 0, n = 0;
    days.forEach(function (x) { tot += x.v; n += x.n; });
    var mn = new Date(d.month.ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    $("#ovmt").textContent = "Revenue \u00b7 " + mn; $("#ovms").textContent = "\u09f3" + fmt(tot) + " from " + n + " paid order" + (n === 1 ? "" : "s") + " this month";
    $("#ovch").innerHTML = days.map(function (x) { var fut = x.d > d.today, h = x.v ? Math.max(4, Math.round(x.v / mx * 100)) : 0, dd = Number(x.d.slice(8)); return '<div class="ovw-c' + (x.d === d.today ? " on" : "") + (fut ? " fut" : "") + '" title="' + dd + " " + mn.split(" ")[0] + ": \u09f3" + fmt(x.v) + " \u00b7 " + x.n + ' order' + (x.n === 1 ? "" : "s") + '"><i style="height:' + h + '%"></i></div>'; }).join("");
    /* Average line, best day and a month-end estimate, all worked out from the same daily numbers */
    var past = days.filter(function (x) { return x.d <= d.today; }), pt = past.reduce(function (a, x) { return a + x.v; }, 0), avg = past.length ? pt / past.length : 0, best = days.reduce(function (a, x) { return x.v > a.v ? x : a; }, { v: 0, d: "" });
    var ch = $("#ovch"); ch.style.setProperty("--avg", mx ? Math.round(avg / mx * 100) + "%" : "0%"); ch.classList.toggle("has-avg", avg > 0);
    var cur = past.length && past.length < days.length, proj = cur ? Math.round(avg * days.length) : 0;
    $("#ovst").innerHTML = [["Best day", best.v ? "\u09f3" + fmt(best.v) : "\u2014", best.v ? Number(best.d.slice(8)) + " " + mn.split(" ")[0] : "no sales yet"], ["Daily average", "\u09f3" + fmt(Math.round(avg)), "over " + past.length + " day" + (past.length === 1 ? "" : "s")], [cur ? "On track for" : "Month total", "\u09f3" + fmt(cur ? proj : tot), cur ? "if the pace holds" : "final"]].map(function (x) { return '<div class="ovw-sc"><span>' + x[0] + "</span><b>" + x[1] + "</b><small>" + esc(x[2]) + "</small></div>"; }).join("");
    $("#ovax").innerHTML = "<span>1</span><span>" + Math.ceil(days.length / 2) + "</span><span>" + days.length + "</span>";
    $("#ovn").textContent = d.soon + " subscription" + (d.soon === 1 ? "" : "s") + " ending in the next 7 days \u00b7 " + d.unpaid + " unpaid. Revenue counts paid website orders (not refunded) plus paid hand-added sales.";
  }
  (function () {
    var t = $("#ovt"), r = $("#ovr"); if (!t) return;
    t.addEventListener("click", function (e) { var b = e.target.closest("[data-go]"); if (b) tdTab(b.dataset.go); });
    if (r) r.addEventListener("click", ovwLoad);
  })();
  /* ---------- Today: what needs you now + customer lookup ---------- */
  var tdTab = function (t) { var b = document.querySelector('.adm-tab[data-t="' + t + '"]'); if (b) b.click(); };
  function todayPaint() {
    var box = $("#tdc"); if (!box) return;
    var tdy = today, pend = ORD.filter(function (o) { return (o.delivery || "pending") === "pending"; }).length;
    var unp = SUBS.filter(function (s) { return s.unpaid; }), late = unp.filter(function (s) { return s.pay_due && s.pay_due < tdy; }).length;
    var end3 = SUBS.filter(function (s) { var l = days(tdy, s.end_date); return l >= 0 && l <= 3; }).length;
    var num = function (id) { return Number(($(id) && $(id).textContent) || 0) || 0; };
    var C = [
      ["orders", "To deliver", pend, pend ? "paid orders waiting" : "all delivered", "#f59e0b", "M6 3h12l1 4H5zM5 7v13h14V7M9 11h6"],
      ["subs", "Unpaid", unp.length, late ? late + " overdue" : unp.length ? "none overdue yet" : "nobody owes you", "#ef4444", "M12 3v18M16.5 7.5c-.8-1.2-2.4-2-4.5-2-2.6 0-4.2 1.2-4.2 3s1.4 2.4 4.2 3 4.4 1.3 4.4 3.2-1.8 3.3-4.6 3.3c-2.2 0-3.9-.9-4.8-2.3"],
      ["subs", "Ending in 3 days", end3, end3 ? "worth a nudge" : "none this week", "#4f6bff", "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0"],
      ["rmd", "Reminders due", num("#tc8"), "renewal messages to send", "#22c55e", "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"],
      ["mpay", "Payments to check", num("#tc11"), "submitted by customers", "#f97316", "M2.5 6h19v13h-19zM2.5 10.5h19M6.5 15h4"],
      ["rev", "Reviews to approve", num("#tc5"), "left by customers", "#a855f7", "m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 2.8 1.1-6.1L3.2 9.4l6.1-.8z"],
      ["bal", "Top-ups to approve", num("#tc7"), "added to balance", "#06b6d4", "M3 7h18v12H3zM3 11h18M16 15h2"]
    ];
    if (VLOADED) { var vr = num("#tc9"); C.push(["vault", "Vault", vr, vr === 0 ? "empty: add accounts" : vr === 1 ? "last ready account" : "ready accounts", vr <= 1 ? "#ef4444" : "#10b981", "M5 10V7a7 7 0 0 1 14 0v3M5 10h14v10H5zM12 14v3", vr <= 1]); }
    box.innerHTML = C.map(function (c) {
      return '<button type="button" class="td-card' + ((c.length > 6 ? c[6] : c[2]) ? " hot" : "") + '" style="--sc:' + c[4] + '" data-go="' + c[0] + '"><span class="td-ic"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + c[5] + '"/></svg></span><span class="td-n">' + c[2] + '</span><b>' + c[1] + '</b><small>' + c[3] + "</small></button>";
    }).join("");
    var soon = SUBS.filter(function (s) { var l = days(tdy, s.end_date); return l >= 0 && l <= 7; }).sort(function (a, b) { return String(a.end_date).localeCompare(String(b.end_date)); });
    $("#tdsn").textContent = soon.length ? soon.length + (soon.length === 1 ? " plan" : " plans") : "";
    $("#tds").innerHTML = soon.length ? soon.slice(0, 8).map(function (s) {
      var l = days(tdy, s.end_date);
      return '<div class="td-row"><div class="td-who"><b>' + esc(s.name || s.email) + "</b><small>" + esc(s.service) + (s.plan ? " · " + esc(s.plan) : "") + '</small></div><span class="adm-chip" style="color:' + (l <= 1 ? "#ef4444" : "#f59e0b") + '">' + (l === 0 ? "Today" : l === 1 ? "Tomorrow" : "In " + l + " days") + "</span>" + chatBtns(s) + "</div>";
    }).join("") + (soon.length > 8 ? '<button type="button" class="td-more" data-go="subs">See all ' + soon.length + " in Active Users</button>" : "") : '<p class="td-empty">Nothing ends this week. Nice.</p>';
  }
  document.addEventListener("click", function (e) { var g = e.target.closest && e.target.closest(".td [data-go]"); if (g) tdTab(g.dataset.go); });
  (function () {
    var q = $("#tdq"), out = $("#tdr"), seq = 0, tm, CS = [];
    if (!q) return;
    function sub(s) { var l = days(today, s.end_date); return '<div class="td-sub"><span><b>' + esc(s.service) + "</b>" + (s.plan ? " · " + esc(s.plan) : "") + '</span><span class="adm-chip" style="color:' + (l < 0 ? "#ef4444" : l <= 7 ? "#f59e0b" : "#22c55e") + '">' + (l < 0 ? "Expired" : l + " days") + "</span>" + (s.unpaid ? '<span class="adm-pill warn">Unpaid</span>' : "") + "</div>"; }
    function card(c, i) {
      return '<div class="td-cust"><div class="td-ch"><span class="td-av" aria-hidden="true">' + esc(String(c.name || c.email).trim().charAt(0).toUpperCase()) + '</span><div class="td-ci"><b>' + esc(c.name || c.email) + (c.reseller ? ' <span class="adm-pill">Reseller</span>' : "") + "</b><small>" + (c.name ? esc(c.email) + " · " : "") + (c.phone ? phoneCp(c.phone) : "no mobile yet") + '</small></div><span class="adm-pill' + (c.active ? " on" : "") + '">' + c.active + " active</span></div>" + chatBtns(c) + '<div class="td-subs" data-subs="' + i + '"><small class="adm-who">Loading subscriptions…</small></div><div class="td-act"><button type="button" class="ac-btn ac-sm" data-tdu="' + i + '">Open in Active Users</button><button type="button" class="ac-btn ac-sm ac-ghost" data-tdc="' + i + '">Open in Customers</button></div></div>';
    }
    function run() {
      var t = q.value.trim(), my = ++seq;
      if (t.length < 2) { out.innerHTML = ""; return; }
      out.innerHTML = '<p class="td-empty">Searching…</p>';
      api("?view=customers&q=" + encodeURIComponent(t)).then(function (d) {
        if (my !== seq) return; CS = (d.rows || []).slice(0, 5);
        if (!CS.length) { out.innerHTML = '<p class="td-empty">No one found for “' + esc(t) + "”.</p>"; return; }
        out.innerHTML = CS.map(card).join("");
        CS.forEach(function (c, i) { api("?q=" + encodeURIComponent(c.email)).then(function (r) { if (my !== seq) return; var rows = (r.rows || []).filter(function (x) { return String(x.email).toLowerCase() === String(c.email).toLowerCase(); }).sort(function (a, b) { return String(b.end_date).localeCompare(String(a.end_date)); }), el = out.querySelector('[data-subs="' + i + '"]'); if (el) el.innerHTML = rows.length ? rows.slice(0, 6).map(sub).join("") + (rows.length > 6 ? '<small class="adm-who">+ ' + (rows.length - 6) + " more</small>" : "") : '<small class="adm-who">No subscriptions yet.</small>'; }).catch(function () {}); });
      }).catch(function (e) { if (my === seq) out.innerHTML = '<p class="td-empty">' + esc(e.message || "Could not search.") + "</p>"; });
    }
    q.addEventListener("input", function () { clearTimeout(tm); tm = setTimeout(run, 300); });
    out.addEventListener("click", function (e) {
      var u = e.target.closest("[data-tdu]"), c = e.target.closest("[data-tdc]");
      if (u) { $("#q").value = CS[+u.dataset.tdu].email; tdTab("subs"); list(); }
      if (c) { $("#cq").value = CS[+c.dataset.tdc].email; tdTab("cust"); custs(); }
    });
  })();
  /* ---------- Notice board ---------- */
  var KIND = { info: "Update", price: "Price change", offer: "Offer", maintenance: "Maintenance", important: "Important" };
  function notices() {
    api("?view=notices").then(function (j) {
      var r = j.rows || [], now = Date.now(); $("#tc3").textContent = r.length;
      $("#nlist").innerHTML = r.length ? r.map(function (n) {
        var gone = n.expires_at && Date.parse(n.expires_at) < now;
        return '<div class="adm-nr' + (gone ? " old" : "") + '"><span class="adm-nk k-' + esc(n.kind) + '">' + esc(KIND[n.kind] || "Update") + '</span><div><b>' + esc(n.title) + "</b>" + (n.message ? "<p>" + esc(n.message) + "</p>" : "") + "<small>" + esc(new Date(n.created_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })) + (n.expires_at ? " · " + (gone ? "expired " : "hides ") + esc(n.expires_at.slice(0, 10)) : "") + '</small></div><button class="adm-x" data-ndel="' + n.id + '" aria-label="Delete notice">✕</button></div>';
      }).join("") : '<p class="ac-note">No notices yet.</p>';
    }).catch(function (e) { $("#nlist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(e.message.indexOf("notices") > -1 || e.message.indexOf("DB") > -1 ? "Notice board is not set up yet. Run the new SQL in Supabase first." : e.message) + "</p>"; });
  }
  document.addEventListener("submit", function (e) {
    if (e.target.id !== "nf") return; e.preventDefault();
    var f = e.target, m = $("#nm"), b = f.querySelector("button"); m.className = "ac-msg"; m.textContent = "";
    if (!f.title.value.trim()) { m.className = "ac-msg err"; m.textContent = "Please add a title."; return; }
    b.disabled = true;
    api("?notice=new", { method: "POST", body: JSON.stringify({ title: f.title.value, message: f.message.value, kind: f.kind.value, link: f.link.value, link_label: f.link_label.value, pinned: f.pinned.checked, expires_at: f.expires_at.value ? f.expires_at.value + "T23:59:59+06:00" : "" }) })
      .then(function () { f.reset(); toast("Notice posted"); notices(); })
      .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var d = e.target.closest("[data-ndel]"); if (!d || !confirm("Delete this notice?")) return;
    api("?notice=" + d.dataset.ndel, { method: "DELETE" }).then(function () { toast("Notice deleted"); notices(); }).catch(function (er) { toast(er.message, true); });
  });
  /* ---------- Reviews ---------- */
  var RPROOF = "";
  function stars(n) { return "★★★★★".slice(0, n) + "☆☆☆☆☆".slice(0, 5 - n); }
  (function () {
    var names = PROD.filter(function (p) { return p.cat !== "18+"; }).map(function (p) { return p.name; });
    $("#rsv").innerHTML = names.map(function (n) { return '<label class="adm-chip"><input type="checkbox" value="' + esc(n) + '"><span>' + esc(n) + "</span></label>"; }).join("");
  })();
  var CTRY = [["BD", "Bangladesh"], ["AE", "United Arab Emirates"], ["SA", "Saudi Arabia"], ["QA", "Qatar"], ["KW", "Kuwait"], ["OM", "Oman"], ["MY", "Malaysia"], ["SG", "Singapore"], ["GB", "United Kingdom"], ["US", "United States"], ["CA", "Canada"], ["IT", "Italy"], ["DE", "Germany"], ["FR", "France"], ["ES", "Spain"], ["SE", "Sweden"], ["DK", "Denmark"], ["FI", "Finland"], ["KR", "South Korea"], ["CN", "China"], ["CY", "Cyprus"], ["HU", "Hungary"], ["CH", "Switzerland"], ["IN", "India"], ["NP", "Nepal"], ["PK", "Pakistan"], ["TH", "Thailand"], ["MV", "Maldives"]];
  (function () {
    $("#rcc").innerHTML = '<option value="">Not specified</option>' + CTRY.map(function (c) { return '<option value="' + c[0] + '"' + (c[0] === "BD" ? " selected" : "") + ">" + esc(c[1]) + "</option>"; }).join("");
  })();
  /* Review photo adjuster. The saved photo is a sharp 4:5 portrait (the shape of the review card on the site).
     The frame below is that same shape: drag to move, zoom with the slider or the mouse wheel, and what is inside the frame is what gets saved.
     Editing an old review reloads its saved photo here, so it can be moved or zoomed again at any time. */
  var FW = 200, FH = 250, CR = { img: null, nw: 0, nh: 0, cov: 1, z: 1, ox: 0, oy: 0, dirty: false, had: false, gone: false };
  var EDIT = 0, KEEPIMG = false, RROWS = {};
  function crPlace() {
    var sc = CR.cov * CR.z, w = CR.nw * sc, h = CR.nh * sc;
    CR.ox = Math.min(0, Math.max(FW - w, CR.ox)); CR.oy = Math.min(0, Math.max(FH - h, CR.oy));
    var i = $("#rci"); i.style.width = w + "px"; i.style.height = h + "px"; i.style.left = CR.ox + "px"; i.style.top = CR.oy + "px";
    // previews: the review card (whole frame) and the small round picture (centre square of the frame)
    var k4 = 64 / FW, k2 = 52 / FW, c4 = $("#rpv4 img"), c2 = $("#rpv img");
    if (c4) { c4.style.width = w * k4 + "px"; c4.style.height = h * k4 + "px"; c4.style.left = CR.ox * k4 + "px"; c4.style.top = CR.oy * k4 + "px"; }
    if (c2) { c2.style.width = w * k2 + "px"; c2.style.height = h * k2 + "px"; c2.style.left = CR.ox * k2 + "px"; c2.style.top = (CR.oy - (FH - FW) / 2) * k2 + "px"; }
  }
  function crUI() {
    var on = !!CR.img;
    $("#rcf").hidden = !on; $("#rcd").hidden = on; $("#rcp").hidden = !on; $("#rzw").hidden = !on; $("#rch").hidden = !on; $("#rpt").hidden = !on; $("#rpx").hidden = !on;
    $("#rpv4").innerHTML = on ? '<img alt="" src="' + CR.img.src + '">' : ""; $("#rpv").innerHTML = on ? '<img alt="" src="' + CR.img.src + '">' : "";
  }
  function crReset() { // start fully zoomed out, face area (upper third) in view
    CR.z = 1; CR.cov = Math.max(FW / CR.nw, FH / CR.nh); $("#rz").value = 100;
    CR.ox = (FW - CR.nw * CR.cov) / 2; CR.oy = (FH - CR.nh * CR.cov) * 0.25; crPlace();
  }
  function crLoad(src, existing, done) {
    var im = new Image(); if (!/^blob:|^data:/.test(src)) im.crossOrigin = "anonymous";
    im.onload = function () {
      CR.img = im; CR.nw = im.naturalWidth; CR.nh = im.naturalHeight; CR.had = !!existing; CR.gone = false; CR.dirty = !existing;
      $("#rci").src = src; crUI(); crReset(); if (done) done();
    };
    im.onerror = function () { toast("That file could not be read as an image.", true); };
    im.src = src;
  }
  function crClear() { CR.img = null; CR.dirty = false; CR.had = false; CR.gone = false; $("#rpf").value = ""; $("#rci").removeAttribute("src"); crUI(); }
  function crOut() { // the framed area, 560 x 700, as a small sharp JPEG
    var sc = CR.cov * CR.z, c = document.createElement("canvas"); c.width = 560; c.height = 700;
    var x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(CR.img, -CR.ox / sc, -CR.oy / sc, FW / sc, FH / sc, 0, 0, 560, 700);
    var q = 0.92, d = c.toDataURL("image/jpeg", q); while (d.length > 140000 && q > 0.5) { q -= 0.06; d = c.toDataURL("image/jpeg", q); }
    if (d.length > 148000) throw new Error("That photo is too detailed. Try another one."); return d;
  }
  (function () {
    var f = $("#rcf"), drag = null;
    f.addEventListener("pointerdown", function (e) { drag = { x: e.clientX, y: e.clientY, ox: CR.ox, oy: CR.oy }; f.setPointerCapture(e.pointerId); f.classList.add("on"); });
    f.addEventListener("pointermove", function (e) { if (!drag) return; CR.ox = drag.ox + e.clientX - drag.x; CR.oy = drag.oy + e.clientY - drag.y; CR.dirty = true; crPlace(); });
    var end = function () { drag = null; f.classList.remove("on"); };
    f.addEventListener("pointerup", end); f.addEventListener("pointercancel", end);
    function zoom(z) { // zoom around the middle of the frame
      var old = CR.cov * CR.z, k = (CR.cov * z) / old, cx = FW / 2, cy = FH / 2;
      CR.ox = cx - (cx - CR.ox) * k; CR.oy = cy - (cy - CR.oy) * k; CR.z = z; CR.dirty = true; $("#rz").value = Math.round(z * 100); crPlace();
    }
    $("#rz").addEventListener("input", function () { zoom(this.value / 100); });
    f.addEventListener("wheel", function (e) { if (!CR.img) return; e.preventDefault(); zoom(Math.min(4, Math.max(1, CR.z * (e.deltaY < 0 ? 1.06 : 1 / 1.06)))); }, { passive: false });
    $("#rpt").addEventListener("click", function () { crReset(); CR.dirty = true; });
  })();
  document.addEventListener("change", function (e) {
    if (e.target.id === "rpf" && e.target.files[0]) crLoad(URL.createObjectURL(e.target.files[0]), false);
    if (e.target.name === "kind" && e.target.form && e.target.form.id === "rf") { var st = e.target.value === "student"; $("#rrl").textContent = st ? "Class / degree" : "Designation"; e.target.form.role.placeholder = st ? "e.g. BSc in CSE, Class 10" : "e.g. Software Engineer"; $("#rcow").hidden = st; $("#rinw").hidden = !st; }
    if (e.target.id === "rcc") $("#rxw").hidden = !e.target.value || e.target.value === "BD";
  });
  document.addEventListener("click", function (e) { if (e.target.id === "rpx") { var had = CR.had; crClear(); CR.gone = had; } });
  /* Edit a review: loads it into the form above (photo included, so it can be re-framed), then "Save changes" updates it. */
  function resetReviewForm() {
    var f = $("#rf"); f.reset(); crClear(); EDIT = 0; KEEPIMG = false; $("#rcow").hidden = false; $("#rinw").hidden = true; $("#rxw").hidden = true; $("#rrl").textContent = "Designation";
    SHOT = ""; RPROOF = ""; $("#pfPrev").hidden = true; $("#pfImg").hidden = true; $("#pfLink").hidden = true; $("#reb").hidden = true; $("#rsub").textContent = "Post review";
    f.querySelectorAll("#rsv input").forEach(function (i) { i.checked = false; });
  }
  function startEdit(v) {
    resetReviewForm(); var f = $("#rf"); EDIT = v.id;
    var k = f.querySelector('input[name=kind][value="' + (v.kind === "student" ? "student" : "pro") + '"]'); k.checked = true; k.dispatchEvent(new Event("change", { bubbles: true }));
    f.name.value = v.name || ""; f.role.value = v.role || ""; f.company.value = v.company || ""; f.institution.value = v.institution || ""; f.rating.value = String(v.rating || 5); f.body.value = v.body || "";
    f.country.value = v.country || ""; $("#rxw").hidden = !v.country || v.country === "BD"; f.expat.checked = !!v.expat; f.popular.checked = !!v.popular; f.photo.value = v.has_photo ? "" : (v.photo || "");
    f.querySelectorAll("#rsv input").forEach(function (i) { i.checked = (v.services || []).indexOf(i.value) > -1; });
    var pk = v.proof_kind === "image" && v.has_img ? "image" : v.proof_kind === "link" ? "link" : ""; var pr = f.querySelector('input[name=proof][value="' + pk + '"]'); pr.checked = true; pr.dispatchEvent(new Event("change", { bubbles: true }));
    if (pk === "link") f.proof_url.value = v.proof_url || "";
    if (pk === "image") { KEEPIMG = true; var pv = $("#pfPrev"); pv.src = "/api/catalog?a=rvimg&w=proof&id=" + v.id + "&t=" + Date.now(); pv.hidden = false; }
    if (v.has_photo) crLoad("/api/catalog?a=rvimg&w=photo&id=" + v.id + "&t=" + Date.now(), true);
    $("#rebn").textContent = v.name || "review"; $("#reb").hidden = false; $("#rsub").textContent = "Save changes";
    f.scrollIntoView({ behavior: "smooth", block: "start" }); f.name.focus({ preventScroll: true });
  }
  /* Reward claims: Facebook / video review links waiting for your approval. Approve adds the balance (50 / 200) once. */
  function rwList() {
    var box = $("#rwq"); if (!box) return;
    api("?rewards=list").then(function (d) {
      var rows = (d && d.rows) || [];
      box.innerHTML = rows.length ? '<div class="adm-sec" style="margin-bottom:18px"><div class="adm-lab">Reward claims waiting (' + rows.length + ')</div>' + rows.map(function (r) {
        return '<div class="adm-sr" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 0;border-top:1px solid rgba(255,255,255,.07)"><div style="flex:1 1 260px;min-width:0"><b>' + esc(r.kind === "video_review" ? "Video review" : "Facebook review") + " \u00b7 \u09f3" + esc(r.amount) + "</b><br><small>" + esc(r.email) + '</small><br><a href="' + esc(r.link) + '" target="_blank" rel="noopener noreferrer" style="word-break:break-all">' + esc(r.link) + '</a></div><button class="ac-btn ac-sm" data-rwd="' + r.id + '" data-ap="1">Approve</button><button class="ac-btn ac-sm ac-ghost" data-rwd="' + r.id + '" data-ap="0">Reject</button></div>';
      }).join("") + "</div>" : "";
    }).catch(function () { box.innerHTML = ""; });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rwd]"); if (!b) return; b.disabled = true;
    api("?rewards=decide", { method: "POST", body: JSON.stringify({ id: +b.dataset.rwd, approve: b.dataset.ap === "1" }) }).then(function (d) { if (d && d.error) throw new Error(d.error); toast(b.dataset.ap === "1" ? "Reward approved. Balance added." : "Claim rejected"); rwList(); }).catch(function (er) { b.disabled = false; toast(er.message || "Could not save", true); });
  });
  // Featured reviews: the order shown in the home-page spotlight (drag, or use the arrows)
  var FEAT = [];
  function featOrder(rows) {
    FEAT = rows.filter(function (v) { return v.popular && v.approved !== false; }).sort(function (a, b) {
      var x = a.feat_order == null ? 1e9 : a.feat_order, y = b.feat_order == null ? 1e9 : b.feat_order;
      return x - y || (a.created_at < b.created_at ? 1 : -1);
    });
    featDraw();
  }
  function featDraw() {
    var box = $("#rfo"); if (!box) return;
    if (FEAT.length < 2) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    box.innerHTML = '<h4>Featured order</h4><p>The first review is shown first in the home-page spotlight. Drag a row, or use the arrows, to change the order.</p><ol>' + FEAT.map(function (v, i) {
      return '<li draggable="true" data-fid="' + v.id + '"><span class="n">' + (i + 1) + '</span><span class="h" aria-hidden="true">⋮⋮</span><div class="t"><b>' + esc(v.name) + '</b><span>' + esc(v.body) + '</span></div><div class="mv"><button type="button" class="ac-btn ac-ghost ac-sm" data-fmv="-1" data-fid="' + v.id + '" aria-label="Move up"' + (i ? "" : " disabled") + '>↑</button><button type="button" class="ac-btn ac-ghost ac-sm" data-fmv="1" data-fid="' + v.id + '" aria-label="Move down"' + (i < FEAT.length - 1 ? "" : " disabled") + ">↓</button></div></li>";
    }).join("") + "</ol>";
  }
  var FSAVE = 0;
  function featSave() {
    var ids = FEAT.map(function (v) { return v.id; }), my = ++FSAVE;
    FEAT.forEach(function (v, i) { v.feat_order = i + 1; if (RROWS[v.id]) RROWS[v.id].feat_order = i + 1; });
    api("?review=order", { method: "PATCH", body: JSON.stringify({ ids: ids }) })
      .then(function () { if (my === FSAVE) toast("Featured order saved"); })
      .catch(function (er) { toast(er.message, true); reviews(); });
  }
  function featMove(id, to) {
    var i = FEAT.findIndex(function (v) { return String(v.id) === String(id); });
    if (i < 0) return; to = Math.max(0, Math.min(FEAT.length - 1, to)); if (to === i) return;
    FEAT.splice(to, 0, FEAT.splice(i, 1)[0]); featDraw(); featSave();
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-fmv]"); if (!b) return;
    var i = FEAT.findIndex(function (v) { return String(v.id) === b.dataset.fid; }); featMove(b.dataset.fid, i + (+b.dataset.fmv));
  });
  var FDRAG = null;
  document.addEventListener("dragstart", function (e) { var li = e.target.closest && e.target.closest("#rfo li"); if (!li) return; FDRAG = li.dataset.fid; li.classList.add("drag"); try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", FDRAG); } catch (x) {} });
  document.addEventListener("dragover", function (e) {
    var li = e.target.closest && e.target.closest("#rfo li"); if (!li || !FDRAG) return; e.preventDefault();
    document.querySelectorAll("#rfo li.over").forEach(function (x) { x.classList.remove("over"); }); if (li.dataset.fid !== FDRAG) li.classList.add("over");
  });
  document.addEventListener("drop", function (e) {
    var li = e.target.closest && e.target.closest("#rfo li"); if (!li || !FDRAG) return; e.preventDefault();
    var to = FEAT.findIndex(function (v) { return String(v.id) === li.dataset.fid; }), id = FDRAG; FDRAG = null; featMove(id, to);
  });
  document.addEventListener("dragend", function () { FDRAG = null; document.querySelectorAll("#rfo li.drag,#rfo li.over").forEach(function (x) { x.classList.remove("drag", "over"); }); });
  function reviews() {
    api("?view=reviews").then(function (j) {
      var r = j.rows || []; $("#tc5").textContent = r.length; RROWS = {}; r.forEach(function (v) { RROWS[v.id] = v; });
      featOrder(r);
      $("#rlist").innerHTML = r.length ? r.map(function (v) {
        var pf = v.proof_kind === "image" && v.has_img ? "Screenshot" : v.proof_kind === "link" ? "Link" : "";
        return '<div class="adm-rr"><span class="adm-av"' + (v.has_photo ? ' style="background:url(/api/catalog?a=rvimg&amp;w=photo&amp;id=' + v.id + (v.photo ? '&amp;v=' + encodeURIComponent(v.photo) : '') + ') center/cover"' : "") + ">" + (v.has_photo ? "" : esc(String(v.name).split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase())) + '</span><div><b>' + esc(v.name) + '</b> <span class="adm-st">' + stars(v.rating) + "</span>" + (v.popular ? ' <span class="adm-pill feat">Featured</span>' : "") + (v.approved === false ? ' <span class="adm-pill warn">Waiting for approval</span>' : v.source === "site" ? ' <span class="adm-pill ok">From website</span>' : "") + '<p>' + esc(v.body) + "</p>" + (v.contact ? "<small>Contact (private): " + esc(v.contact) + "</small><br>" : "") + "<small>" + esc([v.role, v.kind === "student" ? v.institution : v.company].filter(Boolean).join(" · ")) + (v.country ? " · " + flagImg(v.country) + " " + esc((CTRY.filter(function (c) { return c[0] === v.country; })[0] || [0, v.country])[1]) + (v.expat ? " (expatriate)" : "") : "") + ((v.services || []).length ? " · " + esc(v.services.join(", ")) : "") + "</small>" + (pf ? '<span class="adm-pill ok">Proof: ' + pf + "</span>" : '<span class="adm-pill warn">No proof</span>') + '</div><div class="adm-ra">' + (v.approved === false ? '<button type="button" class="ac-btn ac-sm" data-rok="' + v.id + '">Approve</button>' : "") + '<button type="button" class="ac-btn ac-sm" data-redit="' + v.id + '">Edit</button><button type="button" class="ac-btn ac-ghost ac-sm" data-rfeat="' + v.id + '" data-on="' + (v.popular ? 1 : 0) + '">' + (v.popular ? "Remove from featured" : "Feature") + '</button><button type="button" class="ac-btn ac-ghost ac-sm" data-rdel="' + v.id + '">Delete</button></div></div>';
      }).join("") : '<p class="ac-note">No reviews yet.</p>';
    }).catch(function (e) { $("#rlist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(/reviews|DB|relation/i.test(e.message) ? "Reviews are not set up yet. Run the new SQL in Supabase first." : e.message) + "</p>"; });
  }
  document.addEventListener("change", function (e) {
    if (e.target.name !== "proof") return; RPROOF = e.target.value; $("#pfImg").hidden = RPROOF !== "image"; $("#pfLink").hidden = RPROOF !== "link";
  });
  // Shrink a screenshot to a small JPEG so it stays light in the database
  function shrink(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var m = 900, k = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        var q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 300000 && q > 0.4) { q -= 0.1; d = c.toDataURL("image/jpeg", q); }
        d.length > 390000 ? no(new Error("That image is too large. Try a smaller screenshot.")) : ok(d);
      };
      im.onerror = function () { no(new Error("That file could not be read as an image.")); }; im.src = u;
    });
  }
  var SHOT = "";
  document.addEventListener("change", function (e) {
    if (e.target.id !== "pfFile" || !e.target.files[0]) return;
    shrink(e.target.files[0]).then(function (d) { SHOT = d; var p = $("#pfPrev"); p.src = d; p.hidden = false; }).catch(function (er) { SHOT = ""; e.target.value = ""; $("#pfPrev").hidden = true; toast(er.message, true); });
  });
  document.addEventListener("submit", function (e) {
    if (e.target.id !== "rf") return; e.preventDefault();
    var f = e.target, m = $("#rm"), b = f.querySelector("button[type=submit]"); m.className = "ac-msg"; m.textContent = "";
    var stu = f.kind.value === "student"; var err = stu && !f.institution.value.trim() ? "Please add the school or university." : !f.name.value.trim() || !f.body.value.trim() ? "Please add the customer's name and the review text." : RPROOF === "image" && !SHOT && !KEEPIMG ? "Choose the screenshot of the original review." : RPROOF === "link" && !/^https?:\/\//i.test(f.proof_url.value.trim()) ? "The review link must start with https://" : "";
    if (err) { m.className = "ac-msg err"; m.textContent = err; return; }
    var sv = Array.prototype.map.call(f.querySelectorAll("#rsv input:checked"), function (i) { return i.value; });
    var ph = ""; try { if (CR.img && CR.dirty) ph = crOut(); } catch (er) { m.className = "ac-msg err"; m.textContent = er.message; return; }
    var data = { name: f.name.value, kind: f.kind.value, role: f.role.value, company: f.company.value, institution: f.institution.value, country: f.country.value, expat: f.expat.checked, photo_img: ph, loc: "", photo: f.photo.value, rating: f.rating.value, body: f.body.value, services: sv, popular: f.popular.checked, proof_kind: RPROOF, proof_url: f.proof_url.value, proof_img: RPROOF === "image" ? SHOT : "" };
    var was = EDIT; if (was) { data.edit = true; if (CR.gone && !ph) data.photo_clear = true; }
    b.disabled = true;
    api(was ? "?review=" + was : "?review=new", { method: was ? "PATCH" : "POST", body: JSON.stringify(data) })
      .then(function () { resetReviewForm(); toast(was ? "Changes saved" : "Review posted"); reviews(); })
      .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var ed = e.target.closest("[data-redit]"); if (ed && RROWS[ed.dataset.redit]) { startEdit(RROWS[ed.dataset.redit]); return; }
    if (e.target.id === "rebx") { resetReviewForm(); return; }
    var ft = e.target.closest("[data-rfeat]");
    if (ft) { ft.disabled = true; var on = ft.dataset.on !== "1"; api("?review=" + ft.dataset.rfeat, { method: "PATCH", body: JSON.stringify({ popular: on }) }).then(function () { toast(on ? "Added to featured reviews" : "Removed from featured reviews"); reviews(); }).catch(function (er) { ft.disabled = false; toast(er.message, true); }); return; }
    var ok = e.target.closest("[data-rok]");
    if (ok) { ok.disabled = true; api("?review=" + ok.dataset.rok, { method: "PATCH", body: JSON.stringify({ approved: true }) }).then(function () { toast("Review approved and now live"); reviews(); }).catch(function (er) { ok.disabled = false; toast(er.message, true); }); return; }
    var d = e.target.closest("[data-rdel]"); if (!d || !confirm("Delete this review? This cannot be undone.")) return;
    api("?review=" + d.dataset.rdel, { method: "DELETE" }).then(function () { toast("Review deleted"); reviews(); }).catch(function (er) { toast(er.message, true); });
  });
  /* ---------- Coupons ---------- */
  (function () {
    var names = PROD.filter(function (p) { return p.cat !== "18+" && p.cat !== "Bundle"; }).map(function (p) { return p.name; });
    $("#csv").innerHTML = names.map(function (n) { return '<label class="adm-chip"><input type="checkbox" value="' + esc(n) + '"><span>' + esc(n) + "</span></label>"; }).join("");
  })();
  /* Balance: manual top-up requests wait here until you check the payment and press Approve. */
  var KD = { topup: "Top-up", spend: "Spent", refund: "Refund", adjust: "Adjusted", cashback: "Renewal bonus", reward: "Reward" };
  function taka(n) { return (n < 0 ? "−" : "+") + "৳" + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 2 }); }
  function led(r, who) { return '<div class="adm-rr"><span class="adm-av adm-cd">৳</span><div><b>' + taka(r.amount) + "</b> <span class=\"adm-pill " + (r.amount < 0 ? "warn" : "ok") + '">' + esc(KD[r.kind] || r.kind) + "</span><p>" + (who ? esc(r.email) + " · " : "") + esc(r.note || "") + " · " + esc(String(r.created_at || "").slice(0, 16).replace("T", " ")) + "</p></div></div>"; }
  var WH = [];
  function whDraw() {
    var q = ($("#whq").value || "").trim().toLowerCase(), l = WH.filter(function (h) { return !q || h.email.indexOf(q) > -1 || (h.name || "").toLowerCase().indexOf(q) > -1; });
    $("#whl").innerHTML = l.length ? l.map(function (h) { return '<div class="adm-rr" data-wh="' + esc(h.email) + '" style="cursor:pointer" title="Use this customer below"><span class="adm-av adm-cd">\u09f3</span><div><b>' + esc(h.name || h.email) + '</b><p>' + (h.name ? esc(h.email) + " \u00b7 " : "") + 'Balance: <b' + (h.balance < 0 ? ' style="color:#ff8a80"' : "") + ">\u09f3" + h.balance.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "</b></p></div></div>"; }).join("") : '<p class="ac-note">' + (WH.length ? "No match." : "Nobody has balance yet.") + "</p>";
  }
  $("#whq").addEventListener("input", whDraw);
  $("#whl").addEventListener("click", function (e) { var r = e.target.closest("[data-wh]"); if (!r) return; var f = $("#wf"); f.email.value = r.dataset.wh; balance(r.dataset.wh); f.amount.focus(); });
  function balance(q) {
    api("?view=wallet" + (q ? "&q=" + encodeURIComponent(q) : "")).then(function (j) {
      var p = j.pending || []; $("#tc7").textContent = p.length;
      $("#wpend").innerHTML = p.length ? p.map(function (r) {
        return '<div class="adm-rr"><span class="adm-av adm-cd">৳</span><div><b>' + esc(r.email) + '</b> <span class="adm-pill warn">' + esc(r.method) + "</span><p>Says they paid <b>৳" + r.amount + "</b> · Transaction ID <b>" + esc(r.trx_id) + "</b> · from " + esc(r.from_number) + " · " + esc(String(r.created_at).slice(0, 16).replace("T", " ")) + "</p>" +
          '<label style="font-size:13px">Amount you received (৳)</label><input class="ac-in" data-wamt="' + r.id + '" type="number" inputmode="numeric" value="' + r.amount + '" style="max-width:160px"></div>' +
          '<div class="adm-ra"><button type="button" class="ac-btn ac-sm" data-wok="' + r.id + '">Approve</button><button type="button" class="ac-btn ac-ghost ac-sm" data-wno="' + r.id + '">Reject</button></div></div>';
      }).join("") : '<p class="ac-note">No requests waiting.</p>';
      var tk = function (n) { return "\u09f3" + (Number(n) || 0).toLocaleString("en-US", { maximumFractionDigits: 2 }); }, G = j.given;
      $("#wstat").innerHTML = '<div><small>Store credit owed</small><b>' + tk(j.total) + "</b><span>" + (j.holders || []).length + " customers</span></div>" +
        (G ? '<div><small>Added this month</small><b>' + tk(G.topup) + "</b><span>top-ups</span></div><div><small>Cashback given</small><b>" + tk(G.cashback) + "</b><span>this month</span></div><div><small>Rewards given</small><b>" + tk(G.reward) + "</b><span>this month</span></div>" : "");
      WH = j.holders || []; $("#whsum").textContent = WH.length ? "· " + WH.length + " customer" + (WH.length > 1 ? "s" : "") + " · total \u09f3" + (j.total || 0).toLocaleString("en-US", { maximumFractionDigits: 2 }) : ""; whDraw();
      $("#wled").innerHTML = (j.ledger || []).length ? j.ledger.map(function (r) { return led(r, true); }).join("") : '<p class="ac-note">Nothing yet.</p>';
      if (j.look) $("#wlook-out").innerHTML = '<div class="adm-rr" style="margin-top:12px"><span class="adm-av adm-cd">৳</span><div><b>' + esc(j.look.email) + "</b><p>Balance: <b>৳" + j.look.balance.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "</b></p></div></div>" + (j.look.ledger || []).map(function (r) { return led(r, false); }).join("");
    }).catch(function (e) { $("#wpend").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(e.message) + "</p>"; });
  }
  document.addEventListener("click", function (e) {
    var ok = e.target.closest("[data-wok]"), no = e.target.closest("[data-wno]");
    if (ok) { var id = ok.dataset.wok, inp = document.querySelector('[data-wamt="' + id + '"]'); if (!confirm("Approve and add ৳" + (inp ? inp.value : "") + " to this customer's balance? Make sure you received the payment.")) return; ok.disabled = true; api("?wallet_req=" + id, { method: "PATCH", body: JSON.stringify({ action: "approve", amount: inp ? inp.value : "" }) }).then(function () { toast("Balance added"); balance(); }).catch(function (er) { ok.disabled = false; toast(er.message, true); }); }
    if (no) { if (!confirm("Reject this request? No balance is added.")) return; no.disabled = true; api("?wallet_req=" + no.dataset.wno, { method: "PATCH", body: JSON.stringify({ action: "reject" }) }).then(function () { toast("Request rejected"); balance(); }).catch(function (er) { no.disabled = false; toast(er.message, true); }); }
    if (e.target.id === "wlook") { var f = $("#wf"); if (f.email.value.trim()) balance(f.email.value.trim()); }
  });
  document.addEventListener("submit", function (e) {
    if (e.target.id !== "wf") return; e.preventDefault();
    var f = e.target, m = $("#wm"), b = e.submitter || f.querySelector("button[type=submit]"), sg = b.dataset.sign === "-1" ? -1 : 1, am = Math.abs(Math.round(Number(f.amount.value))); m.className = "ac-msg"; m.textContent = "";
    if (!am) { m.className = "ac-msg err"; m.textContent = "Enter an amount."; return; }
    if (!confirm((sg > 0 ? "Add ৳" : "Take away ৳") + am + (sg > 0 ? " to " : " from ") + f.email.value + "'s balance?")) return;
    b.disabled = true;
    api("?wallet=adjust", { method: "POST", body: JSON.stringify({ email: f.email.value, amount: sg * am, note: f.note.value }) })
      .then(function (j) { m.className = "ac-msg ok"; m.textContent = "Done. New balance: ৳" + j.balance; var em = f.email.value; f.amount.value = ""; f.note.value = ""; balance(em); })
      .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  /* Prepaid plan: monthly plans only; the months and the amount are typed. */
  (function () {
    var sv = $("#ppsvc"); if (!sv) return;
    var pre = P.filter(function (p) { return !isGift(p.name); });
    sv.innerHTML = pre.map(function (p) { return "<option>" + esc(p.name) + "</option>"; }).join("");
    var f = $("#pf2"), manual = false;
    function opts() {
      var p = pre.filter(function (x) { return x.name === sv.value; })[0], o = [];
      if (p) p.variants.forEach(function (v) { v.plans.forEach(function (pl) { if (pl.m === 1) o.push({ vr: p.variants.length > 1 ? v.n : "", v: pl.v, p: pl.p, t: (p.variants.length > 1 ? v.n + " · " : "") + pl.v + " · ৳" + pl.p }); }); });
      $("#pppln").innerHTML = o.map(function (x, i) { return '<option value="' + i + '" data-vr="' + esc(x.vr) + '" data-v="' + esc(x.v) + '" data-p="' + x.p + '">' + esc(x.t) + "</option>"; }).join("");
      sum();
    }
    function sum() {
      var o = $("#pppln").selectedOptions[0], mo = Math.max(1, Math.min(12, parseInt(f.months.value, 10) || 0)), pm = o ? +o.dataset.p : 0;
      if (!manual && pm) f.amount.value = pm * mo;
      var d = new Date(Date.now() + 6 * 3600000); d.setUTCMonth(d.getUTCMonth() + mo);
      $("#ppsum").innerHTML = pm ? "৳" + pm + " × " + mo + " month" + (mo > 1 ? "s" : "") + " = <b>৳" + pm * mo + "</b>. Expected expiry: <b>" + d.toISOString().slice(0, 10) + "</b> (if they have no running plan; otherwise it starts when their current plan ends)." : "";
    }
    sv.addEventListener("change", function () { manual = false; opts(); });
    $("#pppln").addEventListener("change", function () { manual = false; sum(); });
    f.months.addEventListener("input", function () { manual = false; sum(); });
    f.amount.addEventListener("input", function () { manual = true; });
    opts();
    f.addEventListener("submit", function (e) {
      e.preventDefault(); var m = $("#ppm"), b = f.querySelector("button[type=submit]"), o = $("#pppln").selectedOptions[0]; m.className = "ac-msg"; m.textContent = "";
      if (!o) { m.className = "ac-msg err"; m.textContent = "Choose a plan."; return; }
      if (!confirm("Create a prepaid plan for " + f.email.value + ": " + sv.value + ", " + f.months.value + " month(s), ৳" + f.amount.value + " received?")) return;
      b.disabled = true;
      api("?wallet=prepaid", { method: "POST", body: JSON.stringify({ email: f.email.value, name: f.name.value, service: sv.value, vr: o.dataset.vr, v: o.dataset.v, months: f.months.value, amount: f.amount.value }) })
        .then(function (j) { m.className = "ac-msg ok"; m.textContent = "Done. " + j.label + " is active until " + (j.expiry || "") + ". Open Active Users to add the login details."; toast("Prepaid plan created"); orders(); balance(f.email.value); })
        .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
    });
  })();
  function coupons() {
    api("?view=coupons").then(function (j) {
      var r = j.rows || []; $("#tc6").textContent = r.filter(function (c) { return c.active; }).length;
      $("#clist").innerHTML = r.length ? r.map(function (c) {
        var gone = c.expires_at && Date.parse(c.expires_at) < Date.now(), full = c.max_uses > 0 && c.used >= c.max_uses, st = !c.active ? "Paused" : gone ? "Expired" : full ? "Fully used" : "Active";
        var rule = (c.kind === "fixed" ? "৳" + c.value + " off" : c.kind === "cashback" ? c.value + "% cashback to balance" + (c.max_discount ? " (max ৳" + c.max_discount + ")" : "") : c.value + "% off" + (c.max_discount ? " (max ৳" + c.max_discount + ")" : "")) + (c.min_order ? " · min ৳" + c.min_order : "") + ((c.services || []).length ? " · " + esc(c.services.join(", ")) : " · whole cart") + (c.per_email ? " · once per email" : "") + (c.expires_at ? " · until " + esc(new Date(c.expires_at).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" })) : "");
        return '<div class="adm-rr"><span class="adm-av adm-cd">%</span><div><b class="adm-code">' + esc(c.code) + '</b> <span class="adm-pill ' + (st === "Active" ? "ok" : "warn") + '">' + st + "</span><p>" + rule + "</p><small>Used " + c.used + (c.max_uses ? " / " + c.max_uses : "") + " times · customers saved ৳" + (c.saved || 0).toLocaleString("en-US") + (c.note ? " · " + esc(c.note) : "") + '</small></div><div class="adm-cb"><button type="button" class="ac-btn ac-ghost ac-sm" data-ctog="' + c.id + '" data-on="' + (c.active ? 1 : 0) + '">' + (c.active ? "Pause" : "Resume") + '</button><button type="button" class="ac-btn ac-ghost ac-sm" data-cdel="' + c.id + '">Delete</button></div></div>';
      }).join("") : '<p class="ac-note">No coupons yet.</p>';
    }).catch(function (e) { $("#clist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(/coupons|DB|relation/i.test(e.message) ? "Coupons are not set up yet. Run the new SQL in Supabase first." : e.message) + "</p>"; });
  }
  document.addEventListener("change", function (e) {
    if (e.target.name !== "kind" || !e.target.form || e.target.form.id !== "cf") return;
    var pc = e.target.value !== "fixed", f = e.target.form; $("#cvl").textContent = e.target.value === "cashback" ? "Cashback percent *" : pc ? "Percent *" : "Taka off *"; f.value.max = pc ? 100 : 100000; f.value.placeholder = pc ? "10" : "100"; $("#cmaxw").hidden = !pc;
  });
  document.addEventListener("submit", function (e) {
    if (e.target.id !== "cf") return; e.preventDefault();
    var f = e.target, m = $("#cm"), b = f.querySelector("button[type=submit]"); m.className = "ac-msg"; m.textContent = "";
    if (f.code.value.trim().length < 3 || !(+f.value.value >= 1)) { m.className = "ac-msg err"; m.textContent = "Add a code (3+ characters) and the discount amount."; return; }
    var sv = Array.prototype.map.call(f.querySelectorAll("#csv input:checked"), function (i) { return i.value; });
    b.disabled = true;
    api("?coupon=new", { method: "POST", body: JSON.stringify({ code: f.code.value, kind: f.kind.value, value: f.value.value, max_discount: f.max_discount.value, min_order: f.min_order.value, max_uses: f.max_uses.value, per_email: f.per_email.checked, expires_at: f.expires_at.value ? f.expires_at.value + "T23:59:59+06:00" : "", note: f.note.value, services: sv }) })
      .then(function () { f.reset(); $("#cvl").textContent = "Percent *"; $("#cmaxw").hidden = false; toast("Coupon created"); coupons(); })
      .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-ctog]"), d = e.target.closest("[data-cdel]");
    if (t) { api("?coupon=" + t.dataset.ctog, { method: "PATCH", body: JSON.stringify({ active: t.dataset.on !== "1" }) }).then(function () { toast("Coupon updated"); coupons(); }).catch(function (er) { toast(er.message, true); }); }
    if (d && confirm("Delete this coupon? Past orders keep their discount.")) api("?coupon=" + d.dataset.cdel, { method: "DELETE" }).then(function () { toast("Coupon deleted"); coupons(); }).catch(function (er) { toast(er.message, true); });
  });

  /* ---------- Account vault: single-slot accounts waiting for their next customer ---------- */
  var VAULT = [], VLOADED = false;
  var MASK = "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022", EYE = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var VST = "";   /* status filter for the vault list: "", needs_password, ready, used */
  var XO = {}, L0 = function () { return window.innerWidth < 640 ? 8 : 12; }, LIM = { v: L0(), s: L0() };   /* rows the admin opened, and how many rows show before "Show all" */
  var CHV = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  function vaultChips() {
    var c = { "": VAULT.length, needs_password: 0, ready: 0, used: 0 }, held = 0; VAULT.forEach(function (v) { if (c[v.status] != null) c[v.status]++; if (v.status === "ready" && v.auto === false) held++; });
    [].forEach.call(document.querySelectorAll("#vchips [data-vs]"), function (b) { var k = b.dataset.vs; b.classList.toggle("on", k === VST); b.setAttribute("aria-pressed", k === VST ? "true" : "false"); var i = b.querySelector("i"); if (i) i.textContent = c[k] == null ? 0 : c[k]; var em = b.querySelector("em"); if (em) em.textContent = k === "ready" && held ? held + " held back" : ""; });
  }
  (function () { var w = document.getElementById("vchips"); if (w) w.addEventListener("click", function (e) { var b = e.target.closest("[data-vs]"); if (!b) return; VST = b.dataset.vs; LIM.v = L0(); if (VLOADED) vaultDraw(); }); })();
  var VEMPTY = '<p class="ac-note">The vault is empty. Expired Single Slot accounts appear here when you delete the customer, or add one by hand above.</p>';
  /* What the delete prompt says: true to what happens (the Bin keeps it 60 days) and louder when a customer is using the account right now */
  function vaultAsk(id) {
    var v = VAULT.filter(function (x) { return String(x.id) === String(id); })[0] || {};
    return (v.status === "used" ? "This account is with " + (v.assigned_email || "a customer") + " right now.\n\nRemove it from the vault anyway?" : "Remove " + (v.email || "this account") + " from the vault?") + "\n\nIt moves to the Bin and can be restored there for 60 days.";
  }
  function vaultDraw() {
    vaultChips();
    var kept = {}; [].forEach.call(document.querySelectorAll("#vlist input[data-vpw],#vlist input[data-vpf],#vlist input[data-vpn],#vlist input[data-vne],#vlist input[data-vnp]"), function (i) { var a = Object.keys(i.dataset)[0]; if (a && i.value !== (i.defaultValue || "")) kept[a + ":" + i.dataset[a]] = i.value; });
    var q = ((document.getElementById("vq") || {}).value || "").trim().toLowerCase();
    var hay = function (v) { return [v.service, v.plan, v.email, v.profile, v.assigned_email, v.prev_customer, v.note, v.status === "ready" ? (v.auto === false ? "ready held manual" : "ready") : v.status === "used" ? "in use with customer" : "needs password"].join(" ").toLowerCase(); };
    var VS = VAULT.filter(function (v) { if (VST && v.status !== VST) return false; if (!q) return true; var h = hay(v); return q.split(/\s+/).every(function (w) { return h.indexOf(w) > -1; }); });
    var RANK = { needs_password: 0, ready: 1, used: 2 }; VS = VS.slice().sort(function (a, b) { return (RANK[a.status] || 0) - (RANK[b.status] || 0); });   /* needs-attention first */
    var n = $("#vqn"); if (n) n.textContent = (q || VST) && VAULT.length ? VS.length + " of " + VAULT.length : "";
    var cp = function (val, l) { return val ? ' <button type="button" class="adm-cp" data-copy="' + esc(val) + '" aria-label="Copy ' + l + '" title="Copy ' + l + '">' + CPI + "</button>" : ""; };
    var PENC = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
    var row = function (v) {
      var st = /^(ready|used|needs_password)$/.test(v.status) ? v.status : "needs_password", held = st === "ready" && v.auto === false, key = "v:" + (parseInt(v.id, 10) || 0), open = !!XO[key];
      var lab = v.status === "ready" ? (held ? "Held back" : "Ready") : v.status === "used" ? "In use" : "Needs password", pc = v.status === "ready" ? (held ? "" : "ok") : v.status === "used" ? "" : "warn";
      var who = v.status === "used" ? "With " + esc(v.assigned_email || "a customer") + (v.assigned_order === "admin" ? " (sold by hand)" : v.assigned_order ? " (online order)" : "") + (v.assigned_at ? " since " + esc(String(v.assigned_at).slice(0, 10)) : "") : v.prev_customer ? "Last customer: " + esc(v.prev_customer) : "";
      var pw = v.locked ? '<code class="vr-bad" title="The password is saved but cannot be decrypted. The site secret (AUTH_SECRET) may have changed. Do not overwrite it until that is checked.">can\u2019t decrypt</code>' : v.password ? '<code class="vr-pw" data-mk="' + MASK + '" data-pw="' + esc(v.password) + '">' + MASK + "</code>" : "<code>no password</code>";
      var cred = function (lab) { return (lab ? '<span class="vc-l">Password</span>' : "") + pw + cp(v.password, "password") + (v.pin ? ' <span class="vc-l">PIN</span><code class="vr-pw" data-mk="' + MASK.slice(0, 4) + '" data-pw="' + esc(v.pin) + '">' + MASK.slice(0, 4) + "</code>" : "") + (v.password || v.pin ? ' <button type="button" class="adm-cp vr-eye" data-vtog aria-pressed="false" aria-label="Show password and PIN" title="Show / hide">' + EYE + "</button>" : ""); };
      var sw = v.status === "ready" ? '<button type="button" class="vr-sw' + (held ? "" : " on") + '" role="switch" aria-checked="' + (held ? "false" : "true") + '" aria-label="Auto-delivery for ' + esc(v.email) + '" title="' + (held ? "Auto-delivery off" : "Auto-delivery on") + '" data-vauto="' + v.id + '" data-on="' + (held ? 0 : 1) + '"><i></i></button>' : "";
      var act = v.status === "used" ? "" : '<div class="vr-f"><input class="ac-in" data-vpw="' + v.id + '" placeholder="New password" maxlength="120" autocomplete="off" aria-label="New password"><button type="button" class="ac-btn" data-vsave="' + v.id + '">' + (v.status === "ready" ? "Change password" : "Save · mark ready") + '</button></div>' +
        '<details class="vr-d"><summary>' + PENC + 'Edit profile name or PIN</summary><div class="vr-f"><input class="ac-in" data-vpf="' + v.id + '" value="' + esc(v.profile || "") + '" placeholder="Profile name" maxlength="60" autocomplete="off" aria-label="Profile name"><input class="ac-in" data-vpn="' + v.id + '" value="' + esc(v.pin || "") + '" placeholder="PIN" maxlength="20" autocomplete="off" aria-label="PIN"><button type="button" class="ac-btn" data-vpp="' + v.id + '">Save profile &amp; PIN</button></div><small class="adm-hint">Leave a box empty and save to clear it.</small></details>' +
        (v.status === "needs_password" ? '<details class="vr-d"><summary>Account is dead? Replace the login with a new account</summary><div class="vr-f"><input class="ac-in" data-vne="' + v.id + '" placeholder="New account email" maxlength="120" autocomplete="off" aria-label="New account email"><input class="ac-in" data-vnp="' + v.id + '" placeholder="Its password" maxlength="120" autocomplete="off" aria-label="Its password"><button type="button" class="ac-btn" data-vrep="' + v.id + '">Replace · mark ready</button></div></details>' : "");
      return '<div class="vr vr-' + st + (held ? " vr-held" : "") + (open ? " open" : "") + '"><div class="vr-top"><span class="vr-av" aria-hidden="true" style="background:' + mailBg(v.service, "") + '">' + esc(String(v.service || "?").trim().charAt(0).toUpperCase()) + '</span>' +
        '<div class="vr-m"><span class="vr-em"><b title="' + esc(v.email) + '">' + esc(v.email) + "</b>" + cp(v.email, "email") + "</span><small>" + esc(v.service) + " \u00b7 " + esc(v.plan) + (v.profile ? " \u00b7 profile " + esc(v.profile) : "") + "</small></div>" +
        '<div class="vr-r2"><div class="vr-c vcr">' + cred(false) + "</div>" +
        '<div class="vr-s"><span class="adm-pill ' + pc + '">' + lab + "</span>" + sw + "</div></div>" +
        '<button type="button" class="vr-x" data-vx="' + key + '" aria-expanded="' + (open ? "true" : "false") + '" aria-label="Show actions for ' + esc(v.email) + '">' + CHV + "</button></div>" +
        '<div class="vr-p"><div class="vr-cred">' + cred(true) + "</div>" + (v.status === "needs_password" && v.note ? '<p class="vr-warn">\u26a0 ' + esc(v.note) + "</p>" : "") + (who ? '<p class="vr-who">' + who + "</p>" : "") +
        (v.status === "ready" ? '<p class="vr-who">' + (held ? "Auto-delivery is off: held back. Online buyers skip this account; you can still give it by hand." : "Auto-delivery is on: the next buyer gets this account automatically.") + "</p>" : "") + act +
        '<div class="vr-foot"><button type="button" class="vr-del" data-vdel="' + v.id + '" aria-label="Delete ' + esc(v.service) + " account " + esc(v.email) + '">Delete account</button></div></div></div>';
    };
    var shown = VS.slice(0, LIM.v);
    $("#vlist").innerHTML = !VAULT.length ? VEMPTY : !VS.length ? '<p class="ac-note">Nothing in the vault matches \u201c' + esc(q) + "\u201d.</p>" : shown.map(row).join("") + (VS.length > shown.length ? '<button type="button" class="vmore" data-vmore="v">Show all ' + VS.length + " accounts <i>" + (VS.length - shown.length) + " more</i></button>" : "");
    [].forEach.call(document.querySelectorAll("#vlist input"), function (i) { var a = Object.keys(i.dataset)[0]; if (a && kept[a + ":" + i.dataset[a]] != null) i.value = kept[a + ":" + i.dataset[a]]; });
    refocus(document.getElementById("vlist"));
  }
  (function () { var i = document.getElementById("vq"); if (i) i.addEventListener("input", function () { LIM.v = L0(); if (VLOADED) vaultDraw(); }); })();
  function vaultList() {
    return api("?view=vault").then(function (j) {
      VAULT = (j.rows || []).filter(function (v) { return !/^chatgpt$/i.test(v.service || ""); }); var rd = VAULT.filter(function (v) { return v.status === "ready"; }).length, np = VAULT.filter(function (v) { return v.status === "needs_password"; }).length, us = VAULT.filter(function (v) { return v.status === "used"; }).length;
      var hd = VAULT.filter(function (v) { return v.status === "ready" && v.auto === false; }).length;
      VLOADED = true; $("#tc9").textContent = rd; if (typeof todayPaint === "function") todayPaint(); $("#vtn1").textContent = VAULT.length; $("#vsum").textContent = rd + " ready" + (hd ? " (" + hd + " held back)" : "") + " · " + np + " need a new password · " + us + " with customers";
      vaultDraw();
    }).catch(function (e) { $("#vlist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(/vault_accounts|relation|DB/i.test(e.message) ? "The vault is not set up yet. Run the new SQL (vault_accounts) in Supabase first." : e.message) + "</p>"; });
  }
  /* ---------- Bin: deleted customers and vault accounts, restorable for 60 days ---------- */
  var BINK = { customer: "Customer", vault: "Vault account", coupon: "Coupon", notice: "Announcement", review: "Review", plan: "Draft plan", share: "Shared account", family: "Family link" };
  function binList() {
    return api("?view=bin").then(function (j) {
      var R = j.rows || []; $("#binsum").textContent = R.length ? R.length + " item" + (R.length === 1 ? "" : "s") + " in the bin" : "";
      $("#binlist").innerHTML = R.length ? R.map(function (b) {
        var left = Math.max(0, 60 - Math.floor((Date.now() - new Date(b.deleted_at).getTime()) / 864e5));
        return '<div class="adm-rr" style="align-items:flex-start"><div style="flex:1;min-width:0"><b>' + esc(b.label) + '</b> <span class="adm-pill ' + (b.kind === "vault" ? "warn" : "") + '">' + (BINK[b.kind] || b.kind) + "</span>" +
          "<p>" + esc(b.sub_label) + "</p><small>Deleted " + esc(new Date(new Date(b.deleted_at).getTime() + 6 * 36e5).toISOString().slice(0, 16).replace("T", " ")) + " \u00b7 removed for good in " + left + " day" + (left === 1 ? "" : "s") + "</small></div>" +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="ac-btn" data-brs="' + b.id + '">Restore</button><button type="button" class="ac-btn" data-bdel="' + b.id + '" style="background:transparent;border:1px solid rgba(255,255,255,.18)">Delete forever</button></div></div>';
      }).join("") : '<p class="ac-note">The bin is empty. Customers and vault accounts you delete will appear here.</p>';
    }).catch(function (e) { $("#binlist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(e.message) + "</p>"; });
  }
  document.querySelectorAll('.adm-tab[data-t="bin"]').forEach(function (b) { b.addEventListener("click", binList); });
  document.addEventListener("click", function (e) {
    var rs = e.target.closest("[data-brs]"), fd = e.target.closest("[data-bdel]");
    if (rs) { rs.disabled = true; api("?bin=" + rs.dataset.brs, { method: "POST", body: "{}" }).then(function (j) { toast((j && j.message) || "Restored"); binList(); if (typeof vaultList === "function") vaultList(); }).catch(function (er) { toast(er.message, true); rs.disabled = false; }); }
    if (fd && confirm("Delete this for good? It cannot be restored after this.")) api("?bin=" + fd.dataset.bdel, { method: "DELETE" }).then(function () { toast("Deleted for good"); binList(); }).catch(function (er) { toast(er.message, true); });
  });
  /* ---------- Share Profile accounts (one account, several customers) ---------- */
  var SH = { R: [], W: [] }, SF = "", SSV = "";   /* SF: share filter "", free, full, off. SSV: the service shown on the Share Profile tab */
  var SVK = function (x) { return x.key || (/hbo/i.test(x.service || "") ? "HBO Max" : "Netflix"); };
  function shareRender() {
    var RA = SH.R, WA = SH.W, qv = (($("#sq") || {}).value || "").trim().toLowerCase(), td = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
    /* One service at a time. Netflix and HBO Max always show; any service that appears in the data later gets its own card automatically. */
    var names = ["Netflix", "HBO Max"]; RA.concat(WA).forEach(function (x) { var k = SVK(x); if (names.indexOf(k) < 0) names.push(k); });
    if (!SSV || names.indexOf(SSV) < 0) { var bw = names.map(function (n) { return WA.filter(function (w) { return SVK(w) === n; }).length; }); SSV = names[bw.indexOf(Math.max.apply(null, bw))] || names[0]; }
    var R = RA.filter(function (v) { return SVK(v) === SSV; }), W = WA.filter(function (w) { return SVK(w) === SSV; });
    $("#ssv").innerHTML = names.map(function (n) {
      var ra = RA.filter(function (v) { return SVK(v) === n; }), wn = WA.filter(function (w) { return SVK(w) === n; }).length, fr = ra.reduce(function (t, v) { return t + (v.active ? Math.max(0, v.slots - v.used) : 0); }, 0), on = n === SSV;
      return '<button type="button" class="vsv-c' + (on ? " on" : "") + '" data-ssv="' + esc(n) + '" aria-pressed="' + (on ? "true" : "false") + '"><span class="vr-av" aria-hidden="true" style="background:' + mailBg(n, "") + '">' + esc(n.charAt(0).toUpperCase()) + '</span><span class="vsv-t"><b>' + esc(n) + "</b><small>" + ra.length + " account" + (ra.length === 1 ? "" : "s") + " \u00b7 " + fr + " slot" + (fr === 1 ? "" : "s") + " free</small></span>" + (wn ? '<i class="vsv-w" title="' + wn + ' waiting for an account"><b>' + wn + "</b><span> waiting</span></i>" : "") + "</button>";
    }).join("");
    var isFree = function (v) { return v.active && v.used < v.slots; }, isFull = function (v) { return v.active && v.used >= v.slots; };
    var free = R.reduce(function (t, v) { return t + (v.active ? Math.max(0, v.slots - v.used) : 0); }, 0);
    var exp = R.reduce(function (t, v) { return t + (v.customers || []).filter(function (c) { return String(c.end_date) < td; }).length; }, 0);
    var cnt = { "": R.length, free: R.filter(isFree).length, full: R.filter(isFull).length, off: R.filter(function (v) { return !v.active; }).length };
    [].forEach.call(document.querySelectorAll("#schips [data-sf]"), function (b) { var k = b.dataset.sf; b.classList.toggle("on", k === SF); b.setAttribute("aria-pressed", k === SF ? "true" : "false"); b.querySelector("i").textContent = cnt[k]; b.querySelector("em").textContent = k === "free" ? free + " slot" + (free === 1 ? "" : "s") + " free" : k === "full" && exp ? exp + " expired inside" : ""; });
    var tn = $("#vtn2"); tn.textContent = RA.length + (WA.length ? " \u00b7 " + WA.length + " waiting" : ""); tn.classList.toggle("warn", !!WA.length);
    var sm = $("#ssum"), msg = []; if (R.length && free < 5) msg.push("Running low on " + SSV + ": only " + free + " free slot" + (free === 1 ? "" : "s") + " left. Add an account."); if (exp) msg.push(exp + " expired customer" + (exp === 1 ? " is" : "s are") + " still holding a slot. Delete them in Users to free it.");
    sm.hidden = !msg.length; sm.textContent = msg.join(" ");
    var open = R.filter(isFree);
    $("#swait").innerHTML = W.length ? '<div class="vwait"><div class="vwait-h"><b>Waiting for an account</b><i>' + W.length + "</i></div>" + W.map(function (w) {
      var wk = /hbo/i.test(w.service || "") ? "HBO Max" : "Netflix", wopen = open.filter(function (v) { return (v.key || "Netflix") === wk; });
      var sel = wopen.length ? '<select class="ac-in" data-wacct="' + w.id + '" aria-label="Account for ' + esc(w.email) + '">' + wopen.map(function (v) { return '<option value="' + v.id + '">' + esc(v.email) + " \u00b7 " + (v.slots - v.used) + " free</option>"; }).join("") + '</select><button type="button" class="ac-btn" data-wgo="' + w.id + '">Deliver</button>' : "<small>No " + wk + " account with a free slot. Add one with Add account.</small>";
      return '<div class="vwait-r"><div class="vwait-i"><b>' + esc(w.name || w.email) + "</b><small>" + esc(w.email) + " \u00b7 " + esc(w.service || "") + " " + esc(w.plan) + " \u00b7 until " + esc(String(w.end_date)) + '</small></div><div class="vwait-a">' + sel + "</div></div>";
    }).join("") + "</div>" : "";
    var cp = function (val, l) { return val ? ' <button type="button" class="adm-cp" data-copy="' + esc(val) + '" aria-label="Copy ' + l + '" title="Copy ' + l + '">' + CPI + "</button>" : ""; };
    var rowH = function (v) {
      var key = "s:" + v.id, open = XO[key] !== undefined ? XO[key] : !!qv, full = v.used >= v.slots, cu = v.customers || [], ne = cu.filter(function (c) { return String(c.end_date) < td; }).length;
      var dots = ""; if (v.slots <= 12) for (var d = 0; d < v.slots; d++) dots += "<u" + (d < v.used ? ' class="f"' : "") + "></u>";
      var lab = !v.active ? "Off" : full ? "Full" : (v.slots - v.used) + " free", pc = !v.active ? "" : full ? "warn" : "ok";
      var sw = '<button type="button" class="vr-sw' + (v.active ? " on" : "") + '" role="switch" aria-checked="' + (v.active ? "true" : "false") + '" aria-label="Auto-delivery for ' + esc(v.email) + '" title="' + (v.active ? "Auto-delivery on" : "Auto-delivery off") + '" data-stog="' + v.id + '" data-on="' + (v.active ? 1 : 0) + '"><i></i></button>';
      return '<div class="vr vr-share ' + (!v.active ? "vr-held" : full ? "vr-needs_password" : "vr-ready") + (open ? " open" : "") + '"><div class="vr-top"><span class="vr-av" aria-hidden="true" style="background:' + mailBg(v.service, "") + '">' + esc(String(v.service || "?").trim().charAt(0).toUpperCase()) + "</span>" +
        '<div class="vr-m"><span class="vr-em"><b title="' + esc(v.email) + '">' + esc(v.email) + "</b>" + cp(v.email, "email") + "</span><small>" + esc(v.service) + " \u00b7 code login (OTP)" + (v.profile ? " \u00b7 profile " + esc(v.profile) : "") + "</small></div>" +
        '<div class="vr-r2"><div class="vr-c"><span class="vslots" role="img" aria-label="' + v.used + " of " + v.slots + ' slots used">' + dots + "</span><span class=\"vslots-n\">" + v.used + "/" + v.slots + "</span>" + (ne ? '<span class="vslots-x" title="Expired customers still holding a slot">' + ne + " expired</span>" : "") + "</div>" +
        '<div class="vr-s"><span class="adm-pill ' + pc + '">' + lab + "</span>" + sw + '</div></div><button type="button" class="vr-x" data-vx="' + key + '" aria-expanded="' + (open ? "true" : "false") + '" aria-label="Show details for ' + esc(v.email) + '">' + CHV + "</button></div>" +
        '<div class="vr-p"><p class="vr-who">Profile ' + (v.profile ? "<b>" + esc(v.profile) + "</b>" : "(none)") + " \u00b7 PIN " + (v.pin ? "<b>" + esc(v.pin) + "</b>" : "(none)") + " \u00b7 " + (v.active ? "Auto-delivery is on: new customers can get this account." : "Auto-delivery is off: no new customers.") + "</p>" +
        (cu.length ? '<div class="vcu"><div class="vcu-h">Customers (' + cu.length + ")" + (ne ? ' <span class="vcu-x">' + ne + " expired: delete to free the slot</span>" : "") + "</div>" + cu.map(function (c) { var ex = String(c.end_date) < td; return '<div class="vcu-r' + (ex ? " ex" : "") + '"><span>' + esc(c.name || c.email) + "</span><small>" + esc(c.email) + " \u00b7 " + esc(c.plan) + "</small><em>" + (ex ? "Expired " : "until ") + esc(String(c.end_date)) + "</em></div>"; }).join("") + "</div>" : '<p class="vr-who">No customers on this account yet.</p>') +
        '<div class="vr-foot"><button type="button" class="vr-del" data-sdel="' + v.id + '" aria-label="Delete account ' + esc(v.email) + '">Delete account</button></div></div></div>';
    };
    var matchQ = function (v) { return (v.email + " " + (v.customers || []).map(function (c) { return c.email + " " + (c.name || "") + " " + c.plan; }).join(" ")).toLowerCase().indexOf(qv) >= 0; };
    var otherHits = function () { var m = {}; RA.forEach(function (v) { if (SVK(v) !== SSV && matchQ(v)) m[SVK(v)] = (m[SVK(v)] || 0) + 1; }); return Object.keys(m).map(function (k) { return ' <button type="button" class="vsv-go" data-ssv="' + esc(k) + '">Show ' + m[k] + " in " + esc(k) + "</button>"; }).join(""); };
    var RK = function (v) { return !v.active ? 2 : v.used >= v.slots ? 1 : 0; };
    var hit = R.filter(function (v) { if (SF === "free" && !isFree(v)) return false; if (SF === "full" && !isFull(v)) return false; if (SF === "off" && v.active) return false; if (!qv) return true; return (v.email + " " + (v.customers || []).map(function (c) { return c.email + " " + (c.name || "") + " " + c.plan; }).join(" ")).toLowerCase().indexOf(qv) >= 0; })
      .sort(function (a, b) { return RK(a) - RK(b); });
    var sn = $("#sqn"); if (sn) sn.textContent = (qv || SF) && R.length ? hit.length + " of " + R.length : "";
    var shown = hit.slice(0, LIM.s);
    $("#slist").innerHTML = !R.length ? '<p class="ac-note">No ' + esc(SSV) + ' Share Profile accounts yet. They appear here by themselves once a customer has a' + (/^([aeiou]|hbo)/i.test(SSV) ? "n " : " ") + esc(SSV) + ' Share Profile login, or add one with Add account.</p>' : !hit.length ? '<p class="ac-note">' + (qv ? "No " + esc(SSV) + " account or customer matches that." + otherHits() : "No accounts in this view.") + "</p>" : shown.map(rowH).join("") + (hit.length > shown.length ? '<button type="button" class="vmore" data-vmore="s">Show all ' + hit.length + " accounts <i>" + (hit.length - shown.length) + " more</i></button>" : "");
    refocus(document.getElementById("slist"));
  }
  function shareList() {
    return api("?view=share").then(function (j) { SH.R = j.rows || []; SH.W = j.waiting || []; shareRender(); })
      .catch(function (e) { $("#slist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(/share_accounts|relation|DB/i.test(e.message) ? "Not set up yet. Run the new SQL (share_accounts) in Supabase first." : e.message) + "</p>"; });
  }
  document.addEventListener("input", function (e) { if (e.target.id === "sq") { LIM.s = L0(); shareRender(); } });
  (function () { var w = document.getElementById("schips"); if (w) w.addEventListener("click", function (e) { var b = e.target.closest("[data-sf]"); if (!b) return; SF = b.dataset.sf; LIM.s = L0(); shareRender(); }); })();
  document.querySelectorAll('.adm-tab[data-t="vault"]').forEach(function (b) { b.addEventListener("click", shareList); });
  document.addEventListener("submit", function (e) {
    if (e.target.id !== "sf") return; e.preventDefault();
    var f = e.target, m = $("#sm"), b = f.querySelector("button[type=submit]"); m.className = "ac-msg"; m.textContent = "";
    if (!f.email.value.trim()) { m.className = "ac-msg err"; m.textContent = "Enter the login email(s)."; return; }
    b.disabled = true;
    api("?share=new", { method: "POST", body: JSON.stringify({ service: f.service ? f.service.value : "Netflix", email: f.email.value.trim(), profile: f.profile.value, pin: f.pin.value, slots: f.slots.value }) })
      .then(function (r) { f.email.value = ""; toast(r.added + " account(s) added" + (r.skipped ? ", " + r.skipped + " already there" : "")); closeAdd("sadd"); shareList(); })
      .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var sv = e.target.closest("[data-ssave]"), tg = e.target.closest("[data-stog]"), dl = e.target.closest("[data-sdel]"), wg = e.target.closest("[data-wgo]");
    if (wg) { var sel = document.querySelector('[data-wacct="' + wg.dataset.wgo + '"]'); if (!sel) return; wg.disabled = true;
      api("?share=" + sel.value, { method: "POST", body: JSON.stringify({ sub: wg.dataset.wgo }) }).then(function (r) { toast("Delivered (" + r.used + "/" + r.slots + ")" + (r.delivered ? " · order marked delivered" : "")); shareList(); }).catch(function (er) { toast(er.message, true); wg.disabled = false; }); return; }
    if (sv) { var id = sv.dataset.ssave, inp = document.querySelector('[data-spw="' + id + '"]'), pw = inp && inp.value.trim(); if (!pw) { toast("Enter the new password first.", true); return; }
      if (!confirm("Change the password? Customers already on this account get the new one too, so change it on Netflix first.")) return;
      var ntf = confirm("Also tell the customers on this account?\n\nOK = email them and add a bell notice (the password is not in the email, they see it in My account).\nCancel = only update their My account login quietly.");
      sv.disabled = true; api("?share=" + id, { method: "PATCH", body: JSON.stringify({ password: pw, notify: ntf }) }).then(function (j) { var n = j && j.notified; toast(n ? "Password saved. " + n.updated + " customer" + (n.updated === 1 ? "" : "s") + " updated, " + n.emailed + " emailed" + (n.failed ? ", " + n.failed + " email(s) failed" : "") + (n.error ? ". Problem: " + n.error : "") : "Password saved", !!(n && (n.error || n.failed))); shareList(); }).catch(function (er) { toast(er.message, true); sv.disabled = false; }); }
    if (tg) api("?share=" + tg.dataset.stog, { method: "PATCH", body: JSON.stringify({ active: tg.dataset.on !== "1" }) }).then(function () { toast(tg.dataset.on === "1" ? "Auto-delivery off for this account" : "Auto-delivery on for this account"); shareList(); }).catch(function (er) { toast(er.message, true); });
    if (dl && confirm("Delete this account? Its login details will be gone for good.")) api("?share=" + dl.dataset.sdel, { method: "DELETE" }).then(function () { toast("Removed"); shareList(); }).catch(function (er) { toast(er.message, true); });
  });
  function closeAdd(id) { var d = document.getElementById(id); if (d) d.open = false; var b = document.querySelector('[data-vopen="' + id + '"]'); if (b) b.setAttribute("aria-expanded", "false"); }
  /* ---------- ChatGPT accounts: Ready-made = password login, Renewable = code (OTP) login ---------- */
  var GA = [], GF = "", GLOADED = false;
  var SO = function (a) { return !!(a.stock && a.stock.status === "needs_password"); };
  function gptDraw() {
    var td = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10), q = ((document.getElementById("gq") || {}).value || "").trim().toLowerCase();
    var cnt = { "": GA.length, ready: GA.filter(function (a) { return a.kind === "ready"; }).length, renewable: GA.filter(function (a) { return a.kind === "renewable"; }).length, signout: GA.filter(SO).length };
    [].forEach.call(document.querySelectorAll("#gchips [data-gf]"), function (b) { var k = b.dataset.gf; b.classList.toggle("on", k === GF); b.setAttribute("aria-pressed", k === GF ? "true" : "false"); b.querySelector("i").textContent = cnt[k]; });
    var tn = $("#vtn3"); if (tn) { tn.textContent = cnt.signout ? "\u26a0 " + cnt.signout : GA.length; tn.title = cnt.signout ? cnt.signout + " to sign out" : ""; tn.classList.toggle("warn", !!cnt.signout); }
    var hit = GA.filter(function (a) { if (GF === "signout" ? !SO(a) : GF && a.kind !== GF) return false; if (!q) return true; return (a.email + " " + a.customers.map(function (c) { return c.email + " " + (c.name || "") + " " + c.plan; }).join(" ")).toLowerCase().indexOf(q) >= 0; });
    var n = $("#gqn"); if (n) n.textContent = (q || GF) && GA.length ? hit.length + " of " + GA.length : "";
    var cp = function (val, l) { return val ? ' <button type="button" class="adm-cp" data-copy="' + esc(val) + '" aria-label="Copy ' + l + '" title="Copy ' + l + '">' + CPI + "</button>" : ""; };
    var row = function (a) {
      var key = "g:" + a.key, open = XO[key] !== undefined ? XO[key] : !!q, otp = a.kind === "renewable", cu = a.customers, ne = cu.filter(function (c) { return String(c.end_date) < td; }).length;
      var cred = otp ? '<span class="vc-l">Login</span><code>Email code (OTP)</code>' : a.locked ? '<span class="vc-l">Password</span><code class="vr-bad" title="Saved, but it cannot be decrypted. AUTH_SECRET may have changed.">can\u2019t decrypt</code>' : a.password ? '<span class="vc-l">Password</span><code class="vr-pw" data-mk="' + MASK + '" data-pw="' + esc(a.password) + '">' + MASK + "</code>" + cp(a.password, "password") + ' <button type="button" class="adm-cp vr-eye" data-vtog aria-pressed="false" aria-label="Show password" title="Show / hide">' + EYE + "</button>" : '<span class="vc-l">Password</span><code>not saved</code>';
      var who = cu.length ? '<div class="vcu"><div class="vcu-h">Customers (' + cu.length + ")" + (ne ? ' <span class="vcu-x">' + ne + " expired</span>" : "") + "</div>" + cu.map(function (c) { var ex = String(c.end_date) < td; return '<div class="vcu-r' + (ex ? " ex" : "") + '"><span>' + esc(c.name || c.email) + "</span><small>" + esc(c.email) + " \u00b7 " + esc(c.plan) + "</small><em>" + (ex ? "Expired " : "Until ") + esc(String(c.end_date)) + "</em></div>"; }).join("") + "</div>" : '<p class="vr-who">No customers on this account yet.</p>';
      var so = SO(a), sob = so ? '<p class="vr-warn">\u26a0 ' + esc(a.stock.note || "Sign out of all devices") + '</p><div class="vr-f"><button type="button" class="ac-btn" data-gso="' + a.stock.id + '">I signed out all devices</button></div>' : "";
      var au = !!(a.stock && a.stock.auto && a.stock.status === "ready"), asw = so ? "" : '<button type="button" class="vr-sw' + (au ? " on" : "") + '" role="switch" aria-checked="' + (au ? "true" : "false") + '" aria-label="Auto-delivery for ' + esc(a.email) + '" title="' + (au ? "Auto-delivery on: new ChatGPT Share orders get this account until it has 12 customers" : "Auto-delivery off") + '" data-gauto="' + esc(a.key) + '" data-on="' + (au ? 1 : 0) + '"><i></i></button>';
      var del = a.stock && !cu.length ? '<div class="vr-foot"><button type="button" class="vr-del" data-gdel="' + a.stock.id + '" aria-label="Delete account ' + esc(a.email) + '">Delete account</button></div>' : "";
      return '<div class="vr ' + (so ? "vr-needs_password" : otp ? "vr-needs_password" : "vr-ready") + (open ? " open" : "") + '"><div class="vr-top"><span class="vr-av" aria-hidden="true" style="background:' + mailBg("ChatGPT", "") + '">C</span>' +
        '<div class="vr-m"><span class="vr-em"><b title="' + esc(a.email) + '">' + esc(a.email) + "</b>" + cp(a.email, "email") + "</span><small>ChatGPT \u00b7 " + (otp ? "Renewable \u00b7 code login (OTP)" : "Ready-made \u00b7 password login") + "</small></div>" +
        '<div class="vr-r2"><div class="vr-c vcr">' + cred + '</div><div class="vr-s">' + asw + '<span class="adm-pill ' + (so || otp ? "warn" : "ok") + '">' + (so ? "Needs sign-out" : otp ? "Renewable" : "Ready-made") + "</span>" + (cu.length ? '<span class="vslots-n" title="Active customers out of 12 slots">' + (cu.length - ne) + "/12" + ((cu.length - ne) >= 12 ? " full" : "") + "</span>" : '<span class="vslots-n">in stock</span>') + "</div></div>" +
        '<button type="button" class="vr-x" data-vx="' + key + '" aria-expanded="' + (open ? "true" : "false") + '" aria-label="Show details for ' + esc(a.email) + '">' + CHV + "</button></div>" +
        '<div class="vr-p"><div class="vr-cred">' + cred + "</div>" + sob + who + del + "</div></div>";
    };
    var free = { ready: 0, renewable: 0 }; GA.forEach(function (a) { if (a.stock && a.stock.auto && a.stock.status === "ready") free[a.kind] += Math.max(0, 12 - a.customers.filter(function (c) { return String(c.end_date) >= td; }).length); });
    var anyAuto = GA.some(function (a) { return a.stock && a.stock.auto && a.stock.status === "ready"; }), cap = $("#gcap");
    if (cap) { cap.hidden = !GA.length; cap.className = "ac-note" + (anyAuto && (!free.ready || !free.renewable) ? " vcap-low" : ""); cap.innerHTML = anyAuto ? "Auto-delivery has <b>" + free.ready + "</b> free Ready-made slot" + (free.ready === 1 ? "" : "s") + " and <b>" + free.renewable + "</b> free Renewable slot" + (free.renewable === 1 ? "" : "s") + ". When a type runs out, new orders wait for you to deliver by hand." : "Auto-delivery is off for every account. Switch it on for the accounts you want new ChatGPT Share orders to go to."; }
    $("#glist").innerHTML = !GA.length ? '<p class="ac-note">No ChatGPT accounts yet. They appear here by themselves once a customer has a ChatGPT login, or add one by hand above.</p>' : !hit.length ? '<p class="ac-note">No ChatGPT account matches.</p>' : hit.map(row).join("");
  }
  function gptList() {
    return api("?view=chatgpt").then(function (j) { GA = j.rows || []; GLOADED = true; gptDraw(); })
      .catch(function (e) { $("#glist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(e.message) + "</p>"; });
  }
  (function () {
    var w = document.getElementById("gchips"); if (w) w.addEventListener("click", function (e) { var b = e.target.closest("[data-gf]"); if (!b) return; GF = b.dataset.gf; if (GLOADED) gptDraw(); });
    var i = document.getElementById("gq"); if (i) i.addEventListener("input", function () { if (GLOADED) gptDraw(); });
    var f = document.getElementById("cgf"); if (!f) return;
    function sync() { var w2 = document.getElementById("gpwrap"); if (w2) w2.hidden = f.kind.value === "renewable"; }
    f.kind.addEventListener("change", sync); sync();
    f.addEventListener("submit", function (e) {
      e.preventDefault(); var m = $("#cgm"), b = f.querySelector("button[type=submit]"), otp = f.kind.value === "renewable"; m.className = "ac-msg"; m.textContent = "";
      if (!/^\S+@\S+\.\S+$/.test(f.email.value.trim())) { m.className = "ac-msg err"; m.textContent = "Enter the account's login email."; return; }
      if (!otp && !f.password.value.trim()) { m.className = "ac-msg err"; m.textContent = "Enter the password for a ready-made account."; return; }
      b.disabled = true;
      api("?vault=new", { method: "POST", body: JSON.stringify({ service: "ChatGPT", plan: otp ? "Renewable" : "Ready-made", email: f.email.value.trim(), password: otp ? "" : f.password.value.trim() }) })
        .then(function () { f.email.value = f.password.value = ""; toast("ChatGPT account added"); closeAdd("gadd"); gptList(); })
        .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
    });
    document.addEventListener("click", function (e) {
      var w = e.target.closest("[data-gauto]"); if (!w) return; var want = w.dataset.on !== "1"; w.disabled = true;
      api("?chatgpt_auto=" + encodeURIComponent(w.dataset.gauto), { method: "PATCH", body: JSON.stringify({ on: want }) }).then(function () { toast(want ? "Auto-delivery on for this account" : "Auto-delivery off for this account"); return gptList(); }).catch(function (er) { w.disabled = false; toast(er.message, true); });
    });
    document.addEventListener("click", function (e) {
      var g = e.target.closest("[data-gso]"); if (!g) return; g.disabled = true;
      api("?vault=" + g.dataset.gso, { method: "PATCH", body: JSON.stringify({ signed_out: true }) }).then(function () { toast("Marked as signed out"); gptList(); }).catch(function (er) { g.disabled = false; toast(er.message, true); });
    });
    document.addEventListener("click", function (e) {
      var d = e.target.closest("[data-gdel]"); if (!d) return;
      if (confirm("Remove this ChatGPT account from the vault? It moves to the Bin and can be restored there. Customers on it keep their login.")) api("?vault=" + d.dataset.gdel, { method: "DELETE" }).then(function () { toast("Removed from the vault"); gptList(); }).catch(function (er) { toast(er.message, true); });
    });
    document.querySelectorAll('.adm-tab[data-t="vault"]').forEach(function (b) { b.addEventListener("click", gptList); });
  })();

  /* ---------- Account log: the accounts you own (login, password, supplier, cost, expiry, replace history) ---------- */
  var AL = [], ALF = "", ALLOADED = false, ALREP = 0;
  var alToday = function () { return new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); };
  var alNotifyPref = function () { try { return localStorage.getItem("sxAlNotify") !== "0"; } catch (e) { return true; } };
  var alDays = function (d) { return d ? Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(alToday() + "T00:00:00Z")) / 86400000) : null; };
  var alKind = function (a) { var d = alDays(a.expires_at); if (a.status === "replaced") return "replaced"; if (a.status !== "active") return "problem"; if (d !== null && d < 0) return "problem"; if (d !== null && d <= 7) return "expiring"; return "active"; };
  var AL_REASONS = ["Banned / suspended", "Password changed by someone else", "Stopped working", "Expired early", "Customer complaint", "Supplier replaced it", "Other"];
  function alDraw() {
    var q = (($("#alq") || {}).value || "").trim().toLowerCase(), c = { "": AL.length, active: 0, expiring: 0, replaced: 0, problem: 0 };
    AL.forEach(function (a) { var k = alKind(a); if (k === "active" || k === "expiring") c.active++; if (k === "expiring") c.expiring++; if (k === "replaced") c.replaced++; if (k === "problem") c.problem++; });
    [].forEach.call(document.querySelectorAll("#alchips [data-af]"), function (b) { var k = b.dataset.af; b.classList.toggle("on", k === ALF); b.setAttribute("aria-pressed", k === ALF ? "true" : "false"); b.querySelector("i").textContent = c[k]; });
    var tn = $("#tcal"); if (tn) { var att = c.expiring + c.problem; tn.textContent = att; tn.classList.toggle("warn", !!att); }
    var sm = $("#alsum"); if (sm) { var cost = AL.filter(function (a) { return a.status === "active"; }).reduce(function (t, a) { return t + (a.cost || 0); }, 0); sm.textContent = c.active + " active \u00b7 " + c.replaced + " replaced" + (cost ? " \u00b7 \u09f3" + cost.toLocaleString("en-US") + " invested in active accounts" : ""); }
    var hit = AL.filter(function (a) {
      var k = alKind(a); if (ALF === "active" ? !(k === "active" || k === "expiring") : ALF && k !== ALF) return false;
      var sf = ($("#alsf") || {}).value; if (sf && a.service !== sf) return false;
      if (!q) return true; var hay = [a.service, a.email, a.supplier, a.note, a.replace_reason, a.status].join(" ").toLowerCase(); return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
    });
    var so = ($("#also") || {}).value || "attn", bigd = 99999, ed = function (a) { var d = alDays(a.expires_at); return d === null ? bigd : d; }, rank = { expiring: 0, problem: 1, active: 2, replaced: 3 };
    hit.sort(function (x, y) {
      if (so === "exp") return ed(x) - ed(y) || y.id - x.id;
      if (so === "new") return y.id - x.id;
      if (so === "svc") return x.service.localeCompare(y.service) || ed(x) - ed(y);
      if (so === "sup") return (x.supplier || "\uffff").localeCompare(y.supplier || "\uffff") || x.service.localeCompare(y.service);
      if (so === "rep") return String(y.replaced_at || "").localeCompare(String(x.replaced_at || "")) || y.id - x.id;
      return rank[alKind(x)] - rank[alKind(y)] || ed(x) - ed(y) || y.id - x.id;
    });
    var sel = $("#alsf"); if (sel) { var cnt = {}; AL.forEach(function (a) { cnt[a.service] = (cnt[a.service] || 0) + 1; }); var keep = sel.value; sel.innerHTML = '<option value="">All services (' + AL.length + ")</option>" + Object.keys(cnt).sort().map(function (k) { return "<option" + (k === keep ? " selected" : "") + ' value="' + esc(k) + '">' + esc(k) + " (" + cnt[k] + ")</option>"; }).join(""); if (keep && !cnt[keep]) sel.value = ""; }
    var n = $("#alqn"); if (n) n.textContent = (q || ALF) && AL.length ? hit.length + " of " + AL.length : "";
    var cp = function (val, l) { return val ? ' <button type="button" class="adm-cp" data-copy="' + esc(val) + '" aria-label="Copy ' + l + '" title="Copy ' + l + '">' + CPI + "</button>" : ""; };
    var byId = {}; AL.forEach(function (a) { byId[a.id] = a; });
    var row = function (a) {
      var k = alKind(a), key = "al:" + a.id, open = XO[key] !== undefined ? XO[key] : !!q, d = alDays(a.expires_at), wd = alDays(a.warranty_until);
      var pill = { active: ["ok", "Active"], expiring: ["warn", "Expiring"], replaced: ["", "Replaced"], problem: ["warn", a.status === "banned" ? "Banned" : a.status === "retired" ? "Retired" : "Expired"] }[k];
      var left = a.expires_at ? (d < 0 ? "expired " + (-d) + "d ago" : d === 0 ? "expires today" : d + " day" + (d === 1 ? "" : "s") + " left") : "no expiry set";
      var pw = a.locked ? '<code class="vr-bad" title="Saved, but cannot be decrypted. AUTH_SECRET may have changed.">can\u2019t decrypt</code>' : a.has_pass ? '<code class="vr-pw" data-alpw="' + a.id + '">' + MASK + '</code> <button type="button" class="adm-cp" data-alcopy="' + a.id + '" aria-label="Copy password" title="Copy password">' + CPI + '</button> <button type="button" class="adm-cp vr-eye" data-alshow="' + a.id + '" aria-pressed="false" aria-label="Show password" title="Show / hide">' + EYE + "</button>" : "<code>no password</code>";
      var chain = "";
      if (a.replaces && byId[a.replaces]) chain += '<p class="al-chain">\u21aa Replaced <b>' + esc(byId[a.replaces].email) + "</b>" + (byId[a.replaces].replace_reason ? " \u00b7 " + esc(byId[a.replaces].replace_reason) : "") + "</p>";
      if (a.status === "replaced") chain += '<p class="al-why"><b>Why:</b> ' + esc(a.replace_reason || "no reason saved") + (a.replaced_at ? " \u00b7 " + esc(String(a.replaced_at).slice(0, 10)) : "") + (a.replaced_by && byId[a.replaced_by] ? ' \u00b7 now <b>' + esc(byId[a.replaced_by].email) + "</b>" : "") + "</p>";
      var facts = [["Supplier", a.supplier || "\u2014"], ["Cost", a.cost ? "\u09f3" + a.cost.toLocaleString("en-US") : "\u2014"], ["Bought", a.bought_at || "\u2014"], ["Expires", a.expires_at ? a.expires_at + " \u00b7 " + left : "\u2014"], ["Warranty", a.warranty_until ? a.warranty_until + (wd < 0 ? " (over)" : " \u00b7 " + wd + "d left") : "\u2014"], ["Customers on it", String(a.customers || 0)]];
      var fx = '<div class="al-f">' + facts.map(function (f) { return "<div><span>" + f[0] + "</span><b>" + esc(f[1]) + "</b></div>"; }).join("") + "</div>";
      var hist = a.history && a.history.length ? '<div class="al-h"><div class="vcu-h">History</div>' + a.history.slice().reverse().map(function (h) { return "<div><small>" + esc(String(h.at).slice(0, 10)) + "</small><span>" + esc(h.what) + (h.detail ? " \u00b7 " + esc(h.detail) : "") + "</span></div>"; }).join("") + "</div>" : "";
      var edit = '<div class="al-e" data-al="' + a.id + '"><div class="adm-grid2">' +
        '<div><label>Password</label><input class="ac-in" data-ef="password" value="" placeholder="' + (a.has_pass ? "Leave empty to keep the current one" : "No password saved yet") + '" autocomplete="off"></div><div><label>Reason for the new password <small>(optional)</small></label><input class="ac-in" data-ef-why maxlength="120" placeholder="e.g. supplier reset it"></div><div><label>Supplier</label><input class="ac-in" data-ef="supplier" value="' + esc(a.supplier) + '"></div>' +
        '<div><label>Cost (\u09f3)</label><input class="ac-in" data-ef="cost" inputmode="decimal" value="' + (a.cost || "") + '"></div><div><label>Expires on</label><input class="ac-in" type="date" data-ef="expires_at" value="' + (a.expires_at || "") + '"></div>' +
        '<div><label>Warranty until</label><input class="ac-in" type="date" data-ef="warranty_until" value="' + (a.warranty_until || "") + '"></div><div><label>Status</label><select class="ac-in" data-ef="status">' + ["active", "expired", "banned", "retired"].concat(a.status === "replaced" ? ["replaced"] : []).map(function (x) { return '<option' + (x === a.status ? " selected" : "") + ">" + x + "</option>"; }).join("") + "</select></div>" +
        '<div class="adm-wide"><label>Note</label><input class="ac-in" data-ef="note" value="' + esc(a.note) + '" maxlength="400"></div></div>' +
        (a.pw_customers ? '<label class="al-nt" hidden data-alnt="' + a.id + '"><input type="checkbox" data-ef-notify' + (alNotifyPref() ? " checked" : "") + '><span><b>Also send this new password to the ' + a.pw_customers + " customer" + (a.pw_customers === 1 ? "" : "s") + " on this account</b><small>Their My account login updates, they get an email (without the password in it) and a bell notice.</small><button type=\"button\" class=\"al-who-b\" data-alwho=\"" + a.id + "\">Show who</button><span class=\"al-who\" data-alwhol=\"" + a.id + "\" hidden></span></span></label>" + '<div class="al-pw2" data-alpw2="' + a.id + '" hidden><label>Type the new password again <small>(customers will be switched to it, so check it carefully)</small></label><input class="ac-in" data-ef-pw2 autocomplete="off" maxlength="120"></div>' : "") +
        '<div class="vr-f"><button type="button" class="ac-btn ac-sm" data-alsave="' + a.id + '">Save changes</button>' + (a.status !== "replaced" ? '<button type="button" class="ac-btn ac-ghost ac-sm" data-alrep="' + a.id + '">Replace this account\u2026</button>' : "") + '<button type="button" class="vr-del" data-aldel="' + a.id + '">Delete</button></div>' +
        (ALREP === a.id ? '<div class="al-rep"><b>Replace ' + esc(a.email) + '</b><div class="adm-grid2"><div><label>Why is it being replaced? *</label><select class="ac-in" data-rf="reason">' + AL_REASONS.map(function (r) { return "<option>" + r + "</option>"; }).join("") + '</select></div><div><label>Details <small>(optional)</small></label><input class="ac-in" data-rf="why" maxlength="120"></div>' +
          '<div><label>New login <small>(leave empty if none yet)</small></label><input class="ac-in" data-rf="new_email" autocomplete="off"></div><div><label>New password</label><input class="ac-in" data-rf="new_password" autocomplete="off"></div>' +
          '<div><label>Supplier</label><input class="ac-in" data-rf="supplier" value="' + esc(a.supplier) + '"></div><div><label>Cost (\u09f3)</label><input class="ac-in" data-rf="cost" inputmode="decimal"></div><div><label>New expiry</label><input class="ac-in" type="date" data-rf="expires_at"></div></div>' +
          '<div class="vr-f"><button type="button" class="ac-btn ac-sm" data-alrepgo="' + a.id + '">Confirm replace</button><button type="button" class="ac-btn ac-ghost ac-sm" data-alrepno>Cancel</button></div></div>' : "") + "</div>";
      return '<div class="vr ' + (k === "active" ? "vr-ready" : "vr-needs_password") + (open ? " open" : "") + '"><div class="vr-top"><span class="vr-av" aria-hidden="true" style="background:transparent;padding:0">' + svTile(a.service) + "</span>" +
        '<div class="vr-m"><span class="vr-em"><b title="' + esc(a.email) + '">' + esc(a.email) + "</b>" + cp(a.email, "login") + "</span><small>" + esc(a.service) + (a.supplier ? " \u00b7 " + esc(a.supplier) : "") + "</small></div>" +
        '<div class="vr-r2"><div class="vr-c vcr"><span class="vc-l">Password</span>' + pw + '</div><div class="vr-s"><span class="adm-pill ' + pill[0] + '">' + pill[1] + '</span><span class="vslots-n">' + (a.status === "replaced" ? "replaced" : left) + "</span></div>" +
        '<button type="button" class="vr-x" data-vx="' + key + '" aria-expanded="' + (open ? "true" : "false") + '" aria-label="Show details for ' + esc(a.email) + '">' + CHV + "</button></div>" +
        '<div class="vr-p"><div class="vr-cred"><span class="vc-l">Password</span>' + pw + "</div>" + chain + fx + edit + hist + "</div></div>";
    };
    var keepV = {}; [].forEach.call(document.querySelectorAll("#allist [data-al] [data-ef],#allist [data-al] [data-ef-why],#allist .al-rep [data-rf]"), function (x) { var b = x.closest("[data-al]"), k = (b ? b.dataset.al : "") + "|" + (x.dataset.ef || (x.hasAttribute("data-ef-why") ? "why" : "r:" + x.dataset.rf)); if (x.value !== x.defaultValue) keepV[k] = x.value; });
    $("#allist").innerHTML = !AL.length ? '<p class="ac-note">No accounts logged yet. Add the accounts you own: login, password, supplier, cost and expiry. When one is replaced, note why, and the history stays here.</p>' : !hit.length ? '<p class="ac-note">No account matches.</p>' : hit.map(row).join("");
    [].forEach.call(document.querySelectorAll("#allist [data-al]"), function (b) { [].forEach.call(b.querySelectorAll("[data-ef],[data-ef-why],[data-rf]"), function (x) { var k = b.dataset.al + "|" + (x.dataset.ef || (x.hasAttribute("data-ef-why") ? "why" : "r:" + x.dataset.rf)); if (keepV[k] !== undefined) x.value = keepV[k]; }); });
  }
  function alList() {
    return api("?view=acctlog").then(function (j) { AL = j.rows || []; ALLOADED = true; alDraw(); })
      .catch(function (e) { $("#allist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(e.message) + "</p>"; });
  }
  (function () {
    var ALN = PROD.map(function (p) { return p.name; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }), dl0 = $("#alsvcl"); if (dl0) dl0.innerHTML = ALN.map(function (n) { return '<option value="' + esc(n) + '">'; }).join("");
    ["#alsf", "#also"].forEach(function (q) { var e = $(q); if (e) e.addEventListener("change", function () { if (ALLOADED) alDraw(); }); });
    document.querySelectorAll('.adm-tab[data-t="acctlog"]').forEach(function (b) { b.addEventListener("click", alList); });
    var w = $("#alchips"); if (w) w.addEventListener("click", function (e) { var b = e.target.closest("[data-af]"); if (!b) return; ALF = b.dataset.af; if (ALLOADED) alDraw(); });
    var i = $("#alq"); if (i) i.addEventListener("input", function () { if (ALLOADED) alDraw(); });
    var f = $("#alf"); if (f) f.addEventListener("submit", function (e) {
      e.preventDefault(); var m = $("#alm"), b = f.querySelector("button[type=submit]"); m.className = "ac-msg"; m.textContent = "";
      var svn = ALN.filter(function (n) { return n.toLowerCase() === f.service.value.trim().toLowerCase(); })[0];
      if (!svn) { var part = ALN.filter(function (n) { return n.toLowerCase().indexOf(f.service.value.trim().toLowerCase()) === 0; }); svn = f.service.value.trim() && part.length === 1 ? part[0] : ""; }
      if (!svn) { m.className = "ac-msg err"; m.textContent = "Pick a service from the list (start typing its name)."; return; }
      f.service.value = svn;
      if (!f.email.value.trim()) { m.className = "ac-msg err"; m.textContent = "Enter the account's login."; return; }
      var dup = AL.filter(function (q) { return q.status !== "replaced" && q.service === svn && q.email.toLowerCase() === f.email.value.trim().toLowerCase(); })[0];
      if (dup) { m.className = "ac-msg err"; m.textContent = "This account is already in the log (" + dup.service + ", ID " + dup.id + "). Open it in the list to edit it."; f.email.focus(); return; }
      b.disabled = true;
      api("?acctlog=new", { method: "POST", body: JSON.stringify({ service: f.service.value, email: f.email.value.trim(), password: f.password.value.trim(), supplier: f.supplier.value.trim(), cost: f.cost.value.trim() || 0, bought_at: f.bought_at.value, expires_at: f.expires_at.value, warranty_until: f.warranty_until.value, note: f.note.value.trim() }) })
        .then(function () { f.reset(); toast("Account added to the log"); closeAdd("aladd"); return alList(); })
        .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
    });
    var ALPW = {};
    document.addEventListener("click", function (e) {
      var wb = e.target.closest && e.target.closest("[data-alwho]"); if (!wb) return; e.preventDefault(); e.stopPropagation();
      var id = wb.dataset.alwho, box = document.querySelector('[data-alwhol="' + id + '"]'); if (!box) return;
      if (!box.hidden) { box.hidden = true; wb.textContent = "Show who"; return; }
      wb.textContent = "Loading\u2026"; box.hidden = false; box.textContent = "";
      api("?acctlog=" + id + "&members=1").then(function (j) { var m = j.members || []; box.innerHTML = m.length ? m.map(function (x) { return "<i>" + esc(x.name || "Customer") + " \u00b7 " + esc(x.plan) + " \u00b7 " + (x.days <= 0 ? "ends today" : x.days + "d left") + "</i>"; }).join("") : "<i>Nobody is running on this login right now.</i>"; wb.textContent = "Hide list"; })
        .catch(function (er) { box.textContent = er.message; wb.textContent = "Show who"; });
    }, true);
    document.addEventListener("input", function (e) {
      var pi = e.target.closest && e.target.closest('[data-al] [data-ef="password"]'); if (!pi) return;
      var box = pi.closest("[data-al]"), row = box.querySelector("[data-alnt]"), has = !!pi.value.trim(); if (row) row.hidden = !has;
      var ntc = box.querySelector("[data-ef-notify]"), p2w = box.querySelector("[data-alpw2]"); if (p2w) p2w.hidden = !(has && ntc && ntc.checked);
      var b = box.querySelector("[data-alsave]"), nt = box.querySelector("[data-ef-notify]"), n = row ? (row.querySelector("b").textContent.match(/\d+/) || [""])[0] : "";
      if (b) b.textContent = has && nt && nt.checked ? "Save and notify " + n + " customer" + (n === "1" ? "" : "s") : "Save changes";
    });
    document.addEventListener("change", function (e) { var c = e.target.closest && e.target.closest("[data-ef-notify]"); if (!c) return; var box = c.closest("[data-al]"), pi = box.querySelector('[data-ef="password"]'); if (pi) pi.dispatchEvent(new Event("input", { bubbles: true })); });
    function alPw(id) { return ALPW[id] !== undefined ? Promise.resolve(ALPW[id]) : api("?acctlog=" + id + "&reveal=1").then(function (j) { ALPW[id] = j.password || ""; return ALPW[id]; }); }
    document.addEventListener("click", function (e) {
      var shw = e.target.closest("[data-alshow]"), cpy = e.target.closest("[data-alcopy]");
      if (shw) { var sid = shw.dataset.alshow, on = shw.getAttribute("aria-pressed") !== "true", tgt = document.querySelectorAll('[data-alpw="' + sid + '"]'), pair = document.querySelectorAll('[data-alshow="' + sid + '"]');
        var paint2 = function (t) { [].forEach.call(tgt, function (c) { c.textContent = on ? t : MASK; }); [].forEach.call(pair, function (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); }); };
        if (!on) paint2(""); else alPw(sid).then(paint2).catch(function (er) { toast(er.message, true); }); return; }
      if (cpy) { alPw(cpy.dataset.alcopy).then(function (t) { if (!t) { toast("No password saved", true); return; } return navigator.clipboard.writeText(t).then(function () { toast("Password copied"); }, function () { toast("Copy was blocked. Use the eye icon and copy it by hand.", true); }); }).catch(function (er) { toast(er.message, true); }); return; }
      var sv2 = e.target.closest("[data-alsave]"), rp = e.target.closest("[data-alrep]"), rg = e.target.closest("[data-alrepgo]"), rn = e.target.closest("[data-alrepno]"), dl = e.target.closest("[data-aldel]");
      if (sv2) {
        var box = sv2.closest("[data-al]"), body = {}, cur0 = AL.filter(function (q) { return q.id === +box.dataset.al; })[0] || {}; [].forEach.call(box.querySelectorAll("[data-ef]"), function (x) { body[x.dataset.ef] = x.value.trim(); }); if (body.cost === "") body.cost = 0;
        if (!body.password) delete body.password; else { var wy = box.querySelector("[data-ef-why]"); if (wy && wy.value.trim()) body.why = wy.value.trim(); }
        if (body.status === cur0.status) delete body.status;
        var nt = box.querySelector("[data-ef-notify]"); if (nt) { try { localStorage.setItem("sxAlNotify", nt.checked ? "1" : "0"); } catch (e2) { /* optional */ } }
        if (body.password && nt && nt.checked) {
          var p2 = box.querySelector("[data-ef-pw2]");
          if (!p2 || p2.value !== body.password) { toast("The two passwords do not match. Nothing was sent.", true); if (p2) p2.focus(); return; }
          body.notify = true;
        }
        sv2.disabled = true; api("?acctlog=" + sv2.dataset.alsave, { method: "PATCH", body: JSON.stringify(body) }).then(function (j) { delete ALPW[sv2.dataset.alsave]; var n = j && j.notified; toast(n ? (n.error ? "Saved, but sending failed: " + n.error : n.customers ? "Saved. " + n.updated + " customer" + (n.updated === 1 ? "" : "s") + " updated, " + n.emailed + " emailed" + (n.failed ? ", " + n.failed + " email(s) failed" : "") + (n.synced === null || n.synced === undefined ? "" : n.synced < n.updated ? ", sheet updated for " + n.synced + " of " + n.updated : ", sheet updated") : "Saved. No running customers are on this account.") : "Saved", !!(n && (n.error || n.failed))); return alList(); }).catch(function (er) { sv2.disabled = false; toast(er.message, true); });
      } else if (rp) { ALREP = +rp.dataset.alrep; XO["al:" + ALREP] = true; alDraw(); }
      else if (rn) { ALREP = 0; alDraw(); }
      else if (rg) {
        var bx = rg.closest(".al-rep"), b2 = {}; [].forEach.call(bx.querySelectorAll("[data-rf]"), function (x) { b2[x.dataset.rf] = x.value.trim(); });
        b2.reason = b2.reason + (b2.why ? " (" + b2.why + ")" : ""); delete b2.why; if (b2.cost === "") delete b2.cost;
        rg.disabled = true; api("?acctlog=" + rg.dataset.alrepgo + "&swap=1", { method: "POST", body: JSON.stringify(b2) }).then(function () { ALREP = 0; toast("Marked as replaced"); return alList(); }).catch(function (er) { rg.disabled = false; toast(er.message, true); });
      } else if (dl) {
        if (dl.dataset.sure !== "1") { dl.dataset.sure = "1"; dl.textContent = "Click again to delete for good"; setTimeout(function () { if (dl.isConnected) { dl.dataset.sure = ""; dl.textContent = "Delete"; } }, 4000); return; }
        dl.disabled = true; api("?acctlog=" + dl.dataset.aldel, { method: "DELETE" }).then(function () { toast("Deleted from the log"); return alList(); }).catch(function (er) { dl.disabled = false; toast(er.message, true); });
      }
    });
  })();

  /* Vault layout: Single Slot / Share Profile switch, expandable rows, add panels, "Show all" */
  (function () {
    var w = document.getElementById("vtabs"); if (!w) return;
    function pick(b, focus) { var vt = b.dataset.vtab, sh = vt === "share"; [].forEach.call(w.querySelectorAll("[data-vtab]"), function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-selected", on ? "true" : "false"); x.tabIndex = on ? 0 : -1; }); $("#vsec1").hidden = vt !== "single"; $("#vsec2").hidden = !sh; $("#vsec3").hidden = vt !== "chatgpt"; if (focus) b.focus(); }
    w.addEventListener("click", function (e) { var b = e.target.closest("[data-vtab]"); if (b) pick(b, false); });
    w.addEventListener("keydown", function (e) {
      var t = [].slice.call(w.querySelectorAll("[data-vtab]")), i = t.indexOf(document.activeElement); if (i < 0) return;
      var n = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % t.length : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i + t.length - 1) % t.length : e.key === "Home" ? 0 : e.key === "End" ? t.length - 1 : -1;
      if (n < 0) return; e.preventDefault(); pick(t[n], true);
    });
  })();
  /* the Add buttons always show the real state of their panel, however it was opened or closed */
  document.addEventListener("toggle", function (e) { var d = e.target; if (!d || !d.classList || !d.classList.contains("vpanel")) return; var b = document.querySelector('[data-vopen="' + d.id + '"]'); if (b) b.setAttribute("aria-expanded", d.open ? "true" : "false"); }, true);
  /* After a list redraws (switch, save, delete) keyboard focus returns to the same control instead of jumping to the top of the page */
  var LF = "";
  document.addEventListener("click", function (e) { LF = ""; var b = e.target.closest && e.target.closest("#vlist button,#slist button"); if (!b) return; var k = Object.keys(b.dataset).filter(function (x) { return x !== "copy"; })[0]; if (k) LF = "[data-" + k + '="' + b.dataset[k] + '"]'; }, true);
  function refocus(root) { if (!LF || !root) return; var sel = LF; LF = ""; if (document.activeElement && document.activeElement !== document.body) return; var t = root.querySelector(sel); if (t && !t.disabled) t.focus(); }
  document.addEventListener("click", function (e) {
    var vo = e.target.closest("[data-vopen]");
    if (vo) { var pd = document.getElementById(vo.dataset.vopen); if (pd) { pd.open = !pd.open; vo.setAttribute("aria-expanded", pd.open ? "true" : "false"); if (pd.open) { if (pd.id === "sadd" && SSV) { var ss = pd.querySelector("select[name=service]"); if (ss && [].some.call(ss.options, function (o) { return o.value === SSV; })) ss.value = SSV; } var fi = pd.querySelector("input,textarea"); if (fi) fi.focus(); } } return; }
    var sv = e.target.closest("[data-ssv]");
    if (sv) { SSV = sv.dataset.ssv; SF = ""; LIM.s = L0(); shareRender(); return; }
    var vm = e.target.closest("[data-vmore]");
    if (vm) { if (vm.dataset.vmore === "v") { LIM.v = 1e9; vaultDraw(); } else { LIM.s = 1e9; shareRender(); } return; }
    var vx = e.target.closest("[data-vx]");
    if (!vx) { var tp = e.target.closest(".vr-top"); if (!tp || e.target.closest("button,a,input,select,textarea,code,summary")) return; vx = tp.querySelector("[data-vx]"); }
    if (!vx) return;
    var rw = vx.closest(".vr"), on = !rw.classList.contains("open"); rw.classList.toggle("open", on); vx.setAttribute("aria-expanded", on ? "true" : "false"); XO[vx.dataset.vx] = on;
  });
  /* ---------- Mail: the shared inbox, read-only ---------- */
  var MAIL = { start: 0, f: "", seq: 0, THR: {}, inf: {}, sig: "" };
  function mailWhen(iso) { var t = new Date(Date.parse(iso) + 6 * 3600000), M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], hh = t.getUTCHours(); return t.getUTCDate() + " " + M[t.getUTCMonth()] + ", " + (hh % 12 || 12) + ":" + ("0" + t.getUTCMinutes()).slice(-2) + (hh < 12 ? " am" : " pm"); }
  function mailWho(from) { var m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(String(from || "")); return m ? { n: (m[1] || m[2]).trim(), e: m[2].trim() } : { n: String(from || "").trim(), e: "" }; }
  function mailHue(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360; return h; }
  /* Known senders get their brand colour, everything else a steady colour from the name */
  var MBR = [[/netflix/i, 357], [/spotify/i, 141], [/amazon|prime/i, 198], [/disney|hotstar/i, 226], [/youtube|google/i, 8], [/bkash/i, 330], [/nagad/i, 32], [/rocket|dbbl/i, 290], [/upay/i, 160], [/facebook|meta|instagram/i, 215], [/microsoft|outlook/i, 200], [/apple|icloud/i, 220], [/github/i, 250], [/vercel|supabase|cloudflare|resend/i, 265]];
  function mailBg(n, e) { var k = n + " " + e, h = mailHue(n || e || "?"); MBR.some(function (b) { if (b[0].test(k)) { h = b[1]; return true; } return false; }); return "linear-gradient(135deg,hsl(" + h + ",62%,46%),hsl(" + ((h + 28) % 360) + ",58%,30%))"; }
  /* "Today", "Yesterday" or the date, in Bangladesh time */
  function mailDay(iso) {
    var d = new Date(Date.parse(iso) + 6 * 3600000), n = new Date(Date.now() + 6 * 3600000), k = function (x) { return x.getUTCFullYear() * 400 + x.getUTCMonth() * 32 + x.getUTCDate(); };
    var diff = Math.round((Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()) - Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())) / 864e5);
    if (diff <= 0) return "Today"; if (diff === 1) return "Yesterday"; if (diff < 7) return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getUTCDay()];
    return mailWhen(iso).split(",")[0];
  }
  function mailTime(iso) { return mailWhen(iso).split(", ")[1]; }
  /* A one-time code that shows in the preview can be copied straight from the list */
  function mailCode(t) { var m = /(?:code|otp|pin|passcode|verification)[^0-9]{0,40}(\d{4,8})\b/i.exec(t || "") || /(?:^|[^\d])(\d{6})(?:[^\d]|$)/.exec(t || ""); return m ? m[1] : ""; }
  var mailLastG = "";
  function mailRows(rows, cont) {
    var prev = cont ? mailLastG : "";
    return rows.map(function (m) {
      var w = mailWho(m.from), ini = (w.n.match(/[A-Za-z0-9]/) || ["?"])[0].toUpperCase(), g = mailDay(m.date), cd = mailCode(m.snippet), head = "";
      if (g !== prev) { head = '<div class="mg">' + esc(g) + "</div>"; prev = g; }
      return head + '<div class="mr' + (m.unread ? " un" : "") + '" data-mid="' + esc(m.id) + '"><div class="mr-h" role="button" tabindex="0" aria-expanded="false"><div class="mr-av" style="background:' + mailBg(w.n, w.e) + '">' + esc(ini) + '</div><div class="mr-t"><span class="mr-s">' + esc(m.subject) + (m.count > 1 ? ' <em>' + m.count + "</em>" : "") + '</span><span class="mr-p"><b>' + esc(w.n) + "</b> \u00b7 " + esc(m.snippet) + '</span></div><div class="mr-w">' + (cd ? '<button type="button" class="mr-k" data-mcopy="' + esc(cd) + '" data-lbl="' + esc(cd) + '" title="Copy this code">' + esc(cd) + "</button>" : "") + (m.unread ? '<i></i>' : "") + '<span>' + esc(g === "Today" || g === "Yesterday" ? mailTime(m.date) : mailWhen(m.date)) + '</span></div></div><div class="mb"></div></div>';
    }).join("") + (mailLastG = prev, "");
  }
  /* Tidy an email body for reading: drop link clutter and the footer, keep the words */
  function mailClean(t) {
    t = String(t || "").replace(/\r/g, "").replace(/\[https?:[^\]]*\]/g, "").replace(/<https?:[^>]*>/g, "").replace(/https?:\/\/\S+/g, "");
    var cut = t.search(/\n\s*(Questions\?|This message was mailed to|Netflix Pte|Terms of Use|Unsubscribe|You received this|If you no longer wish)/i); if (cut > 40) t = t.slice(0, cut);
    var out = [], prev = ""; t.split("\n").forEach(function (l) { l = l.replace(/[ \t]+$/, ""); if (l && l === prev) return; out.push(l); if (l) prev = l; });
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function mailThread(msgs, id) {
    var list = (msgs || []).slice().reverse(); /* newest first */
    var link = id ? '<a class="mm-g" target="_blank" rel="noopener" href="https://mail.google.com/mail/?authuser=streamx.com.bd%40gmail.com#all/' + encodeURIComponent(id) + '">Open in Gmail</a>' : "";
    return link + list.map(function (m, i) {
      var w = mailWho(m.from), clean = mailClean(m.body), cm = /^\s*(\d{4,8})\s*$/m.exec(clean);
      return '<div class="mm' + (i ? " old" : "") + '"><div class="mm-h"><span><b>' + esc(w.n) + "</b>" + (w.e ? ' <small>' + esc(w.e) + "</small>" : "") + '</span><small>' + esc(mailWhen(m.date)) + '</small></div><div class="mm-x">' +
        (cm ? '<div class="mm-c"><b>' + esc(cm[1]) + '</b><button type="button" class="ac-btn" data-mcopy="' + esc(cm[1]) + '">Copy</button></div>' : "") +
        '<div class="mm-b" data-clean="1">' + esc(clean || "(no text)") + '</div>' +
        '<button type="button" class="mm-raw" data-mraw>Show full message</button><div class="mm-raw-t" hidden>' + esc(String(m.body || "")) + '</div>' +
        ((m.files || []).length ? '<small class="mm-a">Attachments: ' + esc(m.files.join(", ")) + " (open in Gmail)</small>" : "") + "</div></div>";
    }).join("");
  }
  /* The search actually sent: the quick filter plus what was typed (empty means the plain inbox) */
  function mailQ() { var t = ($("#mq").value || "").trim(); if (!t && !MAIL.f) return ""; return (t ? "" : "in:inbox ") + MAIL.f + (MAIL.f && t ? " " : "") + t; }
  function mailBadge(n) { var el = $("#tcm"), u = $("#mhu"); if (typeof n !== "number") return; if (el) { el.textContent = n > 99 ? "99+" : String(n); el.classList.toggle("z", !n); } if (u) { u.hidden = !n; u.textContent = n + " unread"; } }
  function mailStat(t) { var el = $("#mstat"), h = document.querySelector(".mhd"); if (el) el.textContent = t || ""; if (h) h.classList.toggle("busy", /^Updating/.test(t || "")); }
  function mailNow() { return "Updated " + mailWhen(new Date().toISOString()).split(", ")[1]; }
  function mailOpenIds() { return [].map.call(document.querySelectorAll("#mlist .mr.open"), function (r) { return r.dataset.mid; }); }
  /* Mail bodies stay in this tab's memory only (gone when the tab closes); keep the newest 40 */
  function mailKeep(id, msgs) { MAIL.THR[id] = msgs; var k = Object.keys(MAIL.THR); if (k.length > 40) delete MAIL.THR[k[0]]; }
  function mailFetch(id) {
    if (MAIL.THR[id]) return Promise.resolve(MAIL.THR[id]); if (MAIL.inf[id]) return MAIL.inf[id];
    var p = api("?view=mail&id=" + encodeURIComponent(id)).then(function (d) { delete MAIL.inf[id]; mailKeep(id, d.messages || []); return MAIL.THR[id]; }, function (e) { delete MAIL.inf[id]; throw e; });
    MAIL.inf[id] = p; return p;
  }
  function mailToggle(row, want) {
    var box = row.querySelector(".mb"), h = row.querySelector(".mr-h"), on = row.classList.contains("open"), id = row.dataset.mid;
    if (want === undefined) want = !on; if (want === on) return;
    if (!want) { box.style.display = "none"; row.classList.remove("open"); h.setAttribute("aria-expanded", "false"); return; }
    box.style.display = "block"; row.classList.add("open"); h.setAttribute("aria-expanded", "true");
    if (box.dataset.done) return;
    if (MAIL.THR[id]) { box.innerHTML = mailThread(MAIL.THR[id], id); box.dataset.done = "1"; return; }
    box.innerHTML = '<p class="ac-note">Loading\u2026</p>';
    mailFetch(id).then(function (m) { box.innerHTML = mailThread(m, id); box.dataset.done = "1"; })
      .catch(function (er) { box.innerHTML = '<p class="ac-msg err" style="display:block">' + esc(mailErr(er)) + "</p>"; });
  }
  function mailErr(e) { var m = (e && e.message) || "Error"; return /not set up|setup/i.test(m) ? "Mail is not connected yet." : m; }
  function mailRender(rows) {
    var open = mailOpenIds(); $("#mlist").innerHTML = mailRows(rows) || '<div class="me"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3.5 7.5 8.5 6 8.5-6"/></svg><b>No mail found</b><span>Try another search or a different filter.</span></div>';
    open.forEach(function (id) { var r = document.querySelector('#mlist .mr[data-mid="' + id + '"]'); if (r) mailToggle(r, true); });
  }
  /* Read the first few mails quietly so they open with no wait (one at a time, so the Google script is never flooded) */
  var mailPre = 0;
  function mailPrefetch(rows) {
    clearTimeout(mailPre); var ids = rows.filter(function (r) { return !MAIL.THR[r.id]; }).slice(0, 3).map(function (r) { return r.id; });
    (function next() { var id = ids.shift(); if (!id || document.hidden) return; mailFetch(id).then(function () { mailPre = setTimeout(next, 350); }, function () { /* the row shows its own error when opened */ }); })();
  }
  /* The first page shows at once from the last visit (kept only in this browser tab), then refreshes in the background.
     silent = the timed refresh: it never shows a spinner or wipes the list, and changes nothing when nothing is new. */
  function mailList(more, fresh, silent) {
    var q = mailQ(), ck = "mailc:" + q, shown = false, seq = silent ? MAIL.seq : ++MAIL.seq;
    if (!more && !silent) {
      MAIL.start = 0;
      var c = null; try { c = JSON.parse(sessionStorage.getItem(ck) || "null"); } catch (e) { c = null; }
      if (c && c.rows && c.rows.length) { mailRender(c.rows); $("#mmore").innerHTML = ""; shown = true; MAIL.sig = ""; }
      else $("#mlist").innerHTML = '<div class="mr-sk"><i></i><i></i><i></i><i></i><i></i></div>';
      mailStat("Updating\u2026");
    }
    var st = more ? MAIL.start : 0;
    return api("?view=mail&q=" + encodeURIComponent(q) + "&start=" + st + (fresh ? "&fresh=1" : "")).then(function (d) {
      if (seq !== MAIL.seq) return; /* a newer search replaced this one */
      if (d.setup) { $("#mlist").innerHTML = '<p class="ac-note"><b>Mail is not connected yet.</b> Paste <code>scripts/mail-inbox.gs</code> into a new Apps Script project signed in as the inbox, set a SECRET, deploy it as a Web app (Execute as Me, access Anyone), then add the Web app URL and the SECRET in Vercel as <code>INBOX_WEBHOOK_URL</code> and <code>INBOX_WEBHOOK_SECRET</code> and redeploy.</p>'; $("#mmore").innerHTML = ""; mailStat(""); return; }
      mailBadge(d.unread);
      var rows = d.rows || [], sig = rows.map(function (r) { return r.id + (r.unread ? "u" : "r") + r.count; }).join(",");
      if (more) { $("#mlist").insertAdjacentHTML("beforeend", mailRows(rows, true)); MAIL.start += rows.length; }
      else if (silent && MAIL.start > 12) { /* more pages are open: leave the list alone */ }
      else {
        if (!(silent && sig === MAIL.sig)) mailRender(rows);
        MAIL.sig = sig; MAIL.start = rows.length; try { sessionStorage.setItem(ck, JSON.stringify({ rows: rows })); } catch (e) { /* optional */ }
        if (!silent || !shown) mailPrefetch(rows);
      }
      if (!(silent && MAIL.start > 12) || more) $("#mmore").innerHTML = d.more ? '<button type="button" class="ac-btn" id="mmb" style="background:transparent;border:1px solid rgba(255,255,255,.18)">Load more</button>' : "";
      mailStat(mailNow());
    }).catch(function (e) { if (seq !== MAIL.seq) return; if (shown || silent) { mailStat("Could not refresh: " + mailErr(e)); return; } mailStat(""); $("#mlist").innerHTML = '<p class="ac-msg err" style="display:block">' + esc(mailErr(e)) + "</p>"; });
  }
  /* The unread badge and the first page are read quietly every minute while this tab is in view, so opening Mail is instant */
  function mailPoll() {
    if (document.hidden || !(key || tok)) return;
    var pane = document.querySelector('[data-p="mail"]');
    if (pane && !pane.hidden) { mailList(false, false, true); return; }
    api("?view=mail&q=&start=0").then(function (d) { if (d && d.rows) { mailBadge(d.unread); try { sessionStorage.setItem("mailc:", JSON.stringify({ rows: d.rows })); } catch (e) { /* optional */ } } }).catch(function () { /* not connected: no badge */ });
  }
  setTimeout(mailPoll, 2500); setInterval(mailPoll, 60000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(mailPoll, 300); });
  document.querySelectorAll('.adm-tab[data-t="mail"]').forEach(function (b) { b.addEventListener("click", function () { if (!$("#mlist").children.length) mailList(); else mailList(false, false, true); }); });
  document.addEventListener("submit", function (e) { if (e.target.id === "mf") { e.preventDefault(); mailList(); } });
  var mailDeb = 0;
  document.addEventListener("input", function (e) { if (e.target.id !== "mq") return; clearTimeout(mailDeb); var v = e.target.value.trim(); if (v.length === 1) return; mailDeb = setTimeout(function () { mailList(); }, 380); });
  /* Warm a mail when the pointer is over it or a finger touches it */
  var mailHov = 0;
  function mailWarmRow(e) { var row = e.target.closest && e.target.closest("#mlist [data-mid]"); if (!row) return; var id = row.dataset.mid; clearTimeout(mailHov); mailHov = setTimeout(function () { if (!MAIL.THR[id]) mailFetch(id).catch(function () { /* shown when opened */ }); }, e.type === "touchstart" ? 0 : 140); }
  document.addEventListener("mouseover", mailWarmRow); document.addEventListener("touchstart", mailWarmRow, { passive: true });
  document.addEventListener("keydown", function (e) { var h = e.target.closest && e.target.closest("#mlist .mr-h"); if (h && (e.key === "Enter" || e.key === " ") && e.target === h) { e.preventDefault(); mailToggle(h.parentNode); } });
  document.addEventListener("click", function (e) {
    if (e.target.closest("#mr")) { mailList(false, true); return; }
    if (e.target.closest("#mmb")) { mailList(true); return; }
    var chip = e.target.closest("#mailchips [data-mf]"); if (chip) { MAIL.f = chip.dataset.mf; [].forEach.call(document.querySelectorAll("#mailchips button"), function (c) { c.classList.toggle("on", c === chip); }); mailList(); return; }
    var cp = e.target.closest("[data-mcopy]"); if (cp) { var v = cp.dataset.mcopy; try { navigator.clipboard.writeText(v).then(function () { var lbl = cp.dataset.lbl || "Copy"; cp.textContent = "Copied"; cp.classList.add("ok"); setTimeout(function () { cp.textContent = lbl; cp.classList.remove("ok"); }, 1500); }, function () { cp.textContent = v; }); } catch (x) { cp.textContent = v; } return; }
    var rw = e.target.closest("[data-mraw]"); if (rw) { var mm = rw.closest(".mm"), full = mm.querySelector(".mm-raw-t"), cl = mm.querySelector(".mm-b"); var showFull = full.hidden; full.hidden = !showFull; cl.hidden = showFull; rw.textContent = showFull ? "Show tidy view" : "Show full message"; return; }
    var mh = e.target.closest(".mm-h"); if (mh) { mh.parentNode.classList.toggle("old"); return; }
    var row = e.target.closest("[data-mid]"); if (!row || e.target.closest(".mb")) return;
    mailToggle(row);
  });
  /* ---------- Activity log: a day-by-day feed ---------- */
  var ACT = [], ACTC = "all";
  var ACTI = {
    online: '<path d="M3 7h18v10H3z"/><path d="M3 11h18"/><path d="M7 15h3"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    del: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    system: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>',
    fwd: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7.5 8.5 6 8.5-6"/><path d="m15.5 17 1.8 1.8 3.2-3.6" transform="translate(-1 0)"/>',
    nofwd: '<path d="M21 12.5V7.5A2.5 2.5 0 0 0 18.5 5h-13A2.5 2.5 0 0 0 3 7.5v9A2.5 2.5 0 0 0 5.5 19H12"/><path d="m3.5 7.5 8.5 6 8.5-6"/><path d="m16 16 5 5M21 16l-5 5"/>'
  };
  function actKind(a) {
    if (/^Online|Balance top-up|Gift paid|Gift claimed/.test(a)) return "online";
    if (/Auto reminders|Payment due|Code forwarded|Code not forwarded/.test(a)) return "system";
    return "change";
  }
  function actIcon(a) { return /^Code forwarded/.test(a) ? "fwd" : /^Code not forwarded/.test(a) ? "nofwd" : /Deleted|Refund|cancelled|shortened/.test(a) ? "del" : /^Added|^Online|Top-up|paid/.test(a) ? (/^Added/.test(a) ? "add" : "online") : actKind(a) === "system" ? "system" : "edit"; }
  function drawAct() {
    var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var dh = function (iso) { return new Date(Date.parse(iso) + 6 * 3600000); }, key = function (t) { return t.getUTCFullYear() + "-" + t.getUTCMonth() + "-" + t.getUTCDate(); };
    var now = dh(new Date().toISOString()), tk = key(now), yk = key(new Date(now.getTime() - 864e5));
    var rows = ACT.filter(function (x) { return ACTC === "all" || actKind(x.action) === ACTC; }), out = "", last = "";
    rows.forEach(function (x) {
      var t = dh(x.at), k = key(t), hh = t.getUTCHours(), tm = (hh % 12 || 12) + ":" + ("0" + t.getUTCMinutes()).slice(-2) + " " + (hh < 12 ? "am" : "pm");
      if (k !== last) { last = k; out += '<div class="act-day">' + (k === tk ? "Today" : k === yk ? "Yesterday" : D[t.getUTCDay()] + ", " + t.getUTCDate() + " " + M[t.getUTCMonth()]) + "</div>"; }
      var kind = actKind(x.action), ic = actIcon(x.action), tone = ic === "del" ? "bad" : kind === "online" || ic === "add" ? "ok" : kind === "system" ? "sys" : "warn";
      var raw = String(x.detail || "").split(" \u00b7 ").filter(Boolean), segs = [];
      raw.forEach(function (p) { if (segs.length && /^Note: /.test(segs[segs.length - 1]) && !/^[A-Z][A-Za-z ]{1,22}: /.test(p) && p !== "Login details updated") segs[segs.length - 1] += " \u00b7 " + p; else segs.push(p); });
      var parts = segs.map(function (p) {
        var m = /^([A-Z][A-Za-z ]{1,22}): (.*?) \u2192 (.*)$/.exec(p);
        if (!m) return '<span class="act-ch">' + esc(p) + "</span>";
        var lab = m[1] === "Price" ? "Total paid" : m[1], money = lab === "Total paid" || lab === "Refund", f = function (v) { return v === "empty" ? '<i class="act-nil">none</i>' : esc(money && /^\d+(\.\d+)?$/.test(v) ? "\u09f3" + v : v); };
        return '<span class="act-ch chg' + (m[2].length + m[3].length > 44 ? " wide" : "") + '"><em>' + esc(lab) + "</em><s>" + f(m[2]) + '</s><span class="act-ar">\u2192</span><b>' + f(m[3]) + "</b></span>";
      }).join("");
      out += '<div class="act-it ' + tone + '"><span class="act-ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + ACTI[ic] + '</svg></span><div class="act-bd"><div class="act-top"><span class="adm-pill ' + (tone === "sys" ? "" : tone) + '">' + esc(x.action) + "</span>" + (x.name ? "<b>" + esc(x.name) + "</b>" : "") + (x.email ? '<span class="act-em">' + esc(x.email) + "</span>" : "") + "</div>" + (x.service ? '<div class="act-sv">' + esc(x.service) + "</div>" : "") + (parts ? '<div class="act-dt">' + parts + "</div>" : "") + '</div><time class="act-tm">' + esc(tm) + "</time></div>";
    });
    $("#actfeed").innerHTML = out || '<p class="act-empty">Nothing here yet.</p>';
    $("#actn").textContent = rows.length ? rows.length + " shown (latest 300, kept for 90 days). Times are Bangladesh time." : (ACT.length ? "Nothing in this view. Try \u201cEverything\u201d." : "No activity yet. Online orders and changes made from this panel will appear here.");
  }
  function actList() {
    var q = $("#actq").value.trim(), ty = $("#actt").value;
    api("?activity=1&q=" + encodeURIComponent(q) + "&type=" + encodeURIComponent(ty)).then(function (d) {
      if (d.setup) { ACT = []; $("#actfeed").innerHTML = ""; $("#actn").textContent = "The activity log is not set up yet. Run the new SQL at the bottom of supabase/schema.sql in Supabase first."; return; }
      ACT = d.rows || []; drawAct();
    }).catch(function (e) { $("#actn").textContent = e.message || "Could not load."; });
  }
  $("#actchips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-c]"); if (!b) return; ACTC = b.dataset.c;
    this.querySelectorAll(".act-chip").forEach(function (c) { c.classList.toggle("on", c === b); }); drawAct();
  });
  var actT; $("#actq").addEventListener("input", function () { clearTimeout(actT); actT = setTimeout(actList, 300); });
  $("#actt").addEventListener("change", actList); $("#actr").addEventListener("click", actList);
  document.querySelectorAll('.adm-tab[data-t="act"]').forEach(function (b) { b.addEventListener("click", actList); });
  document.querySelectorAll('.adm-tab[data-t="vault"]').forEach(function (b) { b.addEventListener("click", vaultList); });
  document.addEventListener("submit", function (e) {
    if (e.target.id !== "vf") return; e.preventDefault();
    var f = e.target, m = $("#vm"), b = f.querySelector("button[type=submit]"); m.className = "ac-msg"; m.textContent = "";
    if (!/^\S+@\S+\.\S+$/.test(f.email.value.trim())) { m.className = "ac-msg err"; m.textContent = "Enter the account's login email."; return; }
    b.disabled = true;
    api("?vault=new", { method: "POST", body: JSON.stringify({ service: f.service.value, plan: f.plan.value, email: f.email.value.trim(), password: f.password.value, profile: f.profile.value, pin: f.pin.value }) })
      .then(function (j) { f.email.value = f.password.value = f.profile.value = f.pin.value = ""; toast(j.row && j.row.status === "ready" ? "Added and ready" : "Added: needs a new password"); closeAdd("vadd"); vaultList(); })
      .catch(function (er) { m.className = "ac-msg err"; m.textContent = er.message; }).then(function () { b.disabled = false; });
  });
  document.addEventListener("click", function (e) {
    var au = e.target.closest("[data-vauto]");
    if (au) { var want = au.dataset.on !== "1"; au.disabled = true; api("?vault=" + au.dataset.vauto, { method: "PATCH", body: JSON.stringify({ auto: want }) }).then(function () { toast(want ? "Auto-delivery on: the next buyer can get it" : "Held back: online buyers will skip this account"); vaultList(); }).catch(function (er) { au.disabled = false; toast(er.message, true); }); return; }
    var tg = e.target.closest("[data-vtog]");
    if (tg) { var rowEl = tg.closest(".vr"), on = tg.getAttribute("aria-pressed") !== "true"; [].forEach.call(rowEl.querySelectorAll(".vr-eye"), function (x) { x.setAttribute("aria-pressed", on ? "true" : "false"); x.classList.toggle("on", on); }); [].forEach.call(rowEl.querySelectorAll(".vr-pw"), function (c) { c.textContent = on ? c.dataset.pw : c.dataset.mk; }); return; }
    var sv = e.target.closest("[data-vsave]"), dl = e.target.closest("[data-vdel]");
    if (sv) { var id = sv.dataset.vsave, inp = document.querySelector('[data-vpw="' + id + '"]'), pw = inp && inp.value.trim(); if (!pw) { toast("Enter the new password first.", true); return; }
      sv.disabled = true; api("?vault=" + id, { method: "PATCH", body: JSON.stringify({ password: pw }) }).then(function () { toast("Saved: ready for the next customer"); vaultList(); }).catch(function (er) { toast(er.message, true); sv.disabled = false; }); }
    var pp = e.target.closest("[data-vpp]");
    if (pp) { var pid = pp.dataset.vpp, pf = document.querySelector('[data-vpf="' + pid + '"]'), pn = document.querySelector('[data-vpn="' + pid + '"]');
      pp.disabled = true; api("?vault=" + pid, { method: "PATCH", body: JSON.stringify({ profile: pf ? pf.value.trim() : "", pin: pn ? pn.value.trim() : "" }) }).then(function () { toast("Profile and PIN saved"); vaultList(); }).catch(function (er) { toast(er.message, true); pp.disabled = false; }); }
    var rp = e.target.closest("[data-vrep]");
    if (rp) { var rid = rp.dataset.vrep, ne = document.querySelector('[data-vne="' + rid + '"]'), np = document.querySelector('[data-vnp="' + rid + '"]'), em = ne && ne.value.trim(), pw2 = np && np.value.trim(); if (!em || !pw2) { toast("Enter the new account's email and password.", true); return; }
      rp.disabled = true; api("?vault=" + rid, { method: "PATCH", body: JSON.stringify({ email: em, password: pw2, note: "" }) }).then(function () { toast("Login replaced: ready for the next customer"); vaultList(); }).catch(function (er) { toast(er.message, true); rp.disabled = false; }); }
    if (dl && confirm(vaultAsk(dl.dataset.vdel))) api("?vault=" + dl.dataset.vdel, { method: "DELETE" }).then(function () { toast("Removed from the vault"); vaultList(); }).catch(function (er) { toast(er.message, true); });
  });
  function toast(m, bad) { var t = $("#toast"); t.textContent = m; t.className = "adm-toast on" + (bad ? " err" : ""); clearTimeout(toast.t); toast.t = setTimeout(function () { t.className = "adm-toast"; }, 3200); }
  var CPI = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>';
  /* Copy the number the way the Google Sheet stores it: +8801722357095 (no spaces or dashes) */
  function sheetPhone(n) { var d = String(n || "").replace(/\D/g, ""); if (/^880/.test(d)) return "+" + d; if (/^0/.test(d)) return "+88" + d; if (/^1\d{9}$/.test(d)) return "+880" + d; return String(n || "").trim(); }
  function emailCp(e) { e = String(e || "").trim(); return e ? esc(e) + ' <button type="button" class="adm-cp" data-copy="' + esc(e) + '" aria-label="Copy email" title="Copy email">' + CPI + "</button>" : ""; }
  function phoneCp(n) { n = String(n || "").trim(); return n ? esc(n) + ' <button type="button" class="adm-cp" data-copy="' + esc(sheetPhone(n)) + '" aria-label="Copy number" title="Copy number">' + CPI + "</button>" : ""; }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-copy]"); if (!b) return; var v = b.dataset.copy;
    var ok = function () { b.classList.add("on"); toast("Copied " + v); setTimeout(function () { b.classList.remove("on"); }, 1200); };
    try { navigator.clipboard.writeText(v).then(ok, function () { fb(); }); } catch (x) { fb(); }
    function fb() { var t = document.createElement("textarea"); t.value = v; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); ok(); } catch (y) {} t.remove(); }
  });
  document.querySelectorAll(".adm-tab").forEach(function (b) { b.addEventListener("click", function () { document.querySelectorAll(".adm-tab").forEach(function (x) { x.setAttribute("aria-selected", x === b ? "true" : "false"); }); document.querySelectorAll(".adm-pane").forEach(function (p) { p.hidden = p.dataset.p !== b.dataset.t; }); }); });
  $("#reco").addEventListener("click", function () {
    var b = this; b.disabled = true; b.textContent = "Checking EPS…";
    api("?reconcile=1", { method: "POST" }).then(function (d) {
      var f = d.found || [];
      toast(f.length ? f.length + " missed payment(s) or missing purchase record(s) fixed: " + f.map(function (x) { return (x.name || x.email) + (x.amount ? " ৳" + x.amount : ""); }).join(", ") : "Checked " + d.checked + " unpaid order(s): none are paid on EPS.");
      orders(); list();
    }).catch(function (e) { toast(e.message || "Could not check EPS.", 1); }).then(function () { b.disabled = false; b.textContent = "Check EPS for missed payments"; });
  });
  function orders() {
    api("?view=orders").then(function (d) { ORD = d.rows; drawOrders(); stats(); todayPaint(); }).catch(function (e) { $("#ocnt").textContent = e.message; });
  }
  function drawOrders() {
    var f = $("#of").value, ty = $("#ot").value, isRn = function (o) { return !!o.renew; }, rows = ORD.filter(function (o) { return (f === "all" || (o.delivery || "pending") === f) && (ty === "all" || (ty === "renew") === isRn(o)); });
    $("#orows").innerHTML = rows.map(function (o) {
      var dn = o.delivery === "delivered", rf = o.delivery === "refunded", isGift = (o.lines || []).some(function (l) { return l && l.gift_code; }), t = new Date(Date.parse(o.paid_at || o.created_at) + 6 * 3600e3).toISOString().slice(0, 16).replace("T", " ");
      var items = (o.lines || []).map(function (l) { return (o.renew ? '<span class="adm-pill ok" style="margin-right:6px">Renewal</span>' : "") + (l.gift_code ? '<span class="adm-pill warn" style="margin-right:6px">Gift</span>' : "") + esc(l.name) + " · " + esc(l.plan) + (l.q > 1 ? " ×" + l.q : "") + (l.gift_code ? '<br><small class="adm-who">Bought as a gift: the buyer gets a link to share, and the recipient\u2019s account is set up when they claim it. Nothing to deliver by hand.</small>' : "") + (l.prof && l.prof.n ? '<br><small class="adm-who">Profile: <b>' + esc(l.prof.n) + "</b>" + (l.prof.pin ? " \u00b7 PIN: <b>" + esc(l.prof.pin) + "</b>" : "") + "</small>" : ""); }).join("<br>");
      return '<tr><td data-l="Paid">' + esc(t) + '</td><td data-l="Customer"><div><b>' + esc(o.name || "") + "</b><br>" + emailCp(o.email) + "<br>" + phoneCp(o.phone) + '</div></td><td data-l="Bought"><div>' + items + '</div></td><td data-l="Order ID" class="adm-id">' + esc(o.mtid) + '</td><td data-l="Delivery"><div class="adm-btns">' + (rf || isGift ? "" : '<button class="ac-btn ac-sm' + (dn ? " ac-ghost" : "") + '" data-giv="' + esc(o.mtid) + '">' + (dn ? "Edit access" : "Give access") + "</button>") + (rf ? '<span class="adm-pill warn">Refunded</span><button class="ac-btn ac-sm ac-ghost" data-dv="' + esc(o.mtid) + '" data-to="pending">Undo</button>' : (isGift ? '<span class="adm-pill ok">Gift paid · nothing to deliver</span>' : '<button class="ac-btn ac-sm' + (dn ? " ac-ghost" : "") + '" data-dv="' + esc(o.mtid) + '" data-to="' + (dn ? "pending" : "delivered") + '">' + (dn ? "Delivered ✓ (undo)" : "Mark delivered") + '</button>') + '<button class="ac-btn ac-sm ac-ghost" data-dv="' + esc(o.mtid) + '" data-to="refunded">Refunded</button>') + "</div></td></tr>";
    }).join("");
    $("#ocnt").textContent = rows.length + " order" + (rows.length === 1 ? "" : "s") + ". Only paid orders appear here.";
  }
  $("#of").addEventListener("change", drawOrders);
  $("#ot").addEventListener("change", function () { if (this.value === "renew") $("#of").value = "all"; drawOrders(); });
  var rfdlg = $("#rfdlg"), rcur = null;
  function openRefund(id) {
    var o = ORD.filter(function (x) { return x.mtid === id; })[0]; if (!o) return; rcur = o;
    var tot = (o.lines || []).reduce(function (t, l) { return t + (l.price > 0 ? l.price * (l.q || 1) : 0); }, 0);
    $("#rds").textContent = (o.name || "") + " · " + o.email; $("#rda").value = tot || ""; $("#rdf").value = ""; $("#rdc").value = o.phone || ""; $("#rdr").value = ""; $("#rdn").value = ""; $("#rdt").checked = true;
    if (rfdlg.showModal) rfdlg.showModal(); else rfdlg.setAttribute("open", "");
  }
  var closeR = function () { if (rfdlg.close) rfdlg.close(); else rfdlg.removeAttribute("open"); };
  $("#rfdx").addEventListener("click", closeR);
  $("#rdsave").addEventListener("click", function () {
    if (!rcur) return; var b = this, id = rcur.mtid; b.disabled = true; b.textContent = "Saving…";
    var refund = { amount: +$("#rda").value || 0, fee: +$("#rdf").value || 0, method: $("#rdm").value, account: $("#rdc").value, ref: $("#rdr").value, note: $("#rdn").value, notify: $("#rdt").checked };
    api("?order=" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ delivery: "refunded", refund: refund }) })
      .then(function (d) {
        ORD.forEach(function (o) { if (o.mtid === id) { o.delivery = "refunded"; o.delivered_at = null; } });
        closeR(); drawOrders(); stats();
        toast(d.mailed ? "Marked as refunded. Email sent to the customer." : d.mailNote ? "Marked as refunded. " + d.mailNote : "Marked as refunded.", !d.mailed && !!d.mailNote);
      }).catch(function (er) { toast(er.message || "Could not update the order.", 1); }).then(function () { b.disabled = false; b.textContent = "Mark refunded"; });
  });

  /* ---------- Give access from the Paid orders list ---------- */
  var gdlg = $("#gdlg"), gcur = null, gsubs = [];
  var closeG = function () { if (gdlg.close) gdlg.close(); else gdlg.removeAttribute("open"); };
  function openGive(id) {
    var o = ORD.filter(function (x) { return x.mtid === id; })[0]; if (!o) return; gcur = o; gsubs = [];
    $("#gds").textContent = (o.name || "") + " · " + o.email; $("#gbody").innerHTML = '<p class="ac-note" style="padding:6px 2px">Loading…</p>';
    $("#gsave").disabled = $("#gdeliver").disabled = true;
    if (gdlg.showModal) gdlg.showModal(); else gdlg.setAttribute("open", "");
    api("?view=ordersubs&order=" + encodeURIComponent(id)).then(function (d) {
      gsubs = d.rows || [];
      if (!gsubs.length) { $("#gbody").innerHTML = '<p class="ac-note" style="padding:6px 2px">No purchase record was found for this order, so there is nothing to attach login details to. You can still mark it delivered.</p>'; $("#gdeliver").disabled = false; return; }
      $("#gbody").innerHTML = gsubs.map(function (r) { return '<div class="adm-part"><div class="adm-lab" style="margin:0 0 8px"><b>' + esc(r.service) + " · " + esc(r.plan) + "</b></div>" + accessHTML(r.access, r.service) + "</div>"; }).join("");
      [].forEach.call($("#gbody").querySelectorAll(".adm-acc"), syncAccess);
      $("#gsave").disabled = $("#gdeliver").disabled = false;
    }).catch(function (er) { $("#gbody").innerHTML = '<p class="ac-note" style="padding:6px 2px">' + esc(er.message || "Could not load.") + "</p>"; });
  }
  $("#gx").addEventListener("click", closeG);
  function giveSave(deliver, btn) {
    if (!gcur) return; var roots = [].slice.call($("#gbody").querySelectorAll(".adm-acc")), er = "";
    roots.forEach(function (r) { var x = accessError(r); if (x && !er) er = x; });
    if (er) { toast(er, 1); return; }
    var label = btn.textContent, id = gcur.mtid; $("#gsave").disabled = $("#gdeliver").disabled = true; btn.textContent = "Saving…";
    var saves = roots.map(function (r, i) { return api("?id=" + gsubs[i].id, { method: "PATCH", body: JSON.stringify(readAccess(r)) }); });
    Promise.all(saves).then(function () {
      if (!deliver) { toast("Access saved."); closeG(); return; }
      return api("?order=" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ delivery: "delivered" }) }).then(function (d) {
        ORD.forEach(function (o) { if (o.mtid === id) { o.delivery = "delivered"; o.delivered_at = d.row && d.row.delivered_at || null; } });
        closeG(); drawOrders(); stats();
        toast(d.mailed ? "Access saved and marked delivered. Email sent to the customer." : d.mailNote ? "Access saved and marked delivered. " + d.mailNote : "Access saved and marked delivered.", !d.mailed && !!d.mailNote);
      });
    }).catch(function (e2) { toast(e2.message || "Could not save.", 1); }).then(function () { btn.textContent = label; $("#gsave").disabled = $("#gdeliver").disabled = false; });
  }
  $("#gsave").addEventListener("click", function () { giveSave(false, this); });
  $("#gdeliver").addEventListener("click", function () { giveSave(true, this); });
  $("#orows").addEventListener("click", function (e) {
    var g = e.target.closest("[data-giv]"); if (g) { openGive(g.dataset.giv); return; }
    var b = e.target.closest("[data-dv]"); if (!b || b.disabled) return;
    var id = b.dataset.dv, to = b.dataset.to;
    if (to === "pending" && !confirm("Move this order back to Not delivered?")) return;
    if (to === "refunded") { openRefund(id); return; }
    var label = b.textContent; b.disabled = true; b.textContent = "Saving…";
    api("?order=" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ delivery: to }) })
      .then(function (d) {
        ORD.forEach(function (o) { if (o.mtid === id) { o.delivery = to; o.delivered_at = d.row && d.row.delivered_at || null; } });
        drawOrders(); stats();
        toast(to === "delivered" ? (d.mailed ? "Marked delivered. Email sent to the customer." : d.mailNote ? "Marked delivered. " + d.mailNote : "Marked delivered.") : "Moved back to Not delivered.", to === "delivered" && !d.mailed && !!d.mailNote);
      })
      .catch(function (er) { b.disabled = false; b.textContent = label; toast(er.message || "Could not update the order.", 1); });
  });
  $("#gf").addEventListener("submit", function (e) {
    e.preventDefault(); var b = e.target.querySelector("button[type=submit]"); key = $("#ak").value; $("#gm").textContent = ""; if (b) b.disabled = true;
    api("?session=1", { method: "POST", body: "{}" }).then(function (j) {
      tok = j.token; key = ""; $("#ak").value = ""; try { sessionStorage.setItem("sx_tok", tok); } catch (x) {} list();
    }).catch(function (er) { key = ""; $("#gm").textContent = er.message || "Could not sign in."; }).then(function () { if (b) b.disabled = false; });
  });
  /* Send to the Google Sheets: one tab at a time (big pages, fast) or everything, with progress on the row. */
  var syncing = false, SKEY = "sx_sheet_sync", sfilter = "all";
  function saved() { try { return JSON.parse(localStorage.getItem(SKEY) || "{}"); } catch (e) { return {}; } }
  function stamp(k, n) { var o = saved(); o[k] = { t: Date.now(), n: n }; try { localStorage.setItem(SKEY, JSON.stringify(o)); } catch (e) {} paintSync(); }
  function clock(t) { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  var TTABS = ["Adobe Express", "Adobe Lightroom", "ALTT", "Amazon Prime Video", "Apple Music", "Apple TV+", "Atrangii", "Audible", "Blinkist", "Brazzers", "Canva", "CapCut", "ChatGPT", "Chorki", "Claude", "Coursera", "Crunchyroll", "Disney+", "Duolingo", "ExpressVPN", "FapHouse", "Gamma AI", "Gemini Plus", "Google One", "Grammarly", "HBO Max", "Hoichoi", "Hulu", "IPTV", "JioHotstar", "LinkedIn Premium", "Microsoft 365", "Netflix", "Netflix Single Slot", "NordVPN", "Paramount+", "Quetext", "Save My Exams", "Scribd", "Skillshare", "SonyLIV", "Spotify", "Surfshark", "Tinder Platinum", "Truecaller", "Udemy", "Ullu", "YouTube Premium", "ZEE5", "Zoom Pro"], sq = "";
  (function () {   /* one row per Track Accounts tab, built from the list above */
    var g = $("#sytabs"); if (!g) return;
    var ring = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4"/></svg>';
    g.innerHTML = TTABS.map(function (n) {
      var h = 0; for (var c = 0; c < n.length; c++) h = (h * 31 + n.charCodeAt(c)) % 360;
      return '<div class="adm-sr" data-key="' + esc(n) + '"><div class="adm-sv"><i style="color:hsl(' + h + ',85%,75%);background:hsl(' + h + ',45%,16%)">' + esc(n.charAt(0).toUpperCase()) + '</i><div><b>' + esc(n) + '</b><small>' + esc(n) + ' tab</small></div></div><div class="adm-sc"><span class="adm-sp"><span class="adm-sl">Not synced yet</span></span></div><div class="adm-sc adm-stm">Never</div><div class="adm-sc adm-sn">\u2014</div><div class="adm-sc adm-sa"><button class="adm-sbtn" data-sync="' + esc(n) + '" type="button" aria-label="Sync ' + esc(n) + '">' + ring + 'Sync</button></div><em class="adm-sb"><u></u></em></div>';
    }).join("");
    if ($("#syt2")) $("#syt2").textContent = TTABS.length;
  })();
  function paintSync() {
    var o = saved(), full = o.tracks || o[""], rows = [].slice.call(document.querySelectorAll("#sytabs .adm-sr")), act = document.querySelector('.adm-sr[data-key="active"]'), ok = 0, sent = 0;
    function paint(r, own, last, vis) {
      r.classList.toggle("ok", !!last);
      if (!r.classList.contains("on")) r.querySelector(".adm-sl").textContent = last ? "Synced" : "Not synced yet";
      r.querySelector(".adm-stm").textContent = last ? clock(last.t) : "Never";
      var n = r.querySelector(".adm-sn");
      if (own && own === last) n.innerHTML = "<b>" + own.n + "</b>customer" + (own.n === 1 ? "" : "s"); else n.textContent = last ? "All tabs" : "\u2014";
      r.hidden = !vis;
    }
    if (act) { var ao = o.active || o[""]; paint(act, ao, ao, true); }
    rows.forEach(function (r) {
      var own = o[r.dataset.key], last = own && (!full || own.t >= full.t) ? own : full || own;   // "Sync all tabs" covers every tab too
      if (last) ok++;
      if (own && own === last) sent += own.n;
      paint(r, own, last, (sfilter === "ok" ? !!last : sfilter === "no" ? !last : true) && (!sq || r.dataset.key.toLowerCase().indexOf(sq) >= 0));
    });
    if (!$("#syn")) return;
    $("#syn").textContent = ok; $("#syc").textContent = sent; $("#syw").textContent = rows.length - ok;
    $("#sybar").style.width = (rows.length ? Math.round(ok / rows.length * 100) : 0) + "%";
    $("#sfa").textContent = rows.length; $("#sfo").textContent = ok; $("#sfn").textContent = rows.length - ok;
  }
  if ($("#syq")) $("#syq").addEventListener("input", function () { sq = this.value.trim().toLowerCase(); paintSync(); });
  paintSync();
  document.addEventListener("click", function (e) {
    var f = e.target.closest("[data-sf]"); if (!f) return;
    sfilter = f.dataset.sf;
    [].forEach.call(document.querySelectorAll("[data-sf]"), function (x) { x.classList.toggle("on", x === f); });
    paintSync();
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-sync]"); if (!b || syncing) return;
    var only = b.dataset.sync, tile = only ? b.closest(".adm-sr") : null, total = 0, size = only && only !== "active" ? 40 : 5, all = [].slice.call(document.querySelectorAll("[data-sync]"));
    var nm = only === "active" ? "Active Users" : only || "Track Accounts";
    var lab = tile && tile.querySelector(".adm-sl"), bar = tile && tile.querySelector(".adm-sb u"), allBtn = $("#sheetsync"), allLab = allBtn.querySelector("span") || allBtn, allTxt = allLab.textContent;
    syncing = true; all.forEach(function (x) { x.disabled = true; }); if (tile) { tile.classList.add("on"); if (lab) lab.textContent = "Sending…"; }
    var done = function (msg, bad) {
      syncing = false; all.forEach(function (x) { x.disabled = false; }); allLab.textContent = allTxt;
      if (tile) { tile.classList.remove("on"); if (bar) bar.style.width = "0"; }
      if (!bad) stamp(only, total); else paintSync();
      toast(msg, bad);
    };
    (function step(off, tries) {
      api("?sheetsync=1&size=" + size + "&offset=" + off + (only ? "&only=" + encodeURIComponent(only) : ""), { method: "POST", body: "{}" }).then(function (d) {
        if (!d.ok) { if ((tries || 0) < 2) return step(off, (tries || 0) + 1); return done(d.error || "Could not reach the sheet", true); }   // a page that times out is tried again (the upsert is safe to repeat)
        total += d.count; step.tot = d.total || step.tot || 0;
        var prog = (d.scanned || 0) + (step.tot ? " / " + step.tot : "");
        if (lab) lab.textContent = "Sending " + prog; else allLab.textContent = "Sending… " + prog;
        if (bar && step.tot) bar.style.width = Math.min(100, Math.round((d.scanned || 0) / step.tot * 100)) + "%";
        if (d.next != null) return step(d.next);
        done("Sent " + total + " customer" + (total === 1 ? "" : "s") + " to " + (only === "active" ? "the Active Users sheet" : only === "tracks" ? "Track Accounts (all tabs)" : "the " + nm + " tab"));
      }).catch(function (er) { done(er.message, true); });
    })(0, 0);
  });
  $("#sortby").addEventListener("change", list); if ($("#ctf")) $("#ctf").addEventListener("change", list);
  $("#rows").addEventListener("change", function (e) {
    var c = e.target.closest("[data-fs]"); if (!c) return; var on = c.checked;
    api("?id=" + c.dataset.fs, { method: "PATCH", body: JSON.stringify({ first_slot: on }) }).then(function () { toast(on ? "Marked as first slot" : "First slot removed"); list(); }).catch(function (er) { c.checked = !on; toast(/column|schema/i.test(er.message || "") ? "Run the first-slot SQL in Supabase first." : er.message, true); });
  });
  var t; $("#q").addEventListener("input", function () { clearTimeout(t); t = setTimeout(list, 300); });

  if ($("#plater")) $("#plater").addEventListener("change", function () { var on = this.checked; if ($("#pdwrap")) $("#pdwrap").hidden = !on; if ($("#plhint")) $("#plhint").hidden = !on; if (on && !$("#af").pay_due.value) { var d = new Date(Date.now() + 3 * 864e5); $("#af").pay_due.value = d.toISOString().slice(0, 10); } });
  $("#af").addEventListener("submit", function (e) {
    e.preventDefault(); var f = e.target, m = $("#am"), name = f.service.value, gift = isGift(name), o = f.plan.selectedOptions[0], mo = (function (n) { return n > 0 && n < 1 ? Math.round(n * 100) / 100 : Math.floor(n); })(Number(f.months.value)) || (o ? +o.dataset.m : 1), roots = [].slice.call($("#accbox").querySelectorAll(".adm-acc")), box = roots[0], er = "";
    roots.forEach(function (r, i) { var x = accessError(r); if (x && !er) er = (roots.length > 1 ? COMBO_PARTS[i] + ": " : "") + x; });
    if (er) { m.className = "ac-msg"; m.textContent = er; return; }
    if ($("#ctype") && $("#ctype").querySelector("[data-ct=reseller].on") && !(f.reseller && f.reseller.value)) { m.className = "ac-msg"; m.textContent = "Choose which reseller this sale is for (or switch Client type back to Customer)."; return; }
    if (!gift && !(mo > 0 && mo <= 12)) { m.className = "ac-msg"; m.textContent = "Months must be between 1 and 12."; return; }
    if (f.pay_later && f.pay_later.checked && !f.pay_due.value) { m.className = "ac-msg"; m.textContent = "Pick the date the customer will pay by."; return; }
    var acc = readAccess(box);
    if (isCombo(name) && roots.length === 2) acc = { parts: roots.map(readAccess) };
    if (gift && !acc.gifts.length) { m.className = "ac-msg"; m.textContent = "Add at least one gift card with an amount."; return; }
    var body = Object.assign({ email: f.email.value, name: f.name.value, phone: f.phone.value, wa_name: f.wa.value, reseller: f.reseller ? f.reseller.value : "", service: name, plan: gift ? "Gift card" : planText(mo), months: gift ? 6 : mo, start: f.start.value || null, first_slot: hasFs(name) && !!f.first_slot.checked, notes: (f.notes.value.trim() + (f.discount.value.trim() ? (f.notes.value.trim() ? " \u00b7 " : "") + "Discount " + f.discount.value.trim() + (/%/.test(f.discount.value) ? "" : " \u09f3") + " (admin)" : "")), price: f.price.value, pay_method: f.pay_method.value, txn_id: f.txn_id.value, channel: f.channel.value, supplier: supOn() && f.supplier ? f.supplier.value.trim() : "", notify: !(f.notify && !f.notify.checked), pay_later: !!(f.pay_later && f.pay_later.checked), pay_due: f.pay_later && f.pay_later.checked ? f.pay_due.value : "" }, acc);
    if (vSel && vSel.kind === "single" && vKind() === "single") body.vault_id = vSel.id;
    var sb = f.querySelector('[type="submit"]'); if (sb) sb.disabled = true; /* one click, one purchase */
    api("", { method: "POST", body: JSON.stringify(body) })
      .then(function (d) { if (!d || !(d.row || (d.rows && d.rows[0]))) throw new Error("The server did not confirm the new user. Check Active Users before adding again (adding the same details twice is blocked)."); d.row = d.row || d.rows[0]; var usedVault = !!(vSel && body.vault_id), usedShare = !!(vSel && vSel.kind === "share" && !body.vault_id); if (vSel) { vSel = null; vC.single = vC.share = vC.chatgpt = null; setTimeout(paintVault, 60); } addDone(body, d); var n = (d.rows || [d.row]).length; m.className = "ac-msg ok"; m.textContent = d.warn ? "Added, but account details were not saved: " + d.warn : (gift && n > 1 ? n + " gift cards added. " : "Added. ") + "Expires " + d.row.end_date + "." + (d.cashback ? " 2% cashback (\u09f3" + d.cashback + ") added to the customer's balance." : "") + (usedVault ? " The login came from the vault and the account was removed from it." : usedShare ? " The login came from a shared account (one slot used)." : "") + (d.emailed ? " The customer was emailed." : ""); toast(d.warn ? "Added, but account details were not saved." : gift && n > 1 ? n + " gift cards added." : "Subscription added."); f.email.value = f.name.value = f.phone.value = f.wa.value = f.start.value = f.notes.value = f.price.value = f.txn_id.value = ""; f.pay_method.value = ""; f.channel.value = ""; if (f.pay_later) f.pay_later.checked = false; if (f.notify) f.notify.checked = true; if (f.pay_due) f.pay_due.value = ""; ["#pdwrap", "#plhint"].forEach(function (q) { var x = $(q); if (x) x.hidden = true; }); plans(); $("#mon").value = ""; setMon(); addRefresh(); list(); })
      .catch(function (er) { m.className = "ac-msg"; m.textContent = er.message; if (er.status === 409 && /vault/i.test(er.message || "")) { vReset(); vC.single = vC.share = vC.chatgpt = null; paintVault(); } })
      .then(function () { if (sb) sb.disabled = false; });
  });

  /* Edit dialog: purchase details + login access */

  /* Paid with Binance means the amount is in USDT: switch the amount label to match, in every form that has a payment method. */
  function curSync() {
    document.querySelectorAll('select[name="pay_method"],#xpm,#cpm,#ppm,select[data-d="pay_method"]').forEach(function (sel) {
      var box = sel.closest("form,.adm-sec,dialog,.adm-cb") || document, am = box.querySelector('input[name="price"],#xamt,#camt,#pamt,input[data-d="price"]');
      if (!am) return;
      var lb = am.id ? box.querySelector('label[for="' + am.id + '"]') : (am.parentElement && am.parentElement.querySelector("label"));
      if (!lb) return;
      var usdt = /^binance/i.test(sel.value), t = lb.textContent;
      lb.textContent = usdt ? t.replace(/\(৳\)/, "(USDT)") : t.replace(/\(USDT\)/, "(৳)");
      am.placeholder = usdt ? "e.g. 3.5" : (am.placeholder === "e.g. 3.5" ? "e.g. 450" : am.placeholder);
    });
  }
  document.addEventListener("change", curSync); document.addEventListener("click", function () { setTimeout(curSync, 0); });
  var PAYM = ["Cash", "bKash", "Nagad", "Rocket", "Upay", "Tap", "Bank transfer", "Binance (USDT)", "Online (EPS)", "Other"], CHAN = ["WhatsApp", "Reseller WhatsApp", "Facebook", "Instagram", "Phone call", "Website", "Other"];
  function opts(list, val) { var l = list.slice(); if (val && l.indexOf(val) < 0) l.unshift(val); return '<option value="">Not recorded</option>' + l.map(function (o) { return "<option" + (o === val ? " selected" : "") + ">" + esc(o) + "</option>"; }).join(""); }
  function fld(label, inner, wide) { return "<div" + (wide ? ' style="grid-column:1/-1"' : "") + "><label>" + label + "</label>" + inner + "</div>"; }
  function inp(k, v, extra) { return '<input class="ac-in" data-d="' + k + '" value="' + esc(v == null ? "" : v) + '" ' + (extra || "") + ">"; }
  /* Partial refund after delivery: amount, how it was sent, and why. */
  function refundHTML(s) {
    var has = Number(s.refund_amount) > 0, paid = s.price == null ? null : Number(s.price);
    return '<div class="adm-sec" id="dref" style="margin-top:14px"><h4 style="margin:0 0 4px">Partial refund</h4><small style="display:block;margin-bottom:10px;color:var(--mut)">' +
      (has ? "Refunded ৳" + esc(s.refund_amount) + (s.refunded_at ? " on " + esc(String(s.refunded_at).slice(0, 10)) : "") + (paid != null ? " · Net kept ৳" + Math.round((paid - Number(s.refund_amount)) * 100) / 100 : "") + ". Clear the amount to remove it." : "Use this when part of the payment is returned to the customer after delivery.") +
      '</small><div class="adm-grid adm-grid2">' + fld("Refund amount (৳)", inp("refund_amount", has ? s.refund_amount : "", 'inputmode="decimal" placeholder="e.g. 150"')) +
      fld("Refunded via", '<select class="ac-in" data-d="refund_method">' + opts(PAYM, s.refund_method) + "</select>") +
      fld("Reason", inp("refund_note", s.refund_note, 'maxlength="200" placeholder="e.g. 1 month unused after migration"'), true) + "</div></div>";
  }
  /* Plan dropdown in Purchase details: the service's real plans, like the Add form. Changing it fills the length, moves the expiry when the length changes, and suggests the price difference. */
  function sdProd(name) { return P.filter(function (x) { return x.name === name; })[0]; }
  function sdDur(p) { return !!p && !isGift(p.name) && p.variants.every(function (v) { return v.plans.every(function (pl) { return /^\d+ (Month|Months|Year)$/.test(pl.v); }); }); }
  function sdVar(p, plan) {
    var m = p.variants.filter(function (v) { return plan === v.n || String(plan).indexOf(v.n + " · ") === 0; })[0];
    return m || (p.variants.length === 1 && /^\d+ (Month|Months|Year)$/.test(plan) ? p.variants[0] : null);
  }
  function sdPlanHTML(service, s) {
    var p = sdProd(service), plan = s.plan || "";
    if (!p || isGift(service)) return inp("plan", plan, 'maxlength="80"');
    if (isCombo(service)) {   /* a combo row is one line of a pack ("Pack 1 \u00b7 Netflix"): pick the pack, the line stays */
      var lm = /\s\u00b7\s(Netflix|Prime Video)$/.exec(plan); if (!lm) return inp("plan", plan, 'maxlength="80"');
      var co = [], ch = false; p.variants[0].plans.forEach(function (pl) { var t = pl.v + " \u00b7 " + lm[1], on = t === plan; ch = ch || on; co.push('<option value="' + esc(t) + '" data-m="' + pl.m + '" data-p="' + (Number(pl.p) || 0) + '"' + (on ? " selected" : "") + ">" + esc(t) + (Number(pl.p) ? " \u00b7 \u09f3" + pl.p : "") + "</option>"); });
      if (!ch) co.unshift('<option value="__keep" data-keep="1" selected>' + esc(plan) + " (current)</option>");
      return '<select class="ac-in" data-d="plan">' + co.join("") + "</select>";
    }
    var dur = sdDur(p), o = [], hit = false;
    if (dur) { var mv = sdVar(p, plan); p.variants.forEach(function (v, i) { var on = v === mv; hit = hit || on; o.push('<option value="' + i + '" data-dur="1"' + (on ? " selected" : "") + ">" + esc(v.n) + "</option>"); }); }
    else p.variants.forEach(function (v) { v.plans.forEach(function (pl) { var t = (p.variants.length > 1 ? v.n + " · " : "") + pl.v, on = t === plan; hit = hit || on; o.push('<option value="' + esc(t) + '" data-m="' + pl.m + '" data-p="' + (Number(pl.p) || 0) + '"' + (on ? " selected" : "") + ">" + esc(t) + (Number(pl.p) ? " · ৳" + pl.p : "") + "</option>"); }); });
    if (!hit) o.unshift('<option value="__keep" data-keep="1" selected>' + esc(plan || "Not set") + " (current)</option>");
    return '<select class="ac-in" data-d="plan">' + o.join("") + "</select>";
  }
  function sdPrice(p, opt, mo) {
    if (!p || !opt || opt.dataset.keep || !(mo >= 1)) return 0;
    if (opt.dataset.dur) { var v = p.variants[+opt.value] || p.variants[0], ex = v.plans.filter(function (x) { return x.m === mo; })[0], one = v.plans.filter(function (x) { return x.m === 1; })[0]; return ex ? Number(ex.p) || 0 : one ? (Number(one.p) || 0) * mo : 0; }
    var pp = Number(opt.dataset.p) || 0, pm = +opt.dataset.m || 1; return pp ? (mo === pm ? pp : Math.round(pp / pm * mo)) : 0;
  }
  function sdText(o, sel) {   /* the plan text that is saved: unchanged when nothing was changed */
    var so = sel.selectedOptions[0], mo = parseFloat(o.months) || 0, p = sdProd(o.service);
    if (!so || so.dataset.keep || !p) return cur.plan;
    if (so.dataset.dur) { var v = p.variants[+so.value], mv = sdVar(p, cur.plan); return mv === v && mo === parseFloat(cur.months) ? cur.plan : (p.variants.length > 1 ? v.n + " · " : "") + durLabel(mo); }
    return so.value === cur.plan && mo === parseFloat(cur.months) ? cur.plan : planLabel(so.value, +so.dataset.m || 1, mo);
  }
  function sdHint() {
    var h = $("#dphint"), sel = $("#dbody").querySelector('select[data-d="plan"]'); if (!h || !sel) { if (h) h.hidden = true; return; }
    var g = function (k) { return $("#dbody").querySelector('[data-d="' + k + '"]'); }, o = { service: g("service").value.trim(), months: g("months").value }, mo = parseFloat(o.months) || 0, p = sdProd(o.service), so = sel.selectedOptions[0];
    if (!so || so.dataset.keep || sdText(o, sel) === cur.plan && mo === parseFloat(cur.months) && o.service === cur.service) { h.hidden = true; return; }
    var np = sdPrice(p, so, mo), op = 0;
    if (p && o.service === cur.service) { var oc = [].filter.call(sel.options, function (x) { return !x.dataset.keep && (x.dataset.dur ? sdVar(p, cur.plan) === p.variants[+x.value] : x.value === cur.plan); })[0]; op = sdPrice(p, oc, parseFloat(cur.months) || 0); }
    var diff = op && np ? np - op : null, tk = function (n) { return "৳" + Math.abs(n).toLocaleString("en-US"); };
    h.innerHTML = (op && np ? "Plan price <b>" + tk(op) + "</b> → <b>" + tk(np) + "</b>. " : np ? "Plan price <b>" + tk(np) + "</b>. " : "") +
      "Expiry <b>" + esc(g("end_date").value || cur.end_date || "") + "</b>." +
      (diff != null ? (diff > 0 ? ' <button type="button" class="ac-btn ac-ghost ac-sm" data-sdadd="' + diff + '">Add ' + tk(diff) + " to amount paid</button>" : diff < 0 ? " The new plan costs " + tk(diff) + " less." : "") : np ? ' <button type="button" data-sdadd="' + np + '" data-sdset="1">Use ' + tk(np) + " as amount paid</button>" : "");
    h.hidden = false;
  }
  function sdMonths(m) { var st = $("#dbody").querySelector('[data-d="start_date"]'), en = $("#dbody").querySelector('[data-d="end_date"]'); var sv = $("#dbody").querySelector('[data-d="service"]'); if (st && en && st.value && m > 0) en.value = addFor(sv ? sv.value.trim() : "", st.value, m); }
  $("#dbody").addEventListener("change", function (e) {
    var t = e.target, d = t.dataset && t.dataset.d; if (!d) return;
    var mon = $("#dbody").querySelector('[data-d="months"]');
    if (d === "service") {
      $("#dpl").innerHTML = sdPlanHTML(t.value.trim(), { plan: "", service: t.value.trim() });
      var ps2 = $("#dpl").querySelector("select"), kp = ps2 && ps2.querySelector("[data-keep]");   /* a different service: start from its first real plan */
      if (kp && ps2.options.length > 1) { kp.remove(); ps2.selectedIndex = 0; var f0 = ps2.options[0]; if (f0.dataset.m) { mon.value = f0.dataset.m; sdMonths(+f0.dataset.m); } }
    }
    if (d === "plan") { var so = t.selectedOptions[0]; if (so && so.dataset.m && mon.value !== so.dataset.m) { mon.value = so.dataset.m; sdMonths(+so.dataset.m); } }
    if (d === "service" || d === "plan" || d === "months" || d === "start_date") sdHint();
  });
  $("#dbody").addEventListener("input", function (e) { var t = e.target; if (t.dataset && t.dataset.d === "months") { sdMonths(parseFloat(t.value) || 0); sdHint(); } });
  $("#dbody").addEventListener("click", function (e) {
    var b = e.target.closest("[data-sdadd]"); if (!b) return; var pr = $("#dbody").querySelector('[data-d="price"]'), n = Number(b.dataset.sdadd) || 0;
    pr.value = String(b.dataset.sdset ? n : Math.round(((Number(String(pr.value).replace(/[^0-9.]/g, "")) || 0) + n) * 100) / 100); b.remove();
  });
  function detailsHTML(s) {
    return '<div class="adm-sec" id="ddet"><h4 style="margin:0 0 10px">Purchase details</h4><div class="adm-grid adm-grid2">' +
      fld("Customer name", inp("name", s.name, 'maxlength="60"')) + fld("Email", inp("email", s.email, 'type="email" maxlength="120"')) +
      fld("Mobile", inp("phone", s.phone, 'maxlength="25" inputmode="tel"')) + fld("WhatsApp name", inp("wa_name", s.wa_name, 'maxlength="60" placeholder="The name shown in WhatsApp"')) + fld("Source", '<select class="ac-in" data-d="source"><option value="admin"' + (s.source !== "online" ? " selected" : "") + '>Added by you (admin)</option><option value="online"' + (s.source === "online" ? " selected" : "") + ">Website order (online)</option></select>") +
      fld("Service", '<select class="ac-in" data-d="service">' + (P.some(function (x) { return x.name === s.service; }) ? "" : '<option selected>' + esc(s.service) + "</option>") + P.map(function (x) { return "<option" + (x.name === s.service ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join("") + "</select>") + fld("Plan", '<div id="dpl">' + sdPlanHTML(s.service, s) + "</div>")  +
      fld("Months", inp("months", s.months, 'type="number" min="1" max="60"')) + fld("Start date", inp("start_date", s.start_date, 'type="date"')) +
      fld("Expiry date", inp("end_date", s.end_date, 'type="date"')) + fld("Amount paid (৳)", inp("price", s.price == null ? "" : s.price, 'inputmode="decimal"')) +
      fld("Paid with", '<select class="ac-in" data-d="pay_method">' + opts(PAYM, s.pay_method) + "</select>") +
      '<div id="dphint" class="ac-note" style="grid-column:1/-1;margin:-4px 0 6px;display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center" hidden></div>' + fld("Transaction ID", inp("txn_id", s.txn_id, 'maxlength="60"')) +
      fld("Sold through", '<select class="ac-in" data-d="channel">' + opts(CHAN, s.channel) + "</select>") + fld("Notes", inp("notes", s.notes, 'maxlength="200"')) +
      (/^(JioHotstar|Spotify)$/.test(s.service) ? fld("Supplier <small>(only you see this)</small>", inp("supplier", s.supplier, 'maxlength="60" placeholder="Who the account came from"')) : "") +
      "</div>" + refundHTML(s) + (s.order_ref ? '<small style="display:block;margin-top:8px;color:var(--mut)">Order reference: ' + esc(s.order_ref) + "</small>" : "") + "</div>";
  }
  function readDetails() {
    var o = {}; [].forEach.call($("#dbody").querySelectorAll("[data-d]"), function (e) { o[e.dataset.d] = e.value.trim(); });
    var ps = $("#dbody").querySelector('select[data-d="plan"]'); if (ps && cur) o.plan = sdText(o, ps);
    return o;
  }
  function detailsError(o) {
    if (!o.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(o.email)) return "Enter a valid email address.";
    if (!o.service || !o.plan) return "Service and plan cannot be empty.";
    var m = parseFloat(o.months); if (!(m > 0 && m <= 60)) return "Months must be between 1 and 60.";
    if (!o.start_date || !o.end_date) return "Start and expiry dates are required.";
    if (o.end_date < o.start_date) return "The expiry date is before the start date.";
    if (o.price && !(Number(o.price.replace(/[^0-9.]/g, "")) >= 0)) return "Amount paid is not valid.";
    if (o.refund_amount) { var rf = Number(o.refund_amount.replace(/[^0-9.]/g, "")), pd = Number(String(o.price || "").replace(/[^0-9.]/g, "")); if (!(rf > 0)) return "Refund amount is not valid."; if (pd > 0 && rf > pd) return "The refund cannot be more than the amount paid (৳" + pd + ")."; }
    return "";
  }
  /* "More" menu on each Active Users row: closes after a choice or a click anywhere else */
  document.addEventListener("click", function (e) {
    var mine = e.target.closest && e.target.closest(".adm-more"), pick = e.target.closest && e.target.closest(".adm-mm button");
    document.querySelectorAll(".adm-more[open]").forEach(function (m) { if (m !== mine || pick) m.open = false; });
  });
  /* Mark as paid: one dialog (amount, paid with, transaction ID) instead of three prompts */
  var pdlg = $("#pdlg"), pps = null, closeP = function () { pps = null; if (pdlg.close) pdlg.close(); else pdlg.removeAttribute("open"); };
  $("#ppm").innerHTML = opts(PAYM, "");
  $("#pdx").addEventListener("click", closeP); $("#pdno").addEventListener("click", closeP);
  function savePaid() {
    if (!pps) return; var b = $("#pdgo"), s = pps, amt = $("#pamt").value.trim().replace(/,/g, ""), pm = $("#ppm").value, tx = $("#ptx").value.trim();
    if (amt && !(Number(amt) >= 0)) { $("#perr").textContent = "Enter the amount as a number, for example 450."; $("#perr").hidden = false; return; }
    var dvP = s.nm != null ? Number(s.price) || 0 : dueOf(s);
    if (amt && Number(amt) > 0 && dvP > 0 && Number(amt) < dvP - 0.009) {   // part payment: record it, the rest stays due
      var left = Math.round((dvP - Number(amt)) * 100) / 100, pp = { due_amount: String(left) }; if (pm) pp.pay_method = pm; if (tx) pp.txn_id = tx;
      b.disabled = true; $("#perr").hidden = true;
      api("?id=" + s.id, { method: "PATCH", body: JSON.stringify(pp) }).then(function () { closeP(); toast("Part payment saved. \u09f3" + left + " is still due."); list(); if (RM) rmLoad(); })
        .catch(function (er) { $("#perr").textContent = er.message || "Could not save."; $("#perr").hidden = false; }).then(function () { b.disabled = false; });
      return;
    }
    var pb = { unpaid: false }; if (pm) pb.pay_method = pm; if (tx) pb.txn_id = tx;
    if (amt) { var nm = s.nm != null ? s.nm : Number(s.due_amount) > 0, agr = s.agreed != null ? Number(s.agreed) : Number(s.price) || 0, dv = s.nm != null ? Number(s.price) || 0 : dueOf(s); pb.price = nm ? String(Math.max(0, Math.round((agr - dv + Number(amt)) * 100) / 100)) : amt; }
    b.disabled = true; $("#perr").hidden = true;
    api("?id=" + s.id, { method: "PATCH", body: JSON.stringify(pb) }).then(function () { closeP(); toast("Marked paid."); list(); if (RM) rmLoad(); })
      .catch(function (er) { $("#perr").textContent = er.message || "Could not save."; $("#perr").hidden = false; }).then(function () { b.disabled = false; });
  }
  function openPaid(x) {
    pps = x; $("#psub").textContent = (x.name ? x.name + " \u00b7 " : "") + x.email + " \u00b7 " + x.service + " " + (x.plan || "");
    $("#pamt").value = x.price > 0 ? x.price : ""; $("#ppm").value = ""; $("#ptx").value = ""; $("#perr").hidden = true;
    if (pdlg.showModal) pdlg.showModal(); else pdlg.setAttribute("open", ""); setTimeout(function () { $("#pamt").focus(); }, 50);
  }
  /* Mark an existing subscription as owed (access stays on, the money comes later) */
  function dueOf(s) { return Number(s.due_amount) > 0 ? Number(s.due_amount) : Number(s.price) || 0; }   // what is still to pay: due_amount, or the whole price on older pay-later rows
  var odlg = $("#odlg"), ops = null, closeO = function () { ops = null; if (odlg.close) odlg.close(); else odlg.removeAttribute("open"); };
  $("#odx").addEventListener("click", closeO); $("#ono").addEventListener("click", closeO);
  $("#rows").addEventListener("click", function (e) {
    var o = e.target.closest("[data-owe]"); if (!o) return; ops = SUBS[+o.dataset.owe]; if (!ops) return;
    $("#osub").textContent = (ops.name ? ops.name + " \u00b7 " : "") + ops.email + " \u00b7 " + ops.service + " " + (ops.plan || "");
    $("#oamt").value = dueOf(ops) > 0 ? dueOf(ops) : ""; var d = new Date(Date.now() + 6 * 3600000 + 7 * 86400000); $("#odue").value = d.toISOString().slice(0, 10); $("#oerr").hidden = true;
    var det = o.closest("details"); if (det) det.open = false;
    if (odlg.showModal) odlg.showModal(); else odlg.setAttribute("open", ""); setTimeout(function () { $("#oamt").focus(); }, 50);
  });
  $("#ogo").addEventListener("click", function () {
    if (!ops) return; var b = this, amt = $("#oamt").value.trim().replace(/,/g, ""), due = $("#odue").value, er = $("#oerr");
    if (!(Number(amt) > 0)) { er.textContent = "Enter the amount still to pay, for example 450."; er.hidden = false; return; }
    if (!due) { er.textContent = "Pick the pay-by date."; er.hidden = false; return; }
    b.disabled = true; er.hidden = true;
    api("?id=" + encodeURIComponent(ops.id), { method: "PATCH", body: JSON.stringify({ unpaid: true, pay_due: due, due_amount: amt }) }).then(function () { closeO(); toast("Saved. It now shows under Pay later in Reminders, and the customer sees it as a payment due."); list(); if (RM) rmLoad(); })
      .catch(function (x) { er.textContent = x.message || "Could not save."; er.hidden = false; }).then(function () { b.disabled = false; });
  });
  $("#pdgo").addEventListener("click", savePaid);
  pdlg.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); savePaid(); } });
  /* Edit access dialog */
  var dlg = $("#dlg"), cur = null;
  $("#rows").addEventListener("click", function (e) {
    var b = e.target.closest("[data-edit]"), d = e.target.closest("[data-del]"), x = e.target.closest("[data-ext]"), g = e.target.closest("[data-chg]"), rp = e.target.closest("[data-rep]");
    var pd = e.target.closest("[data-paid]");
    if (pd) {
      pps = SUBS[+pd.dataset.paid]; if (!pps) return;
      $("#psub").textContent = (pps.name ? pps.name + " \u00b7 " : "") + pps.email + " \u00b7 " + pps.service + " " + (pps.plan || "");
      $("#pamt").value = dueOf(pps) > 0 ? dueOf(pps) : ""; $("#ppm").value = pps.pay_method || ""; $("#ptx").value = ""; $("#perr").hidden = true;
      if (pdlg.showModal) pdlg.showModal(); else pdlg.setAttribute("open", ""); setTimeout(function () { $("#pamt").focus(); }, 50);
      return;
    }
    if (rp) { openReplace(SUBS[+rp.dataset.rep]); return; }
    if (g) { cs = SUBS[+g.dataset.chg]; CP = cPlans(cs); $("#csub").textContent = (cs.name ? cs.name + " \u00b7 " : "") + cs.email + " \u00b7 " + cs.service + " \u00b7 now " + (cs.plan || ""); $("#cdsv").innerHTML = (P.some(function (x) { return x.name === cs.service; }) ? "" : "<option selected>" + esc(cs.service) + "</option>") + P.map(function (x) { return "<option" + (x.name === cs.service ? " selected" : "") + ">" + esc(x.name) + "</option>"; }).join(""); $("#cdsv").value = cs.service; cFill(); $("#camt").value = ""; $("#ctx").value = ""; $("#cpm").value = ""; $("#cch").value = ""; ["#cae", "#cap", "#caf", "#cai", "#caph", "#caov", "#caof", "#cne", "#cnp", "#cnf", "#cni"].forEach(function (k) { $(k).value = ""; $(k).disabled = false; }); $("#cam").value = ""; $("#cacc").value = "BD"; cMode(); $("#cnlon").checked = true; CNV = []; $("#cnv").innerHTML = ""; $("#cerr").hidden = true; cInfo(); if (cdlg.showModal) cdlg.showModal(); else cdlg.setAttribute("open", ""); }
    if (x) { xOpen(SUBS[+x.dataset.ext]); return; }
    if (b) { cur = SUBS[+b.dataset.edit]; $("#dt").textContent = (cur.manual_id ? "Manual ID " + cur.manual_id + " · " : "") + cur.service + " · " + cur.plan; $("#ds").textContent = cur.email; $("#dbody").innerHTML = detailsHTML(cur) + accessHTML(cur.access, cur.service); syncAccess($("#ddet").nextSibling); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", ""); }
    if (d) { var s = SUBS.filter(function (x) { return String(x.id) === d.dataset.del; })[0] || {}; delId = d.dataset.del; $("#delmail").checked = true; $("#delsub").textContent = (s.name ? s.name + " · " : "") + (s.email || "") + (s.service ? " · " + s.service + " " + (s.plan || "") : ""); $("#delpw").value = ""; $("#delerr").hidden = true; $("#delfp").hidden = !pkOk; if (deldlg.showModal) deldlg.showModal(); else deldlg.setAttribute("open", ""); setTimeout(function () { $("#delpw").focus(); }, 50); }
  });

  /* Replace account: the customer keeps the plan and dates, the old login is removed everywhere, and the history is kept (only the two account names with the middle hidden). */
  var rpdlg = $("#rpdlg"), rps = null, closeRp = function () { rps = null; if (rpdlg.close) rpdlg.close(); else rpdlg.removeAttribute("open"); };
  function rpHist(h) {
    $("#rphist").innerHTML = h && h.length ? h.map(function (x) { var d = new Date(Date.parse(x.at) + 6 * 3600000).toISOString().slice(0, 10); return '<div class="adm-rhr"><b>' + esc(d) + "</b> \u00b7 " + esc(x.reason || "Replaced") + "<br><small>" + (x.from ? esc(x.from) + " \u2192 " : "") + esc(x.to) + (x.note ? " \u00b7 " + esc(x.note) : "") + "</small></div>"; }).join("") : '<p class="ac-note" style="margin:0">No replacements yet.</p>';
  }
  var RPV = [], rpSlot = function (s) { return (/^netflix$/i.test(s.service) && /single/i.test(s.plan || "")) || (isCombo(s.service) && /^pack\s*3\b.*netflix/i.test(s.plan || "")); };
  function rpVaultFill() {   /* choosing a vault account fills the login boxes and locks them; "type a login" unlocks them */
    var v = RPV.filter(function (x) { return String(x.id) === $("#rpvs").value; })[0], a = $("#rpacc").firstChild; if (!a) return;
    var set = function (k, val) { var e = a.querySelector('[data-a="' + k + '"]'); if (e) { e.value = v ? val : ""; e.disabled = !!v; } };
    if (v) { var r = a.querySelector('input[type=radio][value="email_pass"]'); if (r) { r.checked = true; syncAccess(a); } }
    set("acct_email", v && v.email); set("acct_pass", v && v.password); set("acct_profile", v && v.profile); set("acct_pin", v && v.pin);
  }
  function rpVault(s) {
    RPV = []; $("#rpvw").hidden = !rpSlot(s); if (!rpSlot(s)) return;
    $("#rpvs").innerHTML = '<option value="">Loading\u2026</option>'; $("#rpvn").textContent = "";
    api("?view=vault").then(function (j) {
      if (rps !== s) return;
      RPV = (j.rows || []).filter(function (v) { return v.status === "ready" && /^netflix$/i.test(v.service) && /single/i.test(v.plan); });
      $("#rpvs").innerHTML = '<option value="">Type a login below instead</option>' + RPV.map(function (v) { return '<option value="' + v.id + '">' + esc(v.email) + (v.profile ? " \u00b7 " + esc(v.profile) : "") + "</option>"; }).join("");
      $("#rpvn").textContent = RPV.length ? RPV.length + " ready account" + (RPV.length === 1 ? "" : "s") + " in the vault. The one you pick leaves the vault." : "No ready account in the vault right now. Add one in the Vault tab, or type a login below.";
    }).catch(function () { $("#rpvs").innerHTML = '<option value="">Type a login below instead</option>'; });
  }
  $("#rpvs").addEventListener("change", rpVaultFill);
  function openReplace(s) {
    if (!s) return; rps = s; $("#rpsub").textContent = (s.name ? s.name + " \u00b7 " : "") + s.email + " \u00b7 " + s.service + " " + (s.plan || ""); $("#rprs").selectedIndex = 0; $("#rpnt").value = ""; $("#rperr").hidden = true; $("#rpok").style.display = "none"; $("#rpgo").hidden = false; $("#rpno").textContent = "Cancel";
    $("#rpacc").innerHTML = accessHTML({}, s.service); syncAccess($("#rpacc").firstChild); rpVault(s); rpHist(null); $("#rphist").innerHTML = '<p class="ac-note" style="margin:0">Loading\u2026</p>';
    if (rpdlg.showModal) rpdlg.showModal(); else rpdlg.setAttribute("open", "");
    api("?replace=" + s.id).then(function (d) { if (rps === s) rpHist(d.history); }).catch(function () { $("#rphist").innerHTML = ""; });
  }
  $("#rpdx").addEventListener("click", closeRp); $("#rpno").addEventListener("click", closeRp);
  $("#rpgo").addEventListener("click", function () {
    if (!rps) return; var acc = $("#rpacc").firstChild, b = $("#rpgo"), s = rps, vsel = $("#rpvw").hidden ? "" : $("#rpvs").value; acc.querySelectorAll("input:disabled").forEach(function (e) { e.disabled = false; });
    var body = readAccess(acc), er = accessError(acc); if (vsel) body.vault_id = +vsel;
    if (!er && !(body.acct_email || body.acct_phone)) er = "Enter the new account's email or number.";
    if (er) { $("#rperr").textContent = er; $("#rperr").hidden = false; return; }
    body.reason = $("#rprs").value; body.note = $("#rpnt").value.trim(); $("#rperr").hidden = true; b.disabled = true; b.textContent = "Replacing\u2026"; b.classList.add("adm-busy"); $("#rpno").disabled = $("#rpx").disabled = true;
    api("?replace=" + s.id, { method: "POST", body: JSON.stringify(body) }).then(function (d) { var r = (d && d.row) || {}, m = $("#rpok"); m.textContent = "Replaced. " + (s.name || s.email) + " now has the new account" + (r.end_date ? ", and the plan still expires " + r.end_date : "") + "." + (d.mailed ? " The customer was emailed." : "") + (vsel ? " The login came from the vault and was removed from it." : "") + " Close this box when you are done."; m.style.display = "block"; $("#rpgo").hidden = true; $("#rpno").textContent = "Close"; $("#rpvw").hidden = true; $("#rpacc").firstChild.querySelectorAll("input,select").forEach(function (e) { e.disabled = true; }); toast("Account replaced"); list(); try { m.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e2) { /* old browser */ } })
      .catch(function (e) { $("#rperr").textContent = e.message; $("#rperr").hidden = false; }).then(function () { b.disabled = false; b.textContent = "Replace account"; b.classList.remove("adm-busy"); $("#rpno").disabled = $("#rpx").disabled = false; });
  });

  /* Replace whole account: find everyone on the old account, fill in each one's profile name and PIN on the new account, move them all at once. */
  var wrdlg = $("#wrdlg"), WRM = [], closeWr = function () { WRM = []; if (wrdlg.close) wrdlg.close(); else wrdlg.removeAttribute("open"); };
  function wrErr(t) { $("#wrerr").textContent = t || ""; $("#wrerr").hidden = !t; }
  $("#wrbtn").addEventListener("click", function () { $("#wrold").value = ""; $("#wrlist").innerHTML = ""; $("#wrsv").innerHTML = ""; WRALL = []; WRSV = []; $("#wrmsg").hidden = true; $("#wrrest").hidden = true; $("#wrgo").hidden = true; $("#wracc").innerHTML = ""; $("#wrnt").value = ""; wrErr(""); WRM = []; if (wrdlg.showModal) wrdlg.showModal(); else wrdlg.setAttribute("open", ""); setTimeout(function () { $("#wrold").focus(); }, 50); });
  $("#wrx").addEventListener("click", closeWr); $("#wrno").addEventListener("click", closeWr);
  var WRALL = [], WRSV = [];
  function wrPaint() {
    var m = $("#wrmsg"), ok = !!WRSV.length, nm = WRSV.join(" + ");
    WRM = WRALL.filter(function (x) { return WRSV.indexOf(x.service) > -1; });
    $("#wrlist").innerHTML = WRM.map(function (x, i) { return '<div class="adm-rhr" style="display:grid;gap:6px"><div><b>' + esc(x.name || x.email) + "</b>" + (x.first_slot ? ' <span class="adm-fs">1st slot</span>' : "") + " <small>" + esc(x.service) + " \u00b7 " + esc(x.plan) + " \u00b7 ends " + esc(x.end_date) + '</small></div><div class="adm-grid2"><input class="ac-in" data-wp="' + i + '" placeholder="Profile name" value="' + esc(x.profile) + '" autocomplete="off"><input class="ac-in" data-wn="' + i + '" placeholder="Profile PIN" value="' + esc(x.pin) + '" inputmode="numeric" autocomplete="off"></div></div>'; }).join("");
    if (ok) { m.textContent = WRM.length + " " + nm + " customer" + (WRM.length > 1 ? "s" : "") + " will move to one shared new login. Set each one's profile name and PIN on the new account (they start as the current ones)."; m.hidden = false; $("#wracc").innerHTML = accessHTML({}, WRSV[0]); var a = $("#wracc").firstChild; syncAccess(a);
      [].forEach.call(a.querySelectorAll('[data-a="acct_profile"],[data-a="acct_pin"]'), function (e) { e.parentNode.style.display = "none"; }); }
    $("#wrrest").hidden = !ok; $("#wrgo").hidden = !ok; $("#wrgo").textContent = ok ? "Move " + WRM.length + " customer" + (WRM.length > 1 ? "s" : "") : "Move customers";
  }
  $("#wrfind").addEventListener("click", function () {
    var v = $("#wrold").value.trim(), b = $("#wrfind"); if (!v) { wrErr("Enter the old account's email or number."); return; } wrErr(""); b.disabled = true;
    api("?replace_account=" + encodeURIComponent(v)).then(function (d) {
      WRALL = d.members || []; WRM = []; WRSV = []; var m = $("#wrmsg"), sv = {};
      WRALL.forEach(function (x) { sv[x.service] = (sv[x.service] || 0) + 1; }); var names = Object.keys(sv);
      $("#wrlist").innerHTML = ""; $("#wrrest").hidden = true; $("#wrgo").hidden = true;
      if (!names.length) { m.textContent = "No active customers are on that account."; m.hidden = false; $("#wrsv").innerHTML = ""; return; }
      m.textContent = names.length > 1 ? "This login is shared by " + WRALL.length + " customers across " + names.length + " services. Tick the services to replace; the others stay on this login." : WRALL.length + " customer" + (WRALL.length > 1 ? "s" : "") + " on " + (WRALL[0].acct || v) + ".";
      m.hidden = false;
      $("#wrsv").className = "adm-chips"; $("#wrsv").style.margin = "10px 0 0"; $("#wrsv").innerHTML = names.map(function (n) { return '<label class="adm-chip" style="border:0;padding:0"><input type="checkbox" name="wrsv" value="' + esc(n) + '"><span>' + esc(n) + " (" + sv[n] + ")</span></label>"; }).join("");
      var rs = [].slice.call($("#wrsv").querySelectorAll("input")); rs.forEach(function (r) { r.addEventListener("change", function () { WRSV = rs.filter(function (q) { return q.checked; }).map(function (q) { return q.value; }); wrPaint(); }); });
      if (names.length === 1) { rs[0].checked = true; WRSV = [names[0]]; wrPaint(); }
    }).catch(function (e) { wrErr(e.message); }).then(function () { b.disabled = false; });
  });
  $("#wrgo").addEventListener("click", function () {
    if (!WRM.length) return; var acc = $("#wracc").firstChild, b = $("#wrgo"), body = readAccess(acc), er = accessError(acc);
    if (!er && !(body.acct_email || body.acct_phone)) er = "Enter the new account's email or number.";
    if (er) { wrErr(er); return; } wrErr("");
    body.old = $("#wrold").value.trim(); body.service = WRSV; body.reason = $("#wrrs").value; body.note = $("#wrnt").value.trim();
    var ms = WRM.map(function (x, i) { return { id: x.id, fs: x.first_slot, profile: ($('[data-wp="' + i + '"]') || {}).value || "", pin: ($('[data-wn="' + i + '"]') || {}).value || "" }; });
    ms.sort(function (p, q) { return (q.fs ? 1 : 0) - (p.fs ? 1 : 0); });
    var done = 0, failed = [], k = 0; b.disabled = true;
    /* one customer per request: each move syncs the sheet and sends an email, so a big batch would hit the server time limit */
    (function next() {
      if (k >= ms.length) { b.disabled = false; closeWr(); toast("Moved " + done + " customer" + (done === 1 ? "" : "s") + (failed.length ? ", " + failed.length + " failed: " + failed[0] : ".")); list(); return; }
      b.textContent = "Moving " + (k + 1) + " of " + ms.length + "\u2026";
      var one = Object.assign({}, body, { members: [ms[k]] }); k++;
      api("?replace_account=1", { method: "POST", body: JSON.stringify(one) }).then(function (d) { done += d.done || 0; }).catch(function (e) { failed.push(e.message); }).then(next);
    })();
  });
  /* Offline purchases of any length: the plan label follows the months typed ("1 Month" -> "3 Months"). */
  function planLabel(plan, pm, mo) {
    if (!pm || mo === pm) return plan;
    var n = mo + " Month" + (mo > 1 ? "s" : "");
    return /\b\d+ Months?$/i.test(plan) ? plan.replace(/\d+ Months?$/i, n) : plan + " \u00b7 " + n;
  }
  /* Zoom Pro: 1 month = 28 days (14 days = 0.5, 1 year = 336 days). Part months of other services count 28 days a month too. */
  function addFor(service, iso, m) {
    m = Number(m); var per = service === "Zoom Pro" ? 28 : (m > 0 && m < 1 ? 28 : 0);
    if (per) return new Date(Date.parse(iso + "T00:00:00Z") + Math.round(m * per) * 86400000).toISOString().slice(0, 10);
    return addMo(iso, m);
  }
  function addMo(iso, m) {
    var a = iso.split("-").map(Number), t = new Date(Date.UTC(a[0], a[1] - 1 + m, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(a[2], last)); return t.toISOString().slice(0, 10);
  }
  /* Extend: adds 1-12 months after the current expiry (even if it already ended), optionally records the amount received. */
  var mpX = null;   /* set while Extend was opened from a payment */
  var xOpen = function (sub, pre) {
    xs = sub; mpX = null; $("#xhint").hidden = true; $("#xsub").textContent = (xs.name ? xs.name + " \u00b7 " : "") + xs.email + " \u00b7 " + xs.service + " " + (xs.plan || ""); $("#xmo").value = "1"; $("#xamt").value = ""; $("#xtx").value = ""; $("#xpm").value = ""; $("#xch").value = ""; $("#xlater").checked = false; $("#xdue").value = ""; var cmb = isCombo(xs.service) && /\s\u00b7\s(Netflix|Prime Video)$/.test(xs.plan || ""); $("#xsw").hidden = !cmb; $("#xsolo").checked = false; $("#xcvw").hidden = true; $("#xcv").checked = true; if (cmb) $("#xsolot").textContent = "Extend only " + /(Netflix|Prime Video)$/.exec(xs.plan)[1]; xLater(); $("#xerr").hidden = true; xPrev(); if (xdlg.showModal) xdlg.showModal(); else xdlg.setAttribute("open", "");
    if (pre) { if (pre.amt) $("#xamt").value = pre.amt; if (pre.pm) $("#xpm").value = pre.pm; if (pre.tx) $("#xtx").value = pre.tx; }
  };
  var xdlg = $("#xdlg"), xs = null, closeX = function () { xs = null; mpX = null; if (xdlg.close) xdlg.close(); else xdlg.removeAttribute("open"); };
  var xLater = function () {   // Pay later: no payment details, a pay-by date instead
    var on = $("#xlater").checked; $("#xdw").hidden = !on; $("#xpmw").hidden = on; $("#xtxw").hidden = on;
    if (on && !$("#xdue").value) $("#xdue").value = new Date(Date.now() + 6 * 3600000 + 7 * 86400000).toISOString().slice(0, 10);
    $("#xgo").textContent = on ? "Extend, pay later" : "Extend";
    var lb = document.querySelector('label[for="xamt"]'); if (lb) lb.textContent = on ? "Extension price (\u09f3)" : "Amount received (\u09f3)";
  };
  $("#xlater").addEventListener("change", xLater);
  var xBase = function () { return xs.end_date || today; };   // always counted from the current expiry date, even when it already ended
  var xPrev = function () { var n = +$("#xmo").value; $("#xprev").innerHTML = "Now expires <b>" + xs.end_date + "</b> \u2192 will expire <b>" + addFor(xs.service, xBase(), n) + "</b>" + (xs.end_date < today ? " (counted from the date it expired)" : "") + "."; };
  $("#xmo").innerHTML = Array.apply(null, Array(12)).map(function (_, i) { return '<option value="' + (i + 1) + '">' + (i + 1) + " month" + (i ? "s" : "") + "</option>"; }).join("");
  $("#xpm").innerHTML = opts(PAYM, ""); $("#xch").innerHTML = opts(CHAN, "");
  $("#xmo").addEventListener("change", function () { if (xs) xPrev(); });
  var SOLO_MAP = { "Pack 1": "Share Profile", "Pack 2": "Private Profile", "Pack 3": "Single Slot", "Pack 4": "Signature Edition" };   /* the Netflix plan each combo pack carries */
  $("#xsolo").addEventListener("change", function () { $("#xcvw").hidden = !$("#xsolo").checked; });
  $("#xx").addEventListener("click", closeX); $("#xno").addEventListener("click", closeX);
  $("#xgo").addEventListener("click", function () {
    if (!xs) return; var n = +$("#xmo").value, amt = $("#xamt").value.trim(), pm = $("#xpm").value, tx = $("#xtx").value.trim(), ch = $("#xch").value, b = $("#xgo");
    if (amt && !(Number(amt.replace(/[^0-9.]/g, "")) >= 0)) { $("#xerr").textContent = "Enter a valid amount, or leave it empty."; $("#xerr").hidden = false; return; }
    var add = amt ? Number(amt.replace(/[^0-9.]/g, "")) : 0, body = { end_date: addFor(xs.service, xBase(), n), months: Math.min(60, (parseFloat(xs.months) || 0) + n), ext_months: n, notes: ((xs.notes ? xs.notes + " | " : "") + "Extended +" + n + " month" + (n > 1 ? "s" : "") + " on " + today + (pm ? " \u00b7 " + pm : "") + (tx ? " \u00b7 " + tx : "") + (ch ? " \u00b7 " + ch : "")).slice(-200) };
    if (pm) body.pay_method = pm; if (tx) body.txn_id = tx; if (ch) body.channel = ch; if (!$("#xsw").hidden && $("#xsolo").checked) {
      body.solo = true;
      if ($("#xcv").checked) {   /* a lone line is no longer a combo: make it a normal Netflix / Prime Video subscription */
        var pm2 = /^(Pack \d)\s\u00b7\s(Netflix|Prime Video)$/.exec(xs.plan || "");
        if (pm2) { body.service = pm2[2] === "Netflix" ? "Netflix" : "Amazon Prime Video"; body.plan = pm2[2] === "Netflix" ? (SOLO_MAP[pm2[1]] || pm2[1]) + " \u00b7 " + durLabel(body.months) : durLabel(body.months); }
      }
    }
    var later = $("#xlater").checked, xdue = $("#xdue").value;
    if (later) {
      if (!(add > 0)) { $("#xerr").textContent = "Enter the extension price, so the customer knows how much is due."; $("#xerr").hidden = false; return; }
      if (!xdue) { $("#xerr").textContent = "Pick the pay-by date."; $("#xerr").hidden = false; return; }
      delete body.pay_method; delete body.txn_id;
      body.price = String(Math.round(((Number(xs.price) || 0) + add) * 100) / 100);
      body.unpaid = true; body.pay_due = xdue; body.due_amount = String(Math.round(((xs.unpaid ? dueOf(xs) : 0) + add) * 100) / 100);
    } else if (add > 0) { body.price = String(Math.round(((Number(xs.price) || 0) + add) * 100) / 100); body.ext_paid = String(add); }
    $("#xerr").hidden = true; b.disabled = true; b.textContent = "Extending\u2026"; b.classList.add("adm-busy"); $("#xno").disabled = true; $("#xx").disabled = true;
    var mpx = mpX, xsn = xs, xinfo = { recv: mpX ? mpX.amt : 0, n: n, end: body.end_date, later: later, paid: add, due: body.due_amount, dueBy: xdue };
    api("?id=" + xs.id, { method: "PATCH", body: JSON.stringify(body) }).then(function (j) { closeX(); showXMsg(xsn, xinfo); toast("Extended until " + body.end_date + (later ? ". Payment of \u09f3" + body.due_amount + " is due by " + xdue + " (see Reminders)" : "") + (j && j.both ? " (Netflix and Prime Video both updated)." : ".") + (j && j.cashback ? " 2% cashback (\u09f3" + j.cashback + ") added to the customer's balance." : "") + (j && j.mailed ? " Email sent to the customer." : "")); list();
      if (mpx) api("?manualpay=" + encodeURIComponent(mpx.id), { method: "PATCH", body: JSON.stringify({ action: "used", sub: mpx.sub, months: n }) }).catch(function () {}).then(function () { mpLoad(); });
      else if ($("#mplist") && typeof mpLoad === "function") mpLoad(); })
      .catch(function (er) { $("#xerr").textContent = er.message; $("#xerr").hidden = false; }).then(function () { b.disabled = false; b.classList.remove("adm-busy"); $("#xno").disabled = false; $("#xx").disabled = false; xLater(); });
  });

  /* Bulk extend: tick several plans (usually one customer's), extend them all by the same period in one go, one payment shared across them. */
  var BSEL = {}, BMSG = null, bdlg = $("#bdlg"), closeB = function () { if (bdlg.close) bdlg.close(); else bdlg.removeAttribute("open"); if (BMSG) bShowMsg(); };
  var bPick = function () {   // selected rows; a combo's Netflix + Prime Video rows move together on the server, so only one of the pair is used
    var seen = {}, out = [];
    SUBS.forEach(function (s) {
      if (!BSEL[s.id]) return;
      if (s.service === "Entertainment Combo") { var k = [String(s.email).toLowerCase(), s.order_ref || "", s.end_date, String(s.plan || "").replace(/\s\u00b7\s(Netflix|Prime Video)$/, "")].join("|"); if (seen[k]) return; seen[k] = 1; }
      out.push(s);
    });
    return out;
  };
  var bPaint = function () {
    var n = SUBS.filter(function (s) { return BSEL[s.id]; }).length; $("#bbar").hidden = !n; $("#bcnt").textContent = n + " selected";
  };
  $("#rows").addEventListener("change", function (e) { var c = e.target.closest("[data-bx]"); if (!c) return; if (c.checked) BSEL[c.dataset.bx] = 1; else delete BSEL[c.dataset.bx]; bPaint(); });
  $("#bclr").addEventListener("click", function () { BSEL = {}; document.querySelectorAll("[data-bx]").forEach(function (c) { c.checked = false; }); bPaint(); });
  $("#bmo").innerHTML = Array.apply(null, Array(12)).map(function (_, i) { return '<option value="' + (i + 1) + '">' + (i + 1) + " month" + (i ? "s" : "") + "</option>"; }).join("");
  $("#bpm").innerHTML = opts(PAYM, ""); $("#bch").innerHTML = opts(CHAN, "");
  var bPrev = function () {
    var n = +$("#bmo").value, rows = bPick();
    $("#bsub").textContent = rows.length + " plan" + (rows.length === 1 ? "" : "s") + (rows.length ? " \u00b7 " + (rows[0].name || rows[0].email) : "");
    $("#blist").innerHTML = rows.map(function (s) { return esc(s.name || s.email) + " \u00b7 " + esc(s.service) + " " + esc(s.plan || "") + ": <b>" + esc(s.end_date) + "</b> \u2192 <b>" + addFor(s.service, s.end_date || today, n) + "</b>"; }).join("<br>");
  };
  $("#bmo").addEventListener("change", bPrev);
  $("#bext").addEventListener("click", function () {
    var rows = bPick(); if (!rows.length) return;
    $("#bmo").value = "1"; $("#bamt").value = ""; $("#btx").value = ""; $("#bpm").value = ""; $("#bch").value = ""; $("#berr").hidden = true; bPrev();
    if (bdlg.showModal) bdlg.showModal(); else bdlg.setAttribute("open", "");
  });
  $("#bx").addEventListener("click", closeB); $("#bno").addEventListener("click", closeB);
  $("#bgo").addEventListener("click", function () {
    var rows = bPick(); if (!rows.length) return;
    var n = +$("#bmo").value, amt = $("#bamt").value.trim(), pm = $("#bpm").value, tx = $("#btx").value.trim(), ch = $("#bch").value, b = $("#bgo");
    var total = amt ? Number(amt.replace(/[^0-9.]/g, "")) : 0;
    if (amt && !(total >= 0)) { $("#berr").textContent = "Enter a valid amount, or leave it empty."; $("#berr").hidden = false; return; }
    var wsum = rows.reduce(function (t, s) { return t + (Number(s.price) > 0 ? Number(s.price) : 0); }, 0), left = total;
    var shares = rows.map(function (s, i) {   // proportional to the current price, equal when no prices; the last plan takes the rounding remainder
      if (!(total > 0)) return 0; if (i === rows.length - 1) return Math.round(left * 100) / 100;
      var w = wsum > 0 ? (Number(s.price) > 0 ? Number(s.price) : 0) / wsum : 1 / rows.length, v = Math.round(total * w * 100) / 100; left -= v; return v;
    });
    $("#berr").hidden = true; b.disabled = true; b.classList.add("adm-busy"); $("#bno").disabled = true; $("#bx").disabled = true;
    var done = 0, failed = [], failedIds = {}, okRows = [], chain = Promise.resolve();
    rows.forEach(function (s, i) {
      chain = chain.then(function () {
        b.textContent = "Extending " + (i + 1) + " of " + rows.length + "\u2026";
        var add = shares[i], end = addFor(s.service, s.end_date || today, n);
        var body = { end_date: end, months: Math.min(60, (parseFloat(s.months) || 0) + n), ext_months: n, notes: ((s.notes ? s.notes + " | " : "") + "Extended +" + n + " month" + (n > 1 ? "s" : "") + " on " + today + " \u00b7 bulk" + (pm ? " \u00b7 " + pm : "") + (tx ? " \u00b7 " + tx : "") + (ch ? " \u00b7 " + ch : "")).slice(-200) };
        if (pm) body.pay_method = pm; if (tx) body.txn_id = tx; if (ch) body.channel = ch;
        if (add > 0) { body.price = String(Math.round(((Number(s.price) || 0) + add) * 100) / 100); body.ext_paid = String(add); }
        return api("?id=" + s.id, { method: "PATCH", body: JSON.stringify(body) }).then(function () { done++; okRows.push({ s: s, end: end, add: add }); }).catch(function (er) { failedIds[s.id] = 1; failed.push((s.name || s.email) + " \u00b7 " + (s.service + " " + (s.plan || "")).trim() + ": " + er.message); });
      });
    });
    chain.then(function () {
      b.disabled = false; b.classList.remove("adm-busy"); $("#bno").disabled = false; $("#bx").disabled = false; b.textContent = "Extend all";
      if (failed.length) { $("#berr").textContent = done + " extended. Not extended: " + failed.join(" | "); $("#berr").hidden = false; }
      else closeB();
      if (okRows.length) { BMSG = { rows: okRows, n: n }; if (!failed.length) bShowMsg(); }
      Object.keys(BSEL).forEach(function (k) { if (!failedIds[k]) delete BSEL[k]; });   /* includes the second row of a combo pair */
      toast(done + " plan" + (done === 1 ? "" : "s") + " extended by " + n + " month" + (n > 1 ? "s" : "") + (total > 0 ? " (\u09f3" + total + " recorded)" : "") + "."); bPaint(); list();
    });
  });
  /* One message for everything that was just extended: copy it or send it on WhatsApp (same box as a single extension). */
  var bText = function (m) {
    var rows = m.rows, who = {}, ppl = [];
    rows.forEach(function (r) { var k = String(r.s.email || "").toLowerCase(); if (!who[k]) { who[k] = 1; ppl.push(r.s); } });
    var one = ppl.length === 1, first = one ? String(ppl[0].name || "").trim().split(/\s+/)[0] : "", L = ["Hi" + (first ? " " + first : "") + ",", "", (one ? "Your plans have" : "These plans have") + " been extended by " + m.n + " month" + (m.n > 1 ? "s" : "") + ":"], paid = 0;
    rows.forEach(function (r) {
      var s = r.s, pl = String(s.plan || "").indexOf(" \u00b7 ") > -1 ? String(s.plan).split(" \u00b7 ")[0] : "", nm = !one ? String(s.name || s.email) + ": " : "";
      L.push("\u2022 " + nm + s.service + (pl ? " (" + pl + ")" : "") + " \u2192 new expiry " + fmtD(r.end)); paid += r.add || 0;
    });
    paid = Math.round(paid * 100) / 100; if (paid > 0) L.push("", "We received \u09f3" + paid + ". Thank you!");
    L.push("", "You can see your plans anytime at https://streamx.bd/account/", "Thank you for choosing StreamX!");
    return L.join("\n");
  };
  var bShowMsg = function () {
    var m = BMSG; BMSG = null; if (!m) return;
    var s = m.rows[0].s; mdlg._ph = s.phone || ""; $("#msub").textContent = m.rows.length + " plans \u00b7 " + (s.name ? s.name + " \u00b7 " : "") + s.email;
    $("#mtxt").value = bText(m); $("#mcp").textContent = "Copy message"; mWa();
    if (!mdlg.open) { if (mdlg.show) mdlg.show(); else mdlg.setAttribute("open", ""); }
  };
  /* After a manual extension: a ready message to copy or send on WhatsApp. */
  var mdlg = $("#mdlg"), closeM = function () { if (mdlg.close) mdlg.close(); else mdlg.removeAttribute("open"); };
  var fmtD = function (iso) { var d = new Date(String(iso).slice(0, 10) + "T00:00:00Z"); return isNaN(d) ? String(iso) : d.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()] + " " + d.getUTCFullYear(); };
  var extText = function (s, o) {
    var first = String(s.name || "").trim().split(/\s+/)[0], pl = String(s.plan || "").indexOf(" \u00b7 ") > -1 ? String(s.plan).split(" \u00b7 ")[0] : "";
    var L = ["Hi" + (first ? " " + first : "") + ",", "", "Your " + s.service + (pl ? " (" + pl + ")" : "") + " has been extended by " + o.n + " month" + (o.n > 1 ? "s" : "") + ".", "New expiry date: " + fmtD(o.end) + "."];
    if (o.later) L.push("Payment of \u09f3" + o.due + " is due by " + fmtD(o.dueBy) + ".");
    else if (o.paid > 0 || o.recv > 0) L.push("We received \u09f3" + (o.paid > 0 ? o.paid : o.recv) + ". Thank you!");
    L.push("", "You can see your plan anytime at https://streamx.bd/account/", "Thank you for choosing StreamX!");
    return L.join("\n");
  };
  var mWa = function () { var d = String(mdlg._ph || "").replace(/\D/g, ""); if (/^0\d{10}$/.test(d)) d = "88" + d; $("#mwa").href = "https://wa.me/" + (d.length >= 8 ? d : "") + "?text=" + encodeURIComponent($("#mtxt").value); $("#mhint").hidden = d.length >= 8; };
  var showXMsg = function (s, o) {
    mdlg._ph = s.phone || ""; $("#msub").textContent = (s.name ? s.name + " \u00b7 " : "") + s.email; $("#mtxt").value = extText(s, o); $("#mcp").textContent = "Copy message"; mWa();
    if (!mdlg.open) { if (mdlg.show) mdlg.show(); else mdlg.setAttribute("open", ""); }   /* non-modal: stays beside the page until closed */
  };
  $("#mtxt").addEventListener("input", mWa); $("#mdx").addEventListener("click", closeM);
  $("#mcp").addEventListener("click", function () {
    var t = $("#mtxt").value, b = $("#mcp"), ok = function () { b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy message"; }, 1600); }, fb = function () { $("#mtxt").focus(); $("#mtxt").select(); try { document.execCommand("copy") ? ok() : toast("Press Ctrl+C to copy", true); } catch (x) { toast("Press Ctrl+C to copy", true); } };
    try { navigator.clipboard.writeText(t).then(ok, fb); } catch (x) { fb(); }
  });
  /* Change plan (upgrade / downgrade): picks one of the service's real plans, keeps the expiry date, adds any amount received, and the server re-sends the row to the Google Sheets. */
  var cdlg = $("#cdlg"), cs = null, CP = [], closeC = function () { cs = null; if (cdlg.close) cdlg.close(); else cdlg.removeAttribute("open"); };
  var cPlans = function (s, svc) {
    svc = svc || s.service;
    var p = P.filter(function (x) { return x.name === svc; })[0], o = [], mo = parseFloat(s.months) || 0;
    if (svc !== s.service) {   /* switching to another service: every plan of that service; a combo line keeps the side it replaces (Prime Video or Netflix) */
      var sfx2 = isCombo(svc) ? (/netflix/i.test(s.service) ? " \u00b7 Netflix" : " \u00b7 Prime Video") : "";
      if (p) p.variants.forEach(function (v) { v.plans.forEach(function (pl) { o.push({ t: (isCombo(svc) ? "" : (p.variants.length > 1 ? v.n + " \u00b7 " : "")) + pl.v + sfx2, m: pl.m, p: Number(pl.p) || 0 }); }); });
      return o;
    }
    if (p && isCombo(s.service)) {   /* a combo row is one line of a pack ("Pack 2 \u00b7 Netflix"): the choices are the other packs, the line stays */
      var cm = /\s\u00b7\s(Netflix|Prime Video)$/.exec(s.plan || ""), sfx = cm ? " \u00b7 " + cm[1] : "";
      p.variants[0].plans.forEach(function (pl) { o.push({ t: pl.v + sfx, m: pl.m, p: Number(pl.p) || 0 }); });
      if (!o.some(function (x) { return x.t === s.plan; })) o.unshift({ t: s.plan, m: mo, p: 0, cur: true });
      return o;
    }
    if (p) p.variants.forEach(function (v) { v.plans.forEach(function (pl) { o.push({ t: (p.variants.length > 1 ? v.n + " \u00b7 " : "") + pl.v, m: pl.m, p: Number(pl.p) || 0 }); }); });
    var same = o.filter(function (x) { return x.m === mo; }); if (same.length) o = same;
    if (!o.some(function (x) { return x.t === s.plan; })) o.unshift({ t: s.plan, m: mo, p: 0, cur: true });
    return o;
  };
  var cInfo = function () {
    var n = CP[+$("#cpl").value], c = CP.filter(function (x) { return x.t === cs.plan; })[0];
    if (!n) return;
    if ($("#cdsv").value !== cs.service) {
      var sw = Math.round(((Number(n.p) || 0) - (Number(cs.price) || 0)) * 100) / 100;
      $("#cinfo").innerHTML = "Switching <b>" + esc(cs.service) + "</b> \u2192 <b>" + esc($("#cdsv").value) + "</b>. Expiry stays <b>" + cs.end_date + "</b>." + (isCombo($("#cdsv").value) ? " A combo is two lines (Netflix + Prime Video): this row becomes one line, add the other one with Add user." : "") + " Paste the new login below, or leave it empty to keep the current one.";
      $("#camt").value = sw > 0 ? String(sw) : ""; return;
    }
    if (n.t === cs.plan) { $("#cinfo").textContent = "This is the current plan. Choose a different one."; return; }
    var diff = c && c.p && n.p ? n.p - c.p : null;
    $("#cinfo").innerHTML = (c && c.p ? "Plan price <b>\u09f3" + c.p + "</b> \u2192 <b>\u09f3" + n.p + "</b>. " : "") + "Expiry stays <b>" + cs.end_date + "</b>." + (diff != null ? (diff >= 0 ? " Suggested amount to collect: <b>\u09f3" + diff + "</b>." : " The new plan costs \u09f3" + (-diff) + " less.") : "");
    $("#camt").value = diff != null && diff > 0 ? String(diff) : "";
  };
  $("#cpm").innerHTML = opts(PAYM, ""); $("#cch").innerHTML = opts(CHAN, "");
  var CNV = [];
  var cNl = function () {   /* the "add the other combo line" block: only when a row is switched to Entertainment Combo */
    var miss = cs && isCombo(cs.service) && $("#cdsv").value === cs.service && /\s\u00b7\s(Netflix|Prime Video)$/.test(cs.plan || "") && !SUBS.some(function (x) { return x.id !== cs.id && x.service === cs.service && x.email === cs.email && ((cs.order_ref && x.order_ref === cs.order_ref) || (!cs.order_ref && x.start_date === cs.start_date)); });
    var on = cs && (miss || ($("#cdsv").value !== cs.service && isCombo($("#cdsv").value))), n = CP[+$("#cpl").value];
    $("#cnl").hidden = !on; if (!on) return;
    var side = (miss ? /Netflix$/.test(cs.plan) : /netflix/i.test(cs.service)) ? "Prime Video" : "Netflix", pk3 = n && /^pack\s*3\b/i.test(n.t);
    $("#cnlt").textContent = "Also add the " + side + " line"; $("#cnvw").hidden = !(side === "Netflix" && pk3);
    $("#cnlb").hidden = !$("#cnlon").checked;
    if (side === "Netflix" && pk3 && !CNV.length) api("?view=vault").then(function (j) {
      CNV = (j.rows || []).filter(function (v) { return v.status === "ready" && /^netflix$/i.test(v.service) && /single/i.test(v.plan); });
      $("#cnv").innerHTML = '<option value="">Type a login below instead</option>' + CNV.map(function (v) { return '<option value="' + v.id + '">' + esc(v.email) + (v.profile ? " \u00b7 " + esc(v.profile) : "") + "</option>"; }).join("");
    }).catch(function () { $("#cnv").innerHTML = '<option value="">Type a login below instead</option>'; });
  };
  $("#cnlon").addEventListener("change", function () { $("#cnlb").hidden = !$("#cnlon").checked; });
  $("#cnv").addEventListener("change", function () { var v = CNV.filter(function (x) { return String(x.id) === $("#cnv").value; })[0]; $("#cne").value = v ? v.email : ""; $("#cnp").value = v ? v.password : ""; $("#cnf").value = v ? v.profile : ""; $("#cni").value = v ? v.pin : ""; ["#cne", "#cnp", "#cnf", "#cni"].forEach(function (k) { $(k).disabled = !!v; }); });
  var cFill = function () {
    $("#cpl").innerHTML = CP.map(function (x, i) { return '<option value="' + i + '"' + (x.t === cs.plan && $("#cdsv").value === cs.service ? " selected" : "") + ">" + esc(x.t) + (x.t === cs.plan && $("#cdsv").value === cs.service ? " (current)" : "") + (x.p ? " \u00b7 \u09f3" + x.p : "") + "</option>"; }).join("");
    if (!CP.length) $("#cpl").innerHTML = "<option value=\"-1\">No plans listed for this service</option>";
    cInfo(); cNl();
  };
  function cMode() { var m = $("#cam").value; cdlg.querySelectorAll("[data-cm]").forEach(function (d) { d.hidden = d.dataset.cm.split(" ").indexOf(m) < 0; }); }
  $("#cam").addEventListener("change", cMode);
  $("#cdsv").addEventListener("change", function () { if (!cs) return; CP = cPlans(cs, $("#cdsv").value); cFill(); });
  $("#cpl").addEventListener("change", function () { if (cs) { cInfo(); cNl(); } });
  $("#cx").addEventListener("click", closeC); $("#cno").addEventListener("click", closeC);
  $("#cgo").addEventListener("click", function () {
    if (!cs) return; var n = CP[+$("#cpl").value], er = $("#cerr"), b = $("#cgo");
    var newSvc = $("#cdsv").value, swS = newSvc !== cs.service, addOnly = !swS && n && n.t === cs.plan && !$("#cnl").hidden && $("#cnlon").checked;
    if (!n || (!swS && n.t === cs.plan && !addOnly)) { er.textContent = "Choose a different plan."; er.hidden = false; return; }
    var raw = $("#camt").value.trim(), neg = /^\s*-/.test(raw), amt = raw ? Number(raw.replace(/[^0-9.]/g, "")) : 0;
    if (raw && !(amt >= 0)) { er.textContent = "Enter a valid amount, or leave it empty."; er.hidden = false; return; }
    amt = neg ? -amt : amt;
    var pm = $("#cpm").value, tx = $("#ctx").value.trim(), ch = $("#cch").value;
    var body = addOnly ? {} : { plan: n.t, notes: ((cs.notes ? cs.notes + " | " : "") + "Plan " + cs.plan + " \u2192 " + n.t + " on " + today + (amt ? " \u00b7 " + (amt > 0 ? "+" : "-") + "\u09f3" + Math.abs(amt) : "") + (pm ? " \u00b7 " + pm : "") + (tx ? " \u00b7 " + tx : "") + (ch ? " \u00b7 " + ch : "")).slice(-200) };
    if (swS) { body.service = newSvc; if (n.m) body.months = n.m; body.notes = ((cs.notes ? cs.notes + " | " : "") + "Service " + cs.service + " " + cs.plan + " \u2192 " + newSvc + " " + n.t + " on " + today + (amt ? " \u00b7 " + (amt > 0 ? "+" : "-") + "\u09f3" + Math.abs(amt) : "") + (pm ? " \u00b7 " + pm : "") + (tx ? " \u00b7 " + tx : "")).slice(-200); }
    var cm = $("#cam").value, own = cm === "own", lgE = $("#cae").value.trim(), lgP = $("#cap").value.trim(), lgF = $("#caf").value.trim(), lgN = $("#cai").value.trim(),
        lgL = $("#caph").value.replace(/\D/g, "").replace(/^0/, ""), lgOv = $("#caov").value.trim(), lgFam = $("#caof").value.trim();
    if (cm || lgE || lgP || lgF || lgN || lgL || lgOv || lgFam) {   /* the new login (any of the four sign-in ways), saved together with the plan */
      if (lgE && cm !== "own" && !/^\S+@\S+\.\S+$/.test(lgE)) { er.textContent = "Enter a valid login email, or leave the login empty."; er.hidden = false; return; }
      if (cm === "phone_otp" && !lgL) { er.textContent = "Enter the account number the code is sent to."; er.hidden = false; return; }
      if (cm === "phone_otp" && lgL && lgL.length !== 10) { er.textContent = "Enter the 10-digit mobile number without the country code."; er.hidden = false; return; }
      if (cm) body.acct_mode = cm;
      if (cm === "email_pass" || cm === "email_otp" || !cm) { if (lgE) body.acct_email = lgE; }
      if (cm === "email_pass" || !cm) { if (lgP) body.acct_pass = lgP; }
      if (cm === "phone_otp") { if (lgL) body.acct_phone = ($("#cacc").value === "IN" ? "+91" : "+880") + lgL; }
      if (own) { body.acct_email = lgOv.indexOf("@") > -1 ? lgOv : ""; body.acct_phone = lgOv && lgOv.indexOf("@") < 0 ? lgOv : ""; body.acct_pass = ""; body.acct_pin = ""; body.acct_profile = ""; body.acct_family = lgFam; }
      else { if (lgF) body.acct_profile = lgF; if (lgN) body.acct_pin = lgN; }
      if (cm === "email_otp" || cm === "phone_otp") { body.acct_pass = ""; }
      if (cm === "email_otp" && lgE) body.acct_phone = "";
      if (cm === "phone_otp" && lgL) body.acct_email = "";
    }
    if ((swS || addOnly) && isCombo(newSvc) && $("#cnlon").checked) {   /* the other combo line, added together with the switch */
      var vsel = $("#cnv").value, nE = $("#cne").value.trim(), nP = $("#cnp").value.trim();
      if (!vsel && nE && !/^\S+@\S+\.\S+$/.test(nE)) { er.textContent = "Enter a valid login email for the other line, or leave it empty."; er.hidden = false; return; }
      body.add_line = { vault_id: vsel || undefined, acct_email: nE, acct_pass: nP, acct_profile: $("#cnf").value.trim(), acct_pin: $("#cni").value.trim() };
    }
    if (amt > 0 && !addOnly) body.plan_paid = amt;
    if (amt && !addOnly) body.price = String(Math.max(0, Math.round(((Number(cs.price) || 0) + amt) * 100) / 100));
    if (pm) body.pay_method = pm; if (tx) body.txn_id = tx; if (ch) body.channel = ch;
    b.disabled = true; er.hidden = true; b.textContent = "Changing\u2026"; b.classList.add("adm-busy"); $("#cno").disabled = true; $("#cx").disabled = true;
    var baseC = String(cs.plan || "").replace(/\s\u00b7\s(Netflix|Prime Video)$/, ""), sibC = isCombo(cs.service) && !swS ? SUBS.filter(function (x) { return x.id !== cs.id && x.service === cs.service && x.email === cs.email && ((cs.order_ref && x.order_ref === cs.order_ref) || (!cs.order_ref && x.start_date === cs.start_date && String(x.plan || "").replace(/\s\u00b7\s(Netflix|Prime Video)$/, "") === baseC)); })[0] : null, slC = sibC && /\s\u00b7\s(Netflix|Prime Video)$/.exec(sibC.plan || "");
    api("?id=" + cs.id, { method: "PATCH", body: JSON.stringify(body) })
      .then(function (r0) {   /* the other line of the same combo order moves to the same pack */
        if (!slC) return r0;
        return api("?id=" + sibC.id, { method: "PATCH", body: JSON.stringify({ plan: n.t.replace(/\s\u00b7\s(Netflix|Prime Video)$/, " \u00b7 " + slC[1]) }) }).then(function () { return r0; });
      })
      .then(function (r1) { closeC(); if (r1 && r1.warn) toast(r1.warn); else toast((swS ? "Service changed to " + newSvc + ", plan " : "Plan changed to ") + n.t + (slC ? " (both lines of the combo)" : "") + (r1 && r1.added_line ? " and the other combo line added" : "") + ". Google Sheet updated."); list(); })
      .catch(function (e2) { er.textContent = e2.message; er.hidden = false; }).then(function () { b.disabled = false; b.textContent = "Change plan"; b.classList.remove("adm-busy"); $("#cno").disabled = false; $("#cx").disabled = false; });
  });
  /* Delete confirmation: warning + admin password, checked again by the server */
  var deldlg = $("#deldlg"), delId = null, closeDel = function () { delId = null; if (deldlg.close) deldlg.close(); else deldlg.removeAttribute("open"); };
  $("#delx").addEventListener("click", closeDel); $("#delno").addEventListener("click", closeDel);
  var delHdr = function (h) { if (!$("#delmail").checked) h["x-notify"] = "0"; return h; };
  var doDelete = function () {
    var pw = $("#delpw").value, b = $("#delgo"); if (!pw) { $("#delerr").textContent = "Enter your admin password."; $("#delerr").hidden = false; return; }
    b.disabled = true;
    api("?id=" + delId, { method: "DELETE", headers: delHdr({ "x-admin-confirm": pw }) }).then(function (j) { closeDel(); toast((j && j.mailed ? "Email sent: access ended. " : "") + (j && j.vault === "archived" ? "User deleted. The account is in the Vault, set a new password there." : j && j.vault === "kept" ? "User deleted. This login is still in use by another active plan, so it was not added to the Vault." : "User deleted. Not added to the Vault: it needs a Single Slot plan with a saved login email.")); list(); vaultList(); })
      .catch(function (er) { $("#delerr").textContent = er.message; $("#delerr").hidden = false; $("#delpw").select(); })
      .then(function () { b.disabled = false; });
  };
  $("#delgo").addEventListener("click", doDelete);
  /* Confirm the delete with a fingerprint instead of typing the password */
  $("#delfp").addEventListener("click", function () {
    var b = $("#delfp"), er = $("#delerr"); er.hidden = true; b.disabled = true;
    api("?pk=options", { method: "POST", body: "{}" }).then(function (o) {
      if (!o.ids || !o.ids.length) throw new Error("No fingerprint is set up on this device yet (Security tab).");
      return navigator.credentials.get({ publicKey: { challenge: enc(o.challenge), rpId: o.rpId, allowCredentials: o.ids.map(function (id) { return { type: "public-key", id: fromB64u(id) }; }), userVerification: "required", timeout: 60000 } }).then(function (c) {
        var r = c.response;
        return api("?pk=login", { method: "POST", body: JSON.stringify({ id: c.id, challenge: o.challenge, clientDataJSON: toB64u(r.clientDataJSON), authenticatorData: toB64u(r.authenticatorData), signature: toB64u(r.signature) }) });
      });
    }).then(function (j) { return api("?id=" + delId, { method: "DELETE", headers: delHdr({ "x-admin-confirm-token": j.confirm }) }); })
      .then(function (j) { closeDel(); toast((j && j.mailed ? "Email sent: access ended. " : "") + (j && j.vault === "archived" ? "User deleted. The account is in the Vault, set a new password there." : j && j.vault === "kept" ? "User deleted. This login is still in use by another active plan, so it was not added to the Vault." : "User deleted. Not added to the Vault: it needs a Single Slot plan with a saved login email.")); list(); vaultList(); })
      .catch(function (e) { er.textContent = e && e.name === "NotAllowedError" ? "Fingerprint was cancelled or timed out." : (e.message || "Fingerprint failed."); er.hidden = false; })
      .then(function () { b.disabled = false; });
  });
  $("#delpw").addEventListener("keydown", function (e) { if (e.key === "Enter") doDelete(); });
  var closeDlg = function () { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); };
  $("#dx").addEventListener("click", closeDlg);
  $("#dsave").addEventListener("click", function () {
    if (!cur) return; var acc = $("#ddet").nextSibling, det = readDetails(); if ((det.refund_amount || "") === (Number(cur.refund_amount) > 0 ? String(cur.refund_amount) : "") && (det.refund_method || "") === (cur.refund_method || "") && (det.refund_note || "") === (cur.refund_note || "")) { delete det.refund_amount; delete det.refund_method; delete det.refund_note; } var er = detailsError(det) || accessError(acc); if (er) { toast(er, 1); return; } var b = this, lbl = b.textContent; b.disabled = true; b.textContent = "Saving…"; b.classList.add("adm-busy");
    var sib = isCombo(cur.service) && cur.order_ref && det.plan !== cur.plan ? SUBS.filter(function (x) { return x.order_ref === cur.order_ref && x.id !== cur.id; })[0] : null, sl = sib && /\s\u00b7\s(Netflix|Prime Video)$/.exec(sib.plan || "");
    api("?id=" + cur.id, { method: "PATCH", body: JSON.stringify(Object.assign(det, readAccess(acc))) })
      .then(function (r) {   /* the other line of the same combo order follows the new pack and dates */
        if (!sl) return r;
        return api("?id=" + sib.id, { method: "PATCH", body: JSON.stringify({ plan: det.plan.replace(/\s\u00b7\s(Netflix|Prime Video)$/, " \u00b7 " + sl[1]), months: det.months, end_date: det.end_date }) }).then(function () { return r; });
      })
      .then(function (r) { toast(r && r.warn ? r.warn : sl ? "Saved. The other line of this combo was updated too." : "Saved.", r && r.warn ? 1 : 0); closeDlg(); list(); }).catch(function (er) { toast(er.message, 1); }).then(function () { b.disabled = false; b.textContent = lbl; b.classList.remove("adm-busy"); });
  });
  $("#rows").addEventListener("change", function (e) { var i = e.target.closest("[data-end]"); if (i && i.value) api("?id=" + i.dataset.end, { method: "PATCH", body: JSON.stringify({ end_date: i.value }) }).then(function () { toast("Date saved."); list(); }).catch(function (er) { toast(er.message, 1); }); });

  /* ---------- Customers: edit name / mobile (never the email) ---------- */
  /* One-click chat buttons for a customer; the channel they chose in My account is marked */
  /* staff-only flag and note: a small badge (hover or tap for the note) and the note text under the name */
  function flagBadge(fl, note, full) {
    if (!fl && !note) return "";
    var lab = fl === "problem" ? "Red flag" : fl === "watch" ? "Yellow flag" : "Note", cls = fl === "problem" ? "bad" : fl === "watch" ? "warn" : "";
    return '<br><span class="adm-pill adm-flag ' + cls + '" title="' + esc(note || "") + '">\u2691 ' + lab + "</span>" + (note ? ' <small class="adm-who adm-fnote">' + esc(full ? note : (note.length > 90 ? note.slice(0, 90) + "\u2026" : note)) + "</small>" : "");
  }
  function chatBtns(c, noWa) {
    var d = String(c.phone || "").replace(/\D/g, ""); if (/^0\d{10}$/.test(d)) d = "88" + d;
    var hd = function (v) { return /^[A-Za-z0-9._-]{2,60}$/.test(v || ""); };
    var L = [["whatsapp", "WhatsApp", d.length >= 8 ? "https://wa.me/" + d : ""], ["messenger", "Messenger", c.fb ? (hd(c.fb) ? "https://m.me/" + encodeURIComponent(c.fb) : "https://www.facebook.com/search/people/?q=" + encodeURIComponent(c.fb)) : ""], ["instagram", "Instagram", c.ig ? (hd(c.ig) ? "https://ig.me/m/" + encodeURIComponent(c.ig) : "") : ""]];
    var IC = {"whatsapp": "<svg class=\"ci\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z\"/></svg>", "messenger": "<svg class=\"ci\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M12 0C5.373 0 0 4.974 0 11.111c0 3.498 1.744 6.614 4.469 8.654V24l4.088-2.242c1.092.3 2.246.464 3.443.464 6.627 0 12-4.974 12-11.111S18.627 0 12 0zm1.191 14.963l-3.055-3.26-5.963 3.26L10.732 8l3.131 3.259L19.752 8l-6.561 6.963z\"/></svg>", "instagram": "<svg class=\"ci\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12s.015 3.667.072 4.947c.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.687.072-4.947s-.015-3.667-.072-4.947c-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06l.045.03zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm7.846-10.405c0 .795-.646 1.44-1.44 1.44-.795 0-1.44-.646-1.44-1.44 0-.794.646-1.439 1.44-1.439.793-.001 1.44.645 1.44 1.439z\"/></svg>"}, PN = { whatsapp: "WhatsApp", messenger: "Messenger", instagram: "Instagram" }, pf = "";
    var h = L.filter(function (x) { return x[2] && !(noWa && x[0] === "whatsapp"); }).map(function (x) { var on = c.pref === x[0]; return '<a class="adm-chb ' + x[0] + (on ? " on" : "") + '" href="' + esc(x[2]) + '" target="_blank" rel="noopener"' + (on ? ' title="Preferred by the customer"' : "") + ">" + IC[x[0]] + x[1] + (on ? ' <b class="adm-ck">\u2713</b>' : "") + "</a>"; }).join("");
    if (c.pref && PN[c.pref] && !L.some(function (x) { return x[0] === c.pref && x[2] && !(noWa && x[0] === "whatsapp"); })) pf = '<small class="adm-who adm-pf">Prefers ' + PN[c.pref] + "</small>";
    var nms = (c.fb ? "Facebook: " + esc(c.fb) : "") + (c.fb && c.ig ? " \u00b7 " : "") + (c.ig ? "Instagram: " + esc(c.ig) : "");
    return (nms ? '<br><small class="adm-who">' + nms + "</small>" : "") + (h || pf ? '<div class="adm-chs">' + h + pf + "</div>" : "");
  }
  var CSHOWN = 0, CUS = [], cedlg = $("#cedlg"), ccur = null;
  function custs() {
    api("?view=customers&q=" + encodeURIComponent($("#cq").value.trim())).then(function (d) {
      CUS = d.rows; $("#tc4").textContent = CUS.length;
      var pf = $("#cpf").value, shown = CUS.map(function (c, i) { return [c, i]; }).filter(function (x) { return !pf || (pf === "none" ? !x[0].pref : x[0].pref === pf); });
      $("#crows").innerHTML = shown.map(function (x) {
        var c = x[0], i = x[1];
        return '<tr><td data-l="Customer"><div><b>' + esc(c.name || c.email) + "</b>" + (c.reseller ? ' <span class="adm-pill">Reseller</span>' : "") + (c.name ? '<br><span class="adm-em">' + emailCp(c.email) + "</span>" : "") + flagBadge(c.flag, c.note, true) + "<br>" + (c.phone ? phoneCp(c.phone) : '<span class="adm-who">No mobile yet</span>') + (c.wa_name ? '<br><small class="adm-who">WhatsApp: ' + esc(c.wa_name) + "</small>" : "") + chatBtns(c) + '</div></td><td data-l="Subscriptions"><div><span class="adm-pill' + (c.active ? " on" : "") + '">' + c.active + " active</span> <small>" + c.subs + ' total</small></div></td><td><button class="ac-btn ac-ghost ac-sm" type="button" data-cedit="' + i + '">Edit</button></td></tr>';
      }).join("");
      CSHOWN = shown.length;
      $("#ccnt").textContent = CUS.length ? (CSHOWN === CUS.length ? CUS.length : CSHOWN + " of " + CUS.length) + " shown. Pick Edit to change a name, mobile number or chat channel." : "No customers found.";
    }).catch(function (e) { $("#ccnt").textContent = e.message; });
  }
  $("#cpf").addEventListener("change", custs);
  var ct; $("#cq").addEventListener("input", function () { clearTimeout(ct); ct = setTimeout(custs, 300); });
  /* What the customer will be told, built from the fields as they are now */
  function cDiff() {
    var nm = $("#cnm").value.trim().replace(/\s+/g, " "), ph = $("#cph").value.trim(), out = [];
    if (nm !== (ccur.name || "")) out.push(["Name", (ccur.name ? esc(ccur.name) : "not set") + " → <i>" + (nm ? esc(nm) : "removed") + "</i>"]);
    if (ph !== (ccur.phone || "")) out.push(["Mobile number", (ccur.phone ? esc(ccur.phone) : "not set") + " → <i>" + (ph ? esc(ph) : "removed") + "</i>"]);
    if ($("#crp").checked) out.push(["Profile photo", "<i>removed</i>"]);
    return out;
  }
  function chCh() { return !!ccur && ($("#cfb").value.trim().replace(/\s+/g, " ") !== (ccur.fb || "") || $("#cig").value.trim().replace(/\s+/g, " ") !== (ccur.ig || "") || $("#cpr").value !== (ccur.pref || "")); }
  function stCh() { return !!ccur && ($("#cfl").value !== (ccur.flag || "") || $("#cnote").value.trim() !== (ccur.note || "")); }
  function waCh() { return !!ccur && $("#cwa").value.trim().replace(/\s+/g, " ") !== (ccur.wa_name || ""); }
  function cPaint() {
    if (!ccur) return; var d = cDiff(), on = $("#cnn").checked;
    var emCh = $("#cem").value.trim().toLowerCase() !== String(ccur.email).toLowerCase(); $("#csave").disabled = !d.length && !waCh() && !chCh() && !stCh() && !emCh;
    $("#cprev").className = "adm-prev" + (on ? "" : " off");
    $("#cprev").innerHTML = d.length ? "<b>" + (on ? "The customer will see" : "Silent change, no message sent") + "</b><ul>" + d.map(function (x) { return "<li>" + x[0] + ": " + x[1] + "</li>"; }).join("") + "</ul>" : waCh() || chCh() || stCh() ? "<b>Saved for you only</b>The WhatsApp, Facebook and Instagram names, the preferred channel and your flag and note are not announced to the customer, so no message is sent." : "<b>Preview</b>Change a field to see what the customer will be told.";
  }
  $("#crows").addEventListener("click", function (e) {
    var b = e.target.closest("[data-cedit]"); if (!b) return; ccur = CUS[+b.dataset.cedit];
    $("#cds").textContent = ccur.email; $("#cem").value = ccur.email; $("#cnm").value = ccur.name || ""; $("#cph").value = ccur.phone || ""; $("#cwa").value = ccur.wa_name || ""; $("#cfb").value = ccur.fb || ""; $("#cig").value = ccur.ig || ""; $("#cpr").value = ccur.pref || ""; $("#cfl").value = ccur.flag || ""; $("#cnote").value = ccur.note || ""; $("#crp").checked = false; $("#cnn").checked = true; $("#cpkm").textContent = ""; cPaint();
    cFam();
    if (cedlg.showModal) cedlg.showModal(); else cedlg.setAttribute("open", "");
  });
  /* Family links of the customer being edited (who pays for them, who they pay for), with a remove button for support */
  function cFam() {
    var box = $("#cfam"); if (!box || !ccur) return; box.innerHTML = ""; var em = ccur.email;
    api("?family=" + encodeURIComponent(em)).then(function (d) {
      var rows = (d && d.rows) || []; if (d && d.setup) return;
      var h = '<div class="adm-who" style="margin:0 0 6px"><b>Family</b></div>';
      if (!rows.length) { box.innerHTML = h + '<p class="adm-who" style="margin:0">No family links.</p>'; return; }
      box.innerHTML = h + rows.map(function (r) {
        var iPay = r.payer_email === em, other = iPay ? r.member_email : r.payer_email;
        return '<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="flex:1;min-width:0;overflow-wrap:anywhere;font-size:13px">' + (iPay ? "Pays for " : "Paid for by ") + "<b>" + esc(other) + "</b> <small>" + (r.status === "active" ? "active" : "waiting to accept") + '</small></span><button class="ac-btn ac-ghost ac-sm" type="button" data-famdel="' + r.id + '">Remove</button></div>';
      }).join("");
    }).catch(function () {});
  }
  $("#cfam").addEventListener("click", function (e) {
    var b = e.target.closest("[data-famdel]"); if (!b) return; b.disabled = true;
    api("?family_del=" + encodeURIComponent(b.dataset.famdel), { method: "DELETE" }).then(function () { toast("Family link removed"); cFam(); }).catch(function (x) { b.disabled = false; toast((x && x.message) || "Could not remove it"); });
  });
  $("#cpkr").addEventListener("click", function () { if (!ccur) return; var b = this, m = $("#cpkm"); b.disabled = true; m.textContent = ""; api("?cpk=reset", { method: "POST", body: JSON.stringify({ email: ccur.email }) }).then(function (d) { m.textContent = d.removed ? d.removed + " device(s) removed. They can turn it on again after signing in with an email code." : "This customer had no devices saved."; }).catch(function (e) { m.textContent = e.message; }).then(function () { b.disabled = false; }); });
  ["#cem", "#cnm", "#cph", "#cwa", "#cfb", "#cig", "#cnote"].forEach(function (s) { $(s).addEventListener("input", cPaint); }); ["#crp", "#cnn", "#cpr", "#cfl"].forEach(function (s) { $(s).addEventListener("change", cPaint); });
  var closeCE = function () { if (cedlg.close) cedlg.close(); else cedlg.removeAttribute("open"); };
  $("#cdx").addEventListener("click", closeCE);
  /* permanent email change: asks for the admin password (or a fingerprint) again, the server checks it too */
  var emdlg = $("#emdlg"), emNew = "", emMerge = false, closeEm = function () { if (emdlg.close) emdlg.close(); else emdlg.removeAttribute("open"); };
  function openEm(ne) {
    emNew = ne; emMerge = false; emMgPaint(null); $("#emsub").textContent = ccur.email + "  \u2192  " + ne; $("#empw").value = ""; $("#emerr").hidden = true; $("#emfp").hidden = !pkOk;
    if (emdlg.showModal) emdlg.showModal(); else emdlg.setAttribute("open", ""); setTimeout(function () { $("#empw").focus(); }, 50);
  }
  function emMgPaint(d) {   /* the new email already belongs to a customer: show both sides and switch the dialog to "merge" */
    var box = $("#emmg"), on = !!d; box.hidden = !on; $("#emtt").textContent = on ? "Merge these two customers?" : "Change email for good?";
    $("#emwarn").hidden = on; $("#emgo").textContent = on ? "Merge customers" : "Change email";
    if (!on) return;
    var row = function (lbl, c) { return "<div class=\"adm-mgr\"><b>" + lbl + "</b><span>" + esc(c.email) + "</span><span>" + (c.name ? esc(c.name) + " · " : "") + c.subs + " plan" + (c.subs === 1 ? "" : "s") + " · " + c.orders + " order" + (c.orders === 1 ? "" : "s") + " · \u09f3" + Number(c.balance || 0).toLocaleString("en-US") + " balance</span></div>"; };
    box.innerHTML = "<p class=\"ac-note\" style=\"margin:0 0 10px;color:#fbbf24\">" + esc(d.existing.email) + " is already a customer.</p>" + row("Keeps its account", d.existing) + row("Moves in", d.mine) +
      "<p class=\"ac-note\" style=\"margin:10px 0 0\">Plans, orders, balance, reminders and watchlist from " + esc(d.mine.email) + " join " + esc(d.existing.email) + ". Its profile and sign-in stay; blanks are filled from the old one. The old address is emailed. This cannot be undone.</p>";
  }
  function runEm(headers) {
    var go = $("#emgo"), fp = $("#emfp"), er = $("#emerr"); go.disabled = true; fp.disabled = true; er.hidden = true;
    var other = $("#cnm").value.trim() !== String(ccur.name || "") || $("#cph").value.trim() !== String(ccur.phone || "") || $("#cwa").value.trim() !== String(ccur.wa_name || "") || chCh() || stCh() || $("#crp").checked, notify = $("#cnn").checked, f = { name: $("#cnm").value, phone: $("#cph").value, wa_name: $("#cwa").value, fb_name: $("#cfb").value, ig_name: $("#cig").value, chat_pref: $("#cpr").value, admin_flag: $("#cfl").value, admin_note: $("#cnote").value, remove_photo: $("#crp").checked };
    return api("?customer=" + encodeURIComponent(ccur.email), { method: "PATCH", headers: headers, body: JSON.stringify({ new_email: emNew, merge: emMerge }) }).then(function (d) {
      ccur.email = d.email; closeEm();
      var msg = d.warn || (d.merged ? "Merged into " + d.email + ". " + (d.mailedOld ? "The old address was emailed." : "") : "Email changed. " + (d.mailedOld ? "The old address was emailed. " : "") + "The customer signs in with " + d.email + " now.");
      if (!other) { closeCE(); custs(); list(); toast(msg, !!d.warn); return; }
      return api("?customer=" + encodeURIComponent(d.email), { method: "PATCH", body: JSON.stringify(Object.assign(f, { notify: notify })) }).then(function (d2) { closeCE(); custs(); list(); toast(d.warn || d2.warn || msg, !!(d.warn || d2.warn)); });
    }).catch(function (e) { if (e.data && e.data.exists && !emMerge) { emMerge = true; emMgPaint(e.data); er.hidden = true; } else { er.textContent = e.message; er.hidden = false; } }).then(function () { go.disabled = false; fp.disabled = false; cPaint(); });
  }
  $("#emx").addEventListener("click", closeEm); $("#emno").addEventListener("click", closeEm);
  $("#emgo").addEventListener("click", function () { var pw = $("#empw").value; if (!pw) { $("#emerr").textContent = "Enter your admin password."; $("#emerr").hidden = false; return; } runEm({ "x-admin-confirm": pw }); });
  $("#empw").addEventListener("keydown", function (e) { if (e.key === "Enter") $("#emgo").click(); });
  $("#emfp").addEventListener("click", function () {
    var er = $("#emerr"); er.hidden = true;
    api("?pk=options", { method: "POST", body: "{}" }).then(function (o) {
      if (!o.ids || !o.ids.length) throw new Error("No fingerprint is set up on this device yet (Security tab).");
      return navigator.credentials.get({ publicKey: { challenge: enc(o.challenge), rpId: o.rpId, allowCredentials: o.ids.map(function (id) { return { type: "public-key", id: fromB64u(id) }; }), userVerification: "required", timeout: 60000 } }).then(function (c) {
        var r = c.response;
        return api("?pk=login", { method: "POST", body: JSON.stringify({ id: c.id, challenge: o.challenge, clientDataJSON: toB64u(r.clientDataJSON), authenticatorData: toB64u(r.authenticatorData), signature: toB64u(r.signature) }) });
      });
    }).then(function (j) { return runEm({ "x-admin-confirm-token": j.confirm }); })
      .catch(function (e) { er.textContent = e && e.name === "NotAllowedError" ? "Fingerprint was cancelled or timed out." : (e.message || "Fingerprint failed."); er.hidden = false; });
  });
  $("#csave").addEventListener("click", function () {
    if (!ccur) return; var b = this, ne = $("#cem").value.trim().toLowerCase();
    if (ne && ne !== String(ccur.email).toLowerCase()) { openEm(ne); return; }   /* permanent email change: password or fingerprint first */
    b.disabled = true; b.textContent = "Saving…"; b.classList.add("adm-busy");
    api("?customer=" + encodeURIComponent(ccur.email), { method: "PATCH", body: JSON.stringify({ name: $("#cnm").value, phone: $("#cph").value, wa_name: $("#cwa").value, fb_name: $("#cfb").value, ig_name: $("#cig").value, chat_pref: $("#cpr").value, admin_flag: $("#cfl").value, admin_note: $("#cnote").value, remove_photo: $("#crp").checked, notify: $("#cnn").checked }) })
      .then(function (d) {
        closeCE(); custs(); list();
        toast(d.warn || (d.mailed ? "Saved. The customer was emailed and notified in My account." : d.inapp ? "Saved. The customer was notified in My account." : "Saved."), !!d.warn);
      }).catch(function (er) { toast(er.message, 1); }).then(function () { b.textContent = "Save changes"; b.classList.remove("adm-busy"); cPaint(); });
  });
  
  /* ---------- Fingerprint / passkey sign-in ---------- */
  var enc = function (t) { return new TextEncoder().encode(t); };
  var toB64u = function (buf) { var b = new Uint8Array(buf), s = ""; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  var fromB64u = function (s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var r = atob(s), b = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) b[i] = r.charCodeAt(i); return b; };
  var pkOk = !!(window.PublicKeyCredential && navigator.credentials && window.isSecureContext);
  if (pkOk) $("#pkb").hidden = false;
  function pkMsg(el, t, ok) { el.className = "ac-msg" + (ok ? " ok" : ""); el.textContent = t; }
  $("#pkb").addEventListener("click", function () {
    var m = $("#gm"), b = $("#pkb"); pkMsg(m, "", 0); b.disabled = true;
    api("?pk=options", { method: "POST", body: "{}" }).then(function (o) {
      if (!o.ids || !o.ids.length) throw new Error("No device is set up yet. Sign in with the admin key, then open the Security tab and enable fingerprint.");
      return navigator.credentials.get({ publicKey: { challenge: enc(o.challenge), rpId: o.rpId, allowCredentials: o.ids.map(function (id) { return { type: "public-key", id: fromB64u(id) }; }), userVerification: "required", timeout: 60000 } }).then(function (c) {
        var r = c.response;
        return api("?pk=login", { method: "POST", body: JSON.stringify({ id: c.id, challenge: o.challenge, clientDataJSON: toB64u(r.clientDataJSON), authenticatorData: toB64u(r.authenticatorData), signature: toB64u(r.signature) }) });
      });
    }).then(function (j) { tok = j.token; try { sessionStorage.setItem("sx_tok", tok); } catch (x) {} list(); })
      .catch(function (er) { pkMsg(m, er && er.name === "NotAllowedError" ? "Fingerprint was cancelled or timed out." : (er.message || "Fingerprint sign-in failed.")); })
      .then(function () { b.disabled = false; });
  });
  /* Device icons (simple line drawings) picked from the device name */
  var OSI = {
    mac: '<rect x="4.5" y="5" width="15" height="10.5" rx="1.6"/><path d="M2.5 18.5h19l-1.6-3H4.1z"/><path d="M10.5 5.2h3"/>',
    win: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1"/><rect x="13" y="13" width="7.5" height="7.5" rx="1"/>',
    android: '<path d="M5 15.5a7 7 0 0 1 14 0z"/><path d="M8 7 6.6 4.8M16 7l1.4-2.2"/><circle cx="9.5" cy="12" r=".6"/><circle cx="14.5" cy="12" r=".6"/><path d="M7 18.5v1.6M17 18.5v1.6"/>',
    ios: '<rect x="7" y="2.8" width="10" height="18.4" rx="2.6"/><path d="M10.5 5.6h3M10.8 18.6h2.4"/>',
    tab: '<rect x="4" y="3.5" width="16" height="17" rx="2.4"/><path d="M10.8 17.6h2.4"/>',
    gen: '<rect x="3.5" y="4.5" width="17" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>'
  };
  function osOf(n) { n = String(n || "").toLowerCase(); return /ipad|tablet|tab\b/.test(n) ? "tab" : /iphone|ios|apple phone/.test(n) ? "ios" : /android|pixel|samsung|galaxy|oppo|vivo|redmi|xiaomi|realme|huawei|oneplus|infinix|tecno|poco|nothing|phone/.test(n) ? "android" : /mac|imac|os ?x/.test(n) ? "mac" : /windows|win\b|pc\b|dell|hp\b|lenovo|asus|acer|surface/.test(n) ? "win" : "gen"; }
  function pkList() {
    api("?pk=list").then(function (d) {
      $("#pklist").innerHTML = (d.rows || []).length ? d.rows.map(function (r) { return '<div class="adm-rr"><span class="adm-av adm-cd adm-os"><svg viewBox="0 0 24 24" aria-hidden="true">' + OSI[osOf(r.name)] + '</svg></span><div><b>' + esc(r.name) + "</b><p>Added " + esc(String(r.created_at || "").slice(0, 10)) + '</p></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="ac-btn ac-sm ac-ghost" type="button" data-pkren="' + esc(r.id) + '" data-n="' + esc(r.name) + '">Rename</button><button class="ac-btn ac-sm ac-ghost" type="button" data-pkdel="' + esc(r.id) + '">Remove</button></div></div>'; }).join("") : '<p class="ac-note">No device yet.</p>';
    }).catch(function (er) { $("#pklist").innerHTML = '<p class="ac-note">' + esc(er.message) + "</p>"; });
  }
  /* Products: price / on-off / badge on top of the catalog file */
  var OV = {}, PLOADED = 0;
  function pkey(a, b, c) { return [a, b, c].join("|"); }
  /* The Add user form quotes catalog prices: keep them in step with Products (the catalog price is kept as p0) */
  function prodApply() {
    PROD.forEach(function (p) { p.variants.forEach(function (v) { v.plans.forEach(function (x) { var o = OV[pkey(p.name, v.n, x.v)]; if (x.p0 == null) x.p0 = x.p; x.p = o && o.price > 0 ? +o.price : x.p0; }); }); });
  }
  function prodPrefetch() { aplLoad(); api("?ovr=1").then(function (d) { OV = {}; (d.rows || []).forEach(function (r) { OV[r.key] = r; }); prodApply(); if (typeof paintHint === "function") try { paintHint(); } catch (e) {} }).catch(function () {}); }
  function prodLoad() {
    api("?ovr=1").then(function (d) { OV = {}; (d.rows || []).forEach(function (r) { OV[r.key] = r; }); prodApply(); PLOADED = 1; prodDraw(); $("#pm").textContent = ""; })
      .catch(function (e) { $("#pm").textContent = e.message; $("#pm").className = "ac-msg err"; });
  }
  function prodDraw() {
    var q = ($("#pq").value || "").toLowerCase().trim(), open = {};
    [].slice.call(document.querySelectorAll("#plist details[open]")).forEach(function (x) { open[x.dataset.n] = 1; });
    $("#plist").innerHTML = PROD.filter(function (p) { return !p.gift && !p.ask && (!q || p.name.toLowerCase().indexOf(q) > -1); }).map(function (p) {
      var edits = 0, vs = p.variants.map(function (v) {
        var bk = pkey(p.name, v.n, "*"), bo = OV[bk] || {}; if (bo.badge) edits++;
        var rows = v.plans.filter(function (x) { return (x.p0 == null ? x.p : x.p0) > 0; }).map(function (x) {
          var k = pkey(p.name, v.n, x.v), o = OV[k] || {}, ch = o.price != null || o.off; if (ch) edits++;
          return '<div class="pv-row' + (ch ? " chg" : "") + '" data-k="' + esc(k) + '"><span class="lb">' + esc(x.v) + '</span><span class="def">Catalog \u09f3' + esc(x.p0 == null ? x.p : x.p0) + '</span><input class="ac-in" type="number" min="1" step="1" placeholder="' + esc(x.p0 == null ? x.p : x.p0) + '" value="' + (o.price != null ? esc(o.price) : "") + '" aria-label="Price"><label class="pv-sw"><input type="checkbox" ' + (o.off ? "checked" : "") + '> Sold out</label></div>';
        }).join("");
        return '<div class="pv-var"><h4>' + esc(v.n) + ' <input class="ac-in" data-bk="' + esc(bk) + '" maxlength="30" placeholder="' + esc(v.tag || "Badge") + '" value="' + esc(bo.badge || "") + '" aria-label="Badge"></h4>' + rows + "</div>";
      }).join("");
      return '<details data-n="' + esc(p.name) + '"' + (open[p.name] || q ? " open" : "") + "><summary>" + esc(p.name) + " <small>" + esc(p.cat) + '</small>' + (edits ? '<span class="n">' + edits + " edited</span>" : "") + "</summary>" + vs + "</details>";
    }).join("") || '<p class="ac-note">No match.</p>';
  }
  function prodSave(key, price, off, badge, row) {
    api("?ovr=1", { method: "POST", body: JSON.stringify({ key: key, price: price, off: off, badge: badge }) }).then(function (d) {
      if (d.cleared) delete OV[key]; else OV[key] = { key: key, price: price === "" ? null : +price, off: off, badge: badge || "" };
      prodDraw(); toast("Saved. Live on the site within a minute.");
    }).catch(function (e) { toast(e.message, 1); });
  }
  $("#pq").addEventListener("input", function () { if (PLOADED) prodDraw(); });
  $("#plist").addEventListener("change", function (e) {
    var row = e.target.closest(".pv-row"), bk = e.target.dataset && e.target.dataset.bk;
    if (row) { var pr = row.querySelector('input[type=number]').value.trim(), off = row.querySelector('input[type=checkbox]').checked; prodSave(row.dataset.k, pr, off, "", row); }
    else if (bk) prodSave(bk, "", false, e.target.value.trim(), null);
  });
  /* ---------- Products > Add a plan (drafts, publish, hide) ---------- */
  var APL = [], APLDUR = [[1, "1 Month"], [3, "3 Months"], [6, "6 Months"], [12, "1 Year"], [0.25, "1 Week"], [0.5, "14 Days"], [18, "18 Months"], [24, "2 Years"], [36, "3 Years"]], APLEDIT = 0;
  var aplTaka = function (n) { return "\u09f3" + Number(n).toLocaleString("en-US"); };
  var aplLines = function (t) { return String(t || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean); };
  function aplInit() {
    var f = $("#aplf"); if (!f || f.dataset.ready) return; f.dataset.ready = 1;
    $("#aplp").innerHTML = APLDUR.map(function (d) { return '<div class="apl-pr" data-m="' + d[0] + '"><label><input type="checkbox" data-m="' + d[0] + '">' + d[1] + '</label><input class="ac-in" type="number" min="1" max="1000000" inputmode="numeric" placeholder="\u09f3" data-p="' + d[0] + '" aria-label="Price for ' + d[1] + '"></div>'; }).join("");
    f.addEventListener("input", function (e) { var t = e.target; if (t.dataset && t.dataset.p) { var c = f.querySelector('input[type=checkbox][data-m="' + t.dataset.p + '"]'); if (c && t.value !== "") c.checked = true; } aplSync(); aplPreview(); });
    f.addEventListener("change", function () { aplSync(); aplPreview(); });
    f.addEventListener("submit", aplSubmit);
    $("#aplcancel").addEventListener("click", aplReset);
    $("#apllist").addEventListener("click", aplAct);
  }
  function aplSync() { document.querySelectorAll("#aplp .apl-pr").forEach(function (r) { r.classList.toggle("on", r.querySelector("input[type=checkbox]").checked); }); }
  function aplForm() {
    var f = $("#aplf"), prices = {};
    document.querySelectorAll("#aplp .apl-pr").forEach(function (r) { var c = r.querySelector("input[type=checkbox]"), n = r.querySelector("input[type=number]"); if (c.checked && n.value !== "") prices[r.dataset.m] = Number(n.value); });
    return { product: f.elements.product.value, name: f.elements.name.value.trim(), tag: f.elements.tag.value.trim(), line: f.elements.line.value.trim(), features: aplLines(f.elements.features.value), notes: aplLines(f.elements.notes.value), prices: prices };
  }
  function aplPreview() {
    var d = aplForm(), rows = APLDUR.filter(function (x) { return d.prices[x[0]] > 0; }).map(function (x) { return '<div class="r"><span>' + esc(x[1]) + "</span><b>" + aplTaka(d.prices[x[0]]) + "</b></div>"; }).join("");
    var chk = APLDUR.filter(function (x) { return d.prices[x[0]] > 0; }).sort(function (a, b) { return a[0] - b[0]; }), warn = "";
    for (var i = 1; i < chk.length; i++) { if (d.prices[chk[i][0]] / chk[i][0] > d.prices[chk[i - 1][0]] / chk[i - 1][0] * 1.001) { warn = "Check the prices: " + chk[i][1] + " costs more per month than " + chk[i - 1][1] + ". Longer plans are usually cheaper per month."; break; } }
    $("#aplv").innerHTML = d.name || d.features.length || rows ? '<div class="apl-card"><h4>' + esc(d.name || "Plan name") + (d.tag ? "<span>" + esc(d.tag) + "</span>" : "") + "</h4>" + (d.line ? "<p>" + esc(d.line) + "</p>" : "") + (d.features.length ? "<ul>" + d.features.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") + (d.notes.length ? '<ul class="n">' + d.notes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") + rows + "</div>" : '<p class="e">Fill in the form and the plan card appears here, like customers will see it.</p>';
    if (warn && d.name) $("#aplv").insertAdjacentHTML("beforeend", '<p class="ac-msg err" style="display:block;margin-top:10px">' + esc(warn) + "</p>");
  }
  function aplMsg(t, ok) { var m = $("#aplm"); m.textContent = t || ""; m.className = "ac-msg" + (ok ? " ok" : ""); }
  function aplReset() { APLEDIT = 0; var f = $("#aplf"); f.reset(); f.elements.product.disabled = false; f.elements.name.disabled = false; $("#aplcancel").hidden = true; $("#aplsub").textContent = "Save as draft"; aplSync(); aplPreview(); aplMsg(""); }
  function aplSubmit(e) {
    e.preventDefault(); var d = aplForm(), b = $("#aplsub"); b.disabled = true; aplMsg("");
    var body = Object.assign({}, d, APLEDIT ? { edit: true } : {});
    api(APLEDIT ? "?cplan=" + APLEDIT : "?cplan=new", { method: APLEDIT ? "PATCH" : "POST", body: JSON.stringify(body) })
      .then(function () { var was = APLEDIT; aplReset(); toast(was ? "Plan saved" : "Draft saved. Press Publish when it is ready."); aplLoad(); })
      .catch(function (er) { aplMsg(er.message); }).then(function () { b.disabled = false; });
  }
  var APLST = { draft: ["Draft", "warn"], live: ["Live", "ok"], hidden: ["Hidden", ""] };
  function aplDraw() {
    $("#apllist").innerHTML = APL.length ? APL.map(function (r) {
      var st = APLST[r.status] || APLST.draft, pr = APLDUR.filter(function (x) { return r.prices && r.prices[x[0]] > 0; }).map(function (x) { return x[1] + " " + aplTaka(r.prices[x[0]]); }).join(" \u00b7 ");
      var acts = (r.status === "draft" ? '<button type="button" class="ac-btn ac-sm" data-apla="live" data-id="' + r.id + '">Publish</button>' : r.status === "live" ? '<button type="button" class="ac-btn ac-ghost ac-sm" data-apla="hidden" data-id="' + r.id + '">Hide</button>' : '<button type="button" class="ac-btn ac-sm" data-apla="live" data-id="' + r.id + '">Show again</button>') +
        '<button type="button" class="ac-btn ac-ghost ac-sm" data-apla="edit" data-id="' + r.id + '">Edit</button>' + (r.status === "draft" ? '<button type="button" class="ac-btn ac-ghost ac-sm" data-apla="del" data-id="' + r.id + '">Delete</button>' : "");
      return '<div class="apl-row"><div><b>' + esc(r.product) + " \u00b7 " + esc(r.name) + '</b> <span class="adm-pill ' + st[1] + '">' + st[0] + "</span><small>" + esc(pr) + "</small></div><div class=\"adm-btns\">" + acts + "</div></div>";
    }).join("") : '<p class="ac-note">No plans added yet.</p>';
  }
  function aplAct(e) {
    var b = e.target.closest("[data-apla]"); if (!b) return; var id = +b.dataset.id, r = APL.filter(function (x) { return x.id === id; })[0], a = b.dataset.apla; if (!r) return;
    if (a === "edit") {
      var f = $("#aplf"); APLEDIT = id; f.elements.product.value = r.product; f.elements.name.value = r.name; f.elements.tag.value = r.tag || ""; f.elements.line.value = r.line || ""; f.elements.features.value = (r.features || []).join("\n"); f.elements.notes.value = (r.notes || []).join("\n");
      document.querySelectorAll("#aplp .apl-pr").forEach(function (x) { var v = r.prices && r.prices[x.dataset.m]; x.querySelector("input[type=checkbox]").checked = v > 0; x.querySelector("input[type=number]").value = v > 0 ? v : ""; });
      var lock = r.status !== "draft"; f.elements.product.disabled = lock; f.elements.name.disabled = lock; $("#aplcancel").hidden = false; $("#aplsub").textContent = r.status === "draft" ? "Save draft" : "Save changes"; aplSync(); aplPreview(); aplMsg(lock ? "This plan has been published, so its service and name are fixed. You can change the text and prices." : "", 1); f.scrollIntoView({ behavior: "smooth", block: "start" }); return;
    }
    if (a === "del") { if (!confirm("Delete the draft \u201c" + r.name + "\u201d? This cannot be undone.")) return; }
    b.disabled = true;
    api("?cplan=" + id, a === "del" ? { method: "DELETE" } : { method: "PATCH", body: JSON.stringify({ status: a }) })
      .then(function () { toast(a === "del" ? "Draft deleted" : a === "live" ? "Published. Live on the site within a minute." : "Hidden from the site (existing customers can still renew)."); if (APLEDIT === id) aplReset(); aplLoad(); })
      .catch(function (er) { b.disabled = false; toast(er.message, 1); });
  }
  /* Live and hidden plans also show up in the Add user form and the price list below */
  function aplMerge() {
    PROD.forEach(function (p) { p.variants = p.variants.filter(function (v) { return !v.cu; }); });
    APL.filter(function (r) { return r.status !== "draft"; }).forEach(function (r) {
      var p = PROD.filter(function (x) { return x.name === r.product; })[0]; if (!p) return;
      var dm = {}; APLDUR.forEach(function (x) { dm[x[0]] = x[1]; });
      p.variants.push({ n: r.name, tag: r.tag || "", line: r.line || "", f: r.features || [], notes: r.notes || [], al: [], cu: 1, hid: r.status === "hidden" ? true : undefined, plans: Object.keys(r.prices || {}).map(function (m) { return { m: +m, v: dm[+m], p: +r.prices[m] }; }).filter(function (x) { return x.v && x.p > 0; }).sort(function (a, b) { return a.m - b.m; }) });
    });
  }
  function aplLoad() {
    api("?cplans=1").then(function (d) {
      APL = d.rows || []; aplInit();
      var sel = $("#apls"), cur = sel.value; sel.innerHTML = PROD.filter(function (p) { return !p.gift && !p.ask && p.name !== "Entertainment Combo"; }).map(function (p) { return '<option value="' + esc(p.name) + '">' + esc(p.name) + "</option>"; }).join(""); if (cur) sel.value = cur;
      aplMerge(); aplDraw(); aplPreview(); if (typeof prodDraw === "function" && PLOADED) prodDraw();
    }).catch(function (e) { var l = $("#apllist"); if (l) l.innerHTML = '<p class="ac-msg err" style="display:block">' + esc(e.message) + "</p>"; });
  }
  /* ---------- Reminders ---------- */
  var RM = null, RMT = { bal: "Has enough balance but auto-renew is off (replaces the message above for them)", d7: "4 to 7 days before expiry (the automatic mail goes at 7 days)", d3: "2 to 3 days before expiry", d1: "1 day before expiry", d0: "Expires today", dm1: "After expiry (WhatsApp only, not sent automatically)" };
  function rmMsg(t, bad) { var m = $("#rmm"); m.textContent = t || ""; m.className = "ac-msg" + (bad ? "" : " ok"); }
  function rmFill(tpl, r) {
    var mo = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"], d = new Date(r.end + "T00:00:00Z");
    var pay = "www.streamx.bd/pay" + (r.price > 0 ? "?amt=" + Math.round(r.price) : "");   // amount only; a signed-in customer gets name, mobile and email filled in on the page
    var out = tpl.split("{name}").join(r.name || "there").split("{services}").join(r.services).split("{date}").join(d.getUTCDate() + " " + mo[d.getUTCMonth()] + " " + d.getUTCFullYear()).split("{left}").join(r.days === 0 ? "today" : r.days === 1 ? "tomorrow" : r.days > 1 ? "in " + r.days + " days" : r.days === -1 ? "yesterday" : r.days < -1 ? (-r.days) + " days ago" : "")
      .split("{balance}").join(Math.round(r.balance || 0).toLocaleString("en-US")).split("{price}").join(r.price > 0 ? "\u09f3" + Math.round(r.price).toLocaleString("en-US") : "the same as your current plan").split("{paylink}").join(pay);
    out = /streamx\.bd\/account/i.test(out) ? out : out.replace(/(from your StreamX account)(?!:)/i, "$1: www.streamx.bd/account");
    return out.split("\n").filter(function (ln) { return !/\d+(\.\d+)?\s*%\s*cash\s?back/i.test(ln); }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  var RMV = { tab: "", q: "", n: 25, rdIds: [] }, RDSEL = {}, rmBodyFn = null;
  function rmPaint() {
    var L = $("#rml"); if (!RM) return;
    var later = function (r) { return r.later && r.later >= RM.today; };
    var grp = { up: [], soon: [], exp: [], wait: [] };
    RM.rows.forEach(function (r, i) { grp[later(r) ? "wait" : r.days < 0 ? "exp" : r.days <= 3 ? "soon" : "up"].push(i); });
    $("#tc8").textContent = grp.up.length + grp.soon.length + grp.exp.length;
    var warn = RM.logOk ? "" : '<p class="ac-note" style="color:#ffb86b">Sent ticks, the bell and "Will renew later" need the new SQL (reminder tables) pasted into Supabase first.</p>';
    var addD = function (n) { var d = new Date(RM.today + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    var ago = function (r) { return r.days < 0 ? "Expired " + (-r.days) + (r.days === -1 ? " day ago" : " days ago") : r.days === 0 ? "Expires today" : "Expires in " + r.days + (r.days === 1 ? " day" : " days"); };
    function ch(i, c, lab) { var t = (RM.rows[i].sent || {})[c]; return '<button class="rmx-b' + (t ? " rm-ok" : "") + '" type="button" data-i="' + i + '" data-c="' + c + '" title="' + (t ? "Sent " + esc(new Date(t).toLocaleString()) + " (tap to undo)" : "") + '">' + (t ? "\u2713 " : "") + lab + "</button>"; }
    function row(i, tone) {
      var r = RM.rows[i], missed = r.later && r.later < RM.today, init = String(r.name || r.email || "?").trim().charAt(0).toUpperCase();
      var apill = r.auto ? (r.covered ? '<span class="rmx-pill" title="The daily job renews it from the balance. No automatic bell or email is sent to this customer.">Auto-renew \u00b7 balance \u09f3' + Math.round(r.balance || 0) + " covers it</span>" : '<span class="rmx-pill rmx-warn">Auto-renew on \u00b7 balance \u09f3' + Math.round(r.balance || 0) + " is too low</span>") : r.canAuto ? '<span class="rmx-pill rmx-warn" title="Balance covers the renewal but auto-renew is off, so the reminder asks them to turn it on.">Balance \u09f3' + Math.round(r.balance || 0) + " covers it \u00b7 auto-renew is off</span>" : "";
      var pills = (r.reseller ? '<span class="rmx-pill">Reseller</span>' : "") + apill + '<span class="rmx-pill">' + esc(tone === "wait" ? "Renews by " + r.later : ago(r)) + "</span>" + (missed ? '<span class="rmx-pill rmx-warn">Promised to renew by ' + esc(r.later) + ", not renewed</span>" : tone === "wait" ? '<span class="rmx-sub">' + esc(ago(r)) + "</span>" : "");
      var acts = tone === "wait" ? '<button class="rmx-b rmx-g" type="button" data-i="' + i + '" data-c="later" data-undo="1">Cancel, remind again</button>'
        : (r.wa ? ch(i, "wa", "WhatsApp") : '<button class="rmx-b" disabled>No phone</button>') + ch(i, "email", "Email") + ch(i, "bell", "Bell") + '<button class="rmx-b rmx-g" type="button" data-i="' + i + '" data-c="later">Will renew later</button>';
      var pick = tone === "wait" ? "" : '<div class="rmx-pick" data-lp="' + i + '" hidden><span>Will renew by</span><button class="rmx-b" type="button" data-lq="' + addD(1) + '" data-i="' + i + '">Tomorrow</button><button class="rmx-b" type="button" data-lq="' + addD(3) + '" data-i="' + i + '">3 days</button><button class="rmx-b" type="button" data-lq="' + addD(7) + '" data-i="' + i + '">1 week</button><input class="ac-in" type="date" data-ld="' + i + '" min="' + RM.today + '" max="' + addD(60) + '" aria-label="Renew-by date"><button class="rmx-b rmx-p" type="button" data-lq="" data-i="' + i + '">Save date</button></div>';
      var ring = tone === "wait" ? 0 : r.days < 0 ? 100 : Math.round((1 - Math.min(r.days, 7) / 7) * 88 + 12);   /* fuller ring = more urgent */
      return '<div class="rmx-row rmx-' + tone + '"><div class="rmx-who"><span class="rmx-av" style="--p:' + ring + '" aria-hidden="true">' + esc(init) + '</span><div class="rmx-info"><b>' + esc(r.name || r.email) + '</b><span class="rmx-sub">' + esc(r.services) + " \u00b7 ends " + esc(r.end) + (r.price > 0 ? " \u00b7 \u09f3" + Math.round(r.price) : "") + '</span><span class="rmx-sub">' + emailCp(r.email) + '</span><span class="rmx-sub">' + (r.phone ? phoneCp(r.phone) : "no phone") + '</span>' + chatBtns(r, true) + '</div></div><div class="rmx-side">' + pills + '</div><div class="rmx-act">' + acts + "</div>" + pick + "</div>";
    }
    var PD = RM.payDue || [], RD = RM.ready || [];
    var TABS = [
      { k: "soon", t: "Expiring", hint: "Today to 3 days left" },
      { k: "up", t: "Upcoming", hint: "4 to 7 days left" },
      { k: "exp", t: "Expired", hint: "Not renewed yet" },
      { k: "wait", t: "Will renew later", hint: "Promised to renew by a date" },
      { k: "pay", t: "Pay later", hint: "Money to collect" },
      { k: "del", t: "Ready to delete", hint: "Expired 3+ days ago, not renewed, nothing owed" }
    ];
    var TONE = { soon: "today", up: "soon", exp: "exp", wait: "wait" };
    var EMPTY = { soon: "Nobody is expiring in the next 3 days.", up: "Nobody has 4 to 7 days left.", exp: "No expired customers are waiting to renew.", wait: "Nobody has promised to renew later.", del: "Nothing to delete right now. Customers show here 3 days after their plan ended, if they have not renewed and owe nothing." };
    var cnt = { soon: grp.soon.length, up: grp.up.length, exp: grp.exp.length, wait: grp.wait.length, pay: PD.length, del: RD.length };
    if (!RMV.tab || !cnt.hasOwnProperty(RMV.tab)) RMV.tab = ["soon", "up", "exp", "wait", "pay", "del"].filter(function (k) { return cnt[k]; })[0] || "soon";
    var rdKeep = {}; RD.forEach(function (x) { rdKeep[x.id] = 1; }); Object.keys(RDSEL).forEach(function (id) { if (!rdKeep[id]) delete RDSEL[id]; });
    var pdRow = function (p) {
      var nod = p.days == null, late = !nod && p.days < 0, tone = nod ? "soon" : late ? "exp" : p.days === 0 ? "today" : "soon", init = String(p.name || p.email || "?").trim().charAt(0).toUpperCase();
      var pill = nod ? "No due date" : late ? "Overdue " + (-p.days) + (p.days === -1 ? " day" : " days") : p.days === 0 ? "Due today" : "Due in " + p.days + (p.days === 1 ? " day" : " days");
      return '<div class="rmx-row rmx-' + tone + '"><div class="rmx-who"><span class="rmx-av" aria-hidden="true">' + esc(init) + '</span><div class="rmx-info"><b>' + esc(p.name || p.email) + '</b><span class="rmx-sub">' + esc(p.service) + (p.plan ? " \u00b7 " + esc(p.plan) : "") + (p.price > 0 ? " \u00b7 \u09f3" + Math.round(p.price) : " \u00b7 amount not set") + (p.due ? " \u00b7 pay by " + esc(p.due) : "") + (p.reseller ? " \u00b7 reseller sale" : "") + '</span><span class="rmx-sub">' + emailCp(p.email) + '</span><span class="rmx-sub">' + (p.phone ? phoneCp(p.phone) : "no phone") + '</span>' + chatBtns(p, true) + '</div></div><div class="rmx-side"><span class="rmx-pill' + (late ? " rmx-warn" : "") + '">' + esc(pill) + '</span><span class="rmx-sub">Access until ' + esc(p.end) + '</span></div><div class="rmx-act">' + (p.wa ? '<a class="rmx-b" target="_blank" rel="noopener" href="' + esc(p.wa) + '">WhatsApp</a>' : '<button class="rmx-b" disabled>No phone</button>') + '<button class="rmx-b" type="button" data-dpaid="' + esc(p.id) + '">Mark paid</button><button class="rmx-b rmx-g" type="button" data-ddate="' + esc(p.id) + '">' + (p.due ? "Change date" : "Set date") + '</button></div><div class="rmx-pick" data-dpick="' + esc(p.id) + '" hidden><span>New pay-by date</span><input class="ac-in" type="date" value="' + esc(p.due || "") + '"><button class="rmx-b" type="button" data-dsave="' + esc(p.id) + '">Save date</button></div></div>';
    };
    var mny = function (n) { return "\u09f3" + Math.round(n).toLocaleString("en-US"); };
    var hay = function (o) { return Object.keys(o).map(function (k) { var v = o[k]; return v && typeof v === "object" ? "" : v; }).join(" ").toLowerCase(); };
    var hit = function (o) { return !RMV.q || hay(o).indexOf(RMV.q.toLowerCase()) > -1; };
    var more = function (left) { return left > 0 ? '<button class="ac-btn ac-sm rm-more" id="rmmore" type="button">Show ' + Math.min(25, left) + " more (" + left + " left)</button>" : ""; };
    var none = function (k) { return '<p class="ac-note">' + (RMV.q ? "No match for \u201c" + esc(RMV.q) + "\u201d." : EMPTY[k]) + "</p>"; };
    function body() {
      var k = RMV.tab, out = "", total = 0, box = $("#rmbody"); if (!box) return;
      if (k === "pay") {
        if (!PD.length) out = '<p class="ac-note" style="margin:4px 0 14px">Nobody owes you anything right now. To track a due: in <b>Add user</b> switch on <b>Pay later</b> and pick a pay-by date, or on <b>Active Users</b> open <b>More \u22ef \u2192 Pay later</b> for a customer.</p>';
        else {
          var tot = 0, ovr = 0, ovn = 0, wk = 0, noamt = 0, seen = {}, nc = 0, grp2 = {}, order = [];
          PD.forEach(function (p) { var a = Number(p.price) || 0; if (!a) noamt++; tot += a; if (p.days != null && p.days < 0) { ovr += a; ovn++; } else if (p.days != null && p.days <= 7) wk += a; if (!seen[p.email]) { seen[p.email] = 1; nc++; } });
          PD.filter(hit).forEach(function (p) { if (!grp2[p.email]) { grp2[p.email] = []; order.push(p.email); } grp2[p.email].push(p); });
          total = order.length;
          var sum = '<div class="dm-sum"><div><span>Total to collect</span><b>' + mny(tot) + '</b><small>' + PD.length + " unpaid" + (PD.length === 1 ? " subscription" : " subscriptions") + " \u00b7 " + nc + (nc === 1 ? " customer" : " customers") + '</small></div><div class="' + (ovn ? "bad" : "") + '"><span>Overdue</span><b>' + mny(ovr) + '</b><small>' + ovn + (ovn === 1 ? " subscription" : " subscriptions") + '</small></div><div><span>Due in 7 days</span><b>' + mny(wk) + '</b><small>not yet late</small></div></div>' + (noamt ? '<p class="ac-note" style="margin:8px 0 12px">' + noamt + " unpaid " + (noamt === 1 ? "subscription has" : "subscriptions have") + " no amount saved, so " + (noamt === 1 ? "it is" : "they are") + " not in these totals.</p>" : "");
          out = sum + (total ? order.slice(0, RMV.n).map(function (e) {
            var rs = grp2[e], t = rs.reduce(function (a, p) { return a + (Number(p.price) || 0); }, 0), nm = rs[0].name || e;
            return (rs.length > 1 ? '<div class="dm-ch"><b>' + esc(nm) + '</b><span>' + rs.length + " subscriptions \u00b7 " + mny(t) + " to collect</span></div>" : "") + rs.map(pdRow).join("");
          }).join("") + more(total - RMV.n) : none(k));
        }
      } else if (k === "del") {
        var rd = RD.filter(hit); total = rd.length; RMV.rdIds = rd.map(function (x) { return String(x.id); });
        out = rd.length ? '<div class="rd-bar"><label class="rd-all"><input type="checkbox" id="rdall"> Select all' + (RMV.q ? " matches" : "") + " (" + rd.length + ')</label><button class="ac-btn ac-sm" id="rddel" type="button" disabled>Delete selected</button></div>' +
          rd.slice(0, RMV.n).map(function (x) { return '<label class="rd-row"><input type="checkbox" class="rd-c" value="' + esc(x.id) + '"' + (RDSEL[x.id] ? " checked" : "") + '><span class="rd-w"><b>' + esc(x.name || x.email) + "</b><small>" + esc(x.email) + '</small></span><span class="rd-s">' + esc(x.service) + (x.plan ? " \u00b7 " + esc(x.plan) : "") + '</span><span class="rd-d">Ended ' + esc(x.end) + " \u00b7 " + (-x.days) + " days ago</span></label>"; }).join("") + more(rd.length - RMV.n) : none(k);
      } else {
        var ix = grp[k].filter(function (i) { return hit(RM.rows[i]); }); total = ix.length;
        out = ix.length ? ix.slice(0, RMV.n).map(function (i) { return row(i, TONE[k]); }).join("") + more(ix.length - RMV.n) : none(k);
      }
      box.innerHTML = out;
      var hn = $("#rmhint"), tb = TABS.filter(function (x) { return x.k === k; })[0];
      if (hn) hn.textContent = tb.hint + (RMV.q ? " \u00b7 " + total + (k === "pay" ? (total === 1 ? " customer" : " customers") : " of " + cnt[k]) + " found" : "");
      if (k === "del") rdSync();
    }
    var tabs = '<div class="rm-tabs" role="tablist" aria-label="Reminder lists">' + TABS.map(function (x) { return '<button type="button" role="tab" class="rm-tab rm-t-' + x.k + (x.k === RMV.tab ? " on" : "") + (cnt[x.k] ? "" : " zero") + '" data-rmtab="' + x.k + '" aria-selected="' + (x.k === RMV.tab) + '">' + x.t + "<b>" + cnt[x.k] + "</b></button>"; }).join("") + "</div>";
    var tools = '<div class="rm-tools"' + (cnt[RMV.tab] > 8 || RMV.q ? "" : " hidden") + '><input class="ac-in" id="rmq" type="search" placeholder="Search name, email, phone or service" autocomplete="off" value="' + esc(RMV.q) + '" aria-label="Search this list"></div><p class="ac-note rm-hint" id="rmhint"></p>';
    var money = function (ix) { return ix.reduce(function (a, i) { return a + (Number(RM.rows[i].price) || 0); }, 0); };
    var KP = [
      ["today", "Expiring soon", grp.soon.length, "today to 3 days left", "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0"],
      ["soon", "Upcoming", grp.up.length, "4 to 7 days left", "M4 7h16v13H4zM4 11h16M8 3v4M16 3v4"],
      ["exp", "Expired", grp.exp.length, "not renewed yet", "M12 8v5M12 16.5v.5M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"],
      ["rev", "Revenue to renew", "\u09f3" + Math.round(money(grp.soon) + money(grp.up) + money(grp.exp)).toLocaleString("en-US"), "across all three lists", "M4 17l5-5 4 4 7-8M15 8h5v5"]
    ];
    var kpi = '<div class="rmk">' + KP.map(function (k) { return '<div class="rmk-c rmk-' + k[0] + '"><span class="rmk-i"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + k[4] + '"/></svg></span><div><small>' + k[1] + '</small><b>' + k[2] + '</b><em>' + k[3] + "</em></div></div>"; }).join("") + "</div>";
    L.innerHTML = warn + kpi + tabs + tools + '<div id="rmbody"></div>';
    rmBodyFn = body; body();
  }
  /* Ready to delete (Reminders): bulk delete with one password check; each user goes through the normal delete on the server (vault, sheet, activity). */
  var rdlg = $("#rdlg"), rdIds = [], closeRd = function () { if (rdlg.close) rdlg.close(); else rdlg.removeAttribute("open"); };
  var rdSync = function () { var b = $("#rddel"), a = $("#rdall"); if (!b) return; var n = Object.keys(RDSEL).length, ids = RMV.rdIds || [], inList = ids.filter(function (x) { return RDSEL[x]; }).length; b.disabled = !n; b.textContent = n ? "Delete selected (" + n + ")" : "Delete selected"; if (a) { a.checked = !!ids.length && inList === ids.length; } };
  $("#rml").addEventListener("change", function (e) { var t = e.target; if (t.id === "rdall") { (RMV.rdIds || []).forEach(function (x) { if (t.checked) RDSEL[x] = 1; else delete RDSEL[x]; }); document.querySelectorAll(".rd-c").forEach(function (c) { c.checked = t.checked; }); rdSync(); } else if (t.classList && t.classList.contains("rd-c")) { if (t.checked) RDSEL[t.value] = 1; else delete RDSEL[t.value]; rdSync(); } });
  $("#rml").addEventListener("click", function (e) {
    var tb = e.target.closest("[data-rmtab]"); if (tb) { RMV.tab = tb.dataset.rmtab; RMV.q = ""; RMV.n = 25; rmPaint(); return; }
    if (e.target.closest("#rmmore")) { RMV.n += 25; if (rmBodyFn) rmBodyFn(); }
  });
  $("#rml").addEventListener("input", function (e) { if (e.target.id === "rmq") { RMV.q = e.target.value.trim(); RMV.n = 25; if (rmBodyFn) rmBodyFn(); } });
  $("#rml").addEventListener("click", function (e) {
    if (!e.target.closest("#rddel")) return;
    rdIds = Object.keys(RDSEL); if (!rdIds.length) return;
    $("#rdsub").textContent = rdIds.length + (rdIds.length === 1 ? " user" : " users"); $("#rdpw").value = ""; $("#rderr").hidden = true; $("#rdmail").checked = true; $("#rdgo").textContent = "Delete permanently";
    if (rdlg.showModal) rdlg.showModal(); else rdlg.setAttribute("open", ""); setTimeout(function () { $("#rdpw").focus(); }, 50);
  });
  $("#rdx").addEventListener("click", closeRd); $("#rdno").addEventListener("click", closeRd);
  var rdRun = function () {
    var pw = $("#rdpw").value, b = $("#rdgo"), er = $("#rderr"); if (!pw) { er.textContent = "Enter your admin password."; er.hidden = false; return; }
    b.disabled = true; er.hidden = true; var done = 0, mailed = 0, fail = 0, i = 0, hd = { "x-admin-confirm": pw }; if (!$("#rdmail").checked) hd["x-notify"] = "0";
    var next = function () {
      if (i >= rdIds.length) { b.disabled = false; closeRd(); toast("Deleted " + done + (done === 1 ? " user" : " users") + (mailed ? ", " + mailed + " emailed" : "") + (fail ? ". " + fail + " could not be deleted (see Active Users)." : ".")); list(); rmLoad(); return; }
      b.textContent = "Deleting " + (i + 1) + " of " + rdIds.length + "\u2026";
      api("?id=" + encodeURIComponent(rdIds[i]), { method: "DELETE", headers: hd }).then(function (j) { done++; if (j && j.mailed) mailed++; i++; next(); })
        .catch(function (x) { if (/password/i.test(String(x && x.message))) { b.disabled = false; b.textContent = "Delete permanently"; er.textContent = (done ? done + " deleted, then stopped: " : "") + x.message; er.hidden = false; $("#rdpw").select(); if (done) { list(); rmLoad(); } return; } fail++; i++; next(); });
    };
    next();
  };
  $("#rdgo").addEventListener("click", rdRun); $("#rdpw").addEventListener("keydown", function (e) { if (e.key === "Enter") rdRun(); });
  function rmLoad() { api("?remind=1").then(function (d) { if (d.error) return rmMsg(d.error, true); RM = d; rmPaint(); }); }
  function rmEdit() {
    var box = $("#rmed"); if (!RM) return; box.hidden = !box.hidden; if (box.hidden) return;
    box.innerHTML = ["d7", "d3", "d1", "d0", "dm1", "bal"].map(function (k) {
      return '<label>' + RMT[k] + '</label><textarea class="ac-in" data-k="' + k + '" rows="7" style="width:100%">' + esc(RM.templates[k]) + '</textarea><div class="ac-note rm-pv" data-pv="' + k + '" style="white-space:pre-wrap"></div><div class="adm-btns" style="margin:8px 0 16px"><button class="ac-btn ac-sm" type="button" data-save="' + k + '">Save</button><button class="ac-btn ac-sm" type="button" data-reset="' + k + '">Reset to default</button></div>';
    }).join("") + '<p class="ac-note">Placeholders: {name} {services} {date} {left} ({left} = "in 7 days" / "tomorrow") {price} {balance} {paylink}. Leave a blank line between paragraphs.</p>';
    box.querySelectorAll("textarea").forEach(function (t) { var up = function () { var s = RM.rows.find(function (r) { return t.dataset.k === "bal" ? r.canAuto : r.stage === t.dataset.k; }) || { name: "Sara", services: "Netflix Single Slot", end: RM.today, price: 350, balance: 500, days: 5 }; box.querySelector('[data-pv="' + t.dataset.k + '"]').textContent = rmFill(t.value, s); }; t.addEventListener("input", up); up(); });
  }
  document.querySelectorAll('.adm-tab[data-t="rmd"]').forEach(function (b) { b.addEventListener("click", rmLoad); });
  $("#rmr").addEventListener("click", rmLoad);
  $("#rmt").addEventListener("click", rmEdit);
  $("#rma").addEventListener("click", function () { var b = this; b.disabled = true; api("?remind=auto", { method: "POST", body: "{}" }).then(function (d) { b.disabled = false; if (d.error) return rmMsg(d.error, true); rmMsg(d.bell || d.email ? "Sent " + d.bell + " bell and " + d.email + " email" + (d.failed ? " (" + d.failed + " failed)" : "") + "." : "Nothing new to send."); rmLoad(); }); });
  $("#rmb").addEventListener("click", function () { api("?remind=bell", { method: "POST", body: "{}" }).then(function (d) { if (d.error) return rmMsg(d.error, true); rmMsg(d.sent ? "Bell sent to " + d.sent + " customer" + (d.sent === 1 ? "" : "s") + "." : "Everyone due already has the bell."); rmLoad(); }); });
  $("#rmed").addEventListener("click", function (e) {
    var s = e.target.closest("[data-save]"), r = e.target.closest("[data-reset]"), k = s ? s.dataset.save : r ? r.dataset.reset : null; if (!k) return;
    var ta = $('#rmed textarea[data-k="' + k + '"]');
    api("?remind=tpl", { method: "POST", body: JSON.stringify({ stage: k, body: r ? "" : ta.value }) }).then(function (d) { if (d.error) return rmMsg(d.error, true); RM.templates[k] = d.text; ta.value = d.text; ta.dispatchEvent(new Event("input")); rmMsg(r ? "Reset to the default." : "Message saved."); });
  });
  $("#rml").addEventListener("click", function (e) {
    var dp = e.target.closest("[data-dpaid]"), dd = e.target.closest("[data-ddate]"), ds = e.target.closest("[data-dsave]"), pdf = function (id) { return ((RM && RM.payDue) || []).filter(function (x) { return String(x.id) === String(id); })[0]; };
    if (dp) { var x = pdf(dp.dataset.dpaid); if (x) openPaid({ id: x.id, name: x.name, email: x.email, service: x.service, plan: x.plan, price: x.price, agreed: x.agreed, nm: x.nm }); return; }
    if (dd) { var pk = document.querySelector('[data-dpick="' + dd.dataset.ddate + '"]'); if (pk) pk.hidden = !pk.hidden; return; }
    if (ds) { var bx = document.querySelector('[data-dpick="' + ds.dataset.dsave + '"]'), v = bx && bx.querySelector("input").value; if (!v) { rmMsg("Pick the new pay-by date first.", true); return; }
      ds.disabled = true; return api("?id=" + encodeURIComponent(ds.dataset.dsave), { method: "PATCH", body: JSON.stringify({ pay_due: v }) }).then(function () { rmMsg("Pay-by date saved: " + v + "."); rmLoad(); }).catch(function (er) { ds.disabled = false; rmMsg(er.message || "Could not save the date.", true); }); }
    var lq = e.target.closest("[data-lq]");
    if (lq) { var li = +lq.dataset.i, dt = lq.dataset.lq || ($('[data-ld="' + li + '"]') || {}).value; if (!dt) { rmMsg("Pick the renew-by date first.", true); return; }
      return api("?remind=mark", { method: "POST", body: JSON.stringify({ key: RM.rows[li].key, channel: "later", on: true, date: dt }) }).then(function (d) { if (d.error) rmMsg(d.error, true); else rmMsg("Saved: they will reappear after " + dt + " if they have not renewed."); rmLoad(); }); }
    var b = e.target.closest("[data-c]"); if (!b || b.disabled) return; var r = RM.rows[+b.dataset.i], c = b.dataset.c, done = !!(r.sent || {})[c];
    if (c === "later") { if (b.dataset.undo) return api("?remind=mark", { method: "POST", body: JSON.stringify({ key: r.key, channel: "later", on: false }) }).then(function (d) { if (d.error) rmMsg(d.error, true); rmLoad(); }); var lp = $('[data-lp="' + b.dataset.i + '"]'); if (lp) lp.hidden = !lp.hidden; return; }
    if (c === "wa") { if (!done) window.open(r.wa, "_blank", "noopener"); return api("?remind=mark", { method: "POST", body: JSON.stringify({ key: r.key, channel: "wa", on: !done }) }).then(function (d) { if (d.error) rmMsg(d.error, true); rmLoad(); }); }
    if (c === "email" && !done) { b.disabled = true; return api("?remind=email", { method: "POST", body: JSON.stringify({ key: r.key }) }).then(function (d) { if (d.error) rmMsg(d.error, true); else rmMsg("Email sent to " + r.email + "."); rmLoad(); }); }
    api("?remind=mark", { method: "POST", body: JSON.stringify({ key: r.key, channel: c, on: !done }) }).then(function (d) { if (d.error) rmMsg(d.error, true); rmLoad(); });
  });
  document.querySelectorAll('.adm-tab[data-t="prod"]').forEach(function (b) { b.addEventListener("click", prodLoad); });

  /* Netflix mail forwarder: key + who is forwarded (needs a device when several customers share one profile) */
  var FWK = "", FWR = [], FWH = [], FWF = "all", FWHF = "all", FWL = 25, FWHL = 15, FWCNT = {};
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fwWhy(r) { var shared = FWCNT[r.account + "|" + r.profile.toLowerCase()] > 1; return !r.profile ? "No profile name" : shared && !r.devices.length ? "Needs a device name" : ""; }   /* several customers on one profile: a device name is required */
  function fwStats() {
    var fix = FWR.filter(fwWhy).length, sent = FWH.filter(function (x) { return x.action === "Code forwarded"; }).length, skip = FWH.length - sent;
    $("#fwst").innerHTML = [["Forwarding", FWR.length, ""], ["Ready", FWR.length - fix, "ok"], ["Needs fix", fix, fix ? "warn" : ""], ["Codes sent", sent, ""], ["Skipped", skip, skip ? "warn" : ""]].map(function (c) { return '<div class="fw-st ' + c[2] + '"><b>' + c[1] + "</b><span>" + c[0] + "</span></div>"; }).join("");
  }
  function fwRender() {
    var q = ($("#fwq").value || "").toLowerCase().trim(), rs = FWR.filter(function (r) {
      if (FWF === "fix" && !fwWhy(r)) return false;
      return !q || [r.userName, r.recipient, r.account, r.profile, (r.devices || []).join(" ")].join(" ").toLowerCase().indexOf(q) > -1;
    });
    $("#fwn").textContent = "(" + FWR.length + ")";
    if (!rs.length) { $("#fwlist").innerHTML = '<p class="ac-note">' + (FWR.length ? "No customer matches." : "No active Netflix customers.") + "</p>"; return; }
    var shown = rs.slice(0, FWL), by = {}, order = [];
    shown.forEach(function (r) { var k = r.account || "Account not set"; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(r); });
    $("#fwlist").innerHTML = order.map(function (k) {
      return '<div class="fw-grp"><div class="fw-gh"><b>' + esc(k) + "</b><span>" + by[k].length + " customer" + (by[k].length > 1 ? "s" : "") + "</span></div>" + by[k].map(function (r) {
        var why = fwWhy(r);
        return '<div class="fw-r"><div class="fw-n"><b>' + esc(r.userName || r.recipient) + "</b><small>" + esc(r.recipient) + '</small></div><div class="fw-p"><span>' + esc(r.profile || "No profile") + "</span><small>" + (r.devices.length ? esc(r.devices.join(", ")) : "No device") + '</small></div><div class="fw-s">' + (why ? '<span class="adm-pill warn" title="Will be skipped">' + esc(why) + "</span>" : '<span class="adm-pill ok">Ready</span><small>until ' + esc(r.expires) + "</small>") + "</div></div>";
      }).join("") + "</div>";
    }).join("") + (rs.length > shown.length ? '<button type="button" class="ac-btn ac-ghost ac-sm fw-more" data-more="c">Show ' + Math.min(25, rs.length - shown.length) + " more (" + (rs.length - shown.length) + " left)</button>" : "");
  }
  function fwList() {
    api("?forwarder=1").then(function (d) {
      FWK = d.key || ""; FWR = d.rules || []; FWCNT = {};
      var who = {}; FWR.forEach(function (r) { var k = r.account + "|" + r.profile.toLowerCase(); (who[k] = who[k] || {})[r.recipient] = 1; FWCNT[k] = Object.keys(who[k]).length; });   /* customers per profile (a renewal row counts once) */
      $("#tc10").textContent = FWR.length; fwStats(); fwRender();
    }).catch(function (er) { $("#fwlist").innerHTML = '<p class="ac-note">' + esc(er.message) + "</p>"; });
  }
  function fwHRender() {
    var r = FWH.filter(function (x) { var ok = x.action === "Code forwarded"; return FWHF === "all" || (FWHF === "ok" ? ok : !ok); });
    $("#fwhn").textContent = "(" + FWH.length + ")";
    if (!r.length) { $("#fwhist").innerHTML = '<p class="ac-note">' + (FWH.length ? "Nothing in this filter." : "No code emails yet. They appear here once the updated script is running.") + "</p>"; return; }
    var sh = r.slice(0, FWHL);
    $("#fwhist").innerHTML = '<div class="fw-grp">' + sh.map(function (x) {
      var t = new Date(Date.parse(x.at) + 6 * 3600000), hh = t.getUTCHours(), tm = t.getUTCDate() + " " + MON[t.getUTCMonth()] + ", " + (hh % 12 || 12) + ":" + ("0" + t.getUTCMinutes()).slice(-2) + (hh < 12 ? " am" : " pm"), ok = x.action === "Code forwarded";
      return '<div class="fw-r fw-hr"><div class="fw-t"><span class="adm-pill ' + (ok ? "ok" : "warn") + '">' + (ok ? "Sent" : "Skipped") + "</span><small>" + esc(tm) + '</small></div><div class="fw-n"><b>' + esc(x.name || x.email || "Unknown recipient") + "</b><small>" + esc(x.name ? x.email || "" : "No name on file") + '</small></div><div class="fw-d" title="' + esc(x.detail || "") + '">' + esc(x.detail || "") + "</div></div>";
    }).join("") + "</div>" + (r.length > sh.length ? '<button type="button" class="ac-btn ac-ghost ac-sm fw-more" data-more="h">Show ' + Math.min(15, r.length - sh.length) + " more (" + (r.length - sh.length) + " left)</button>" : "");
  }
  function fwHist() {
    api("?fwlog=1").then(function (d) { FWH = d.rows || []; fwStats(); fwHRender(); }).catch(function (er) { $("#fwhist").innerHTML = '<p class="ac-note">' + esc(er.message) + "</p>"; });
  }
  document.querySelector('[data-p="fwd"]').addEventListener("click", function (e) {
    var t = e.target.closest && e.target.closest("button"); if (!t) return;
    if (t.dataset.w) { document.querySelectorAll(".fw-tabs button").forEach(function (b) { b.classList.toggle("on", b === t); }); $("#fwc").hidden = t.dataset.w !== "c"; $("#fwh").hidden = t.dataset.w !== "h"; return; }
    if (t.dataset.more === "c") { FWL += 25; fwRender(); } else if (t.dataset.more === "h") { FWHL += 15; fwHRender(); }
    else if (t.closest("#fwf")) { FWF = t.dataset.f; FWL = 25; t.parentNode.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === t); }); fwRender(); }
    else if (t.closest("#fwhf")) { FWHF = t.dataset.f; FWHL = 15; t.parentNode.querySelectorAll("button").forEach(function (b) { b.classList.toggle("on", b === t); }); fwHRender(); }
  });
  $("#fwq").addEventListener("input", function () { FWL = 25; fwRender(); });
  $("#fwhr").addEventListener("click", fwHist);
  document.querySelectorAll('.adm-tab[data-t="fwd"]').forEach(function (b) { b.addEventListener("click", fwHist); });
  $("#fwshow").addEventListener("click", function () { $("#fwk").value = FWK || "Loading\u2026"; if (!FWK) fwList(); setTimeout(function () { $("#fwk").value = FWK; }, 700); });
  $("#fwcopy").addEventListener("click", function () { if (!FWK) return; try { navigator.clipboard.writeText(FWK).then(function () { pkMsg($("#pkm"), "Forwarder key copied.", 1); }); } catch (e) { $("#fwk").select(); } });
  document.querySelectorAll('.adm-tab[data-t="sec"]').forEach(function (b) { b.addEventListener("click", pkList); });
  document.querySelectorAll('.adm-tab[data-t="fwd"]').forEach(function (b) { b.addEventListener("click", fwList); });
  $("#pklist").addEventListener("click", function (e) {
    var rn = e.target.closest("[data-pkren]");
    if (rn) { var nn = prompt("Name this device", rn.dataset.n || ""); if (nn == null || !nn.trim()) return; api("?pk=rename", { method: "POST", body: JSON.stringify({ id: rn.dataset.pkren, name: nn }) }).then(function () { pkMsg($("#pkm"), "Renamed.", 1); pkList(); }).catch(function (er) { pkMsg($("#pkm"), er.message); }); return; }
    var b = e.target.closest("[data-pkdel]"); if (!b || !confirm("Remove this device? It will no longer sign in with fingerprint.")) return;
    api("?pk=remove", { method: "POST", body: JSON.stringify({ id: b.dataset.pkdel }) }).then(pkList).catch(function (er) { pkMsg($("#pkm"), er.message); });
  });
  $("#pkout").addEventListener("click", function () { key = ""; tok = ""; try { sessionStorage.removeItem("sx_admin"); sessionStorage.removeItem("sx_tok"); } catch (x) {} location.reload(); });
  $("#pkadd").addEventListener("click", function () {
    var m = $("#pkm"), b = $("#pkadd");
    if (!pkOk) { pkMsg(m, "This browser does not support fingerprint sign-in here."); return; }
    pkMsg(m, "", 0); b.disabled = true;
    var ua = navigator.userAgent, name = /iPhone|iPad/.test(ua) ? "iPhone / iPad" : /Android/.test(ua) ? "Android phone" : /Mac/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows PC" : "This device";
    api("?pk=reg-options", { method: "POST", body: "{}" }).then(function (o) {
      return navigator.credentials.create({ publicKey: { rp: { name: o.rpName, id: o.rpId }, user: { id: enc("streamx-admin"), name: "admin", displayName: "StreamX admin" }, challenge: enc(o.challenge), pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { residentKey: "preferred", userVerification: "required" }, attestation: "none", timeout: 60000 } }).then(function (c) {
        var r = c.response, pub = r.getPublicKey && r.getPublicKey();
        if (!pub) throw new Error("This browser could not read the fingerprint key. Try Chrome, Safari or a newer Firefox.");
        return api("?pk=register", { method: "POST", body: JSON.stringify({ id: c.id, challenge: o.challenge, clientDataJSON: toB64u(r.clientDataJSON), publicKey: toB64u(pub), name: name }) });
      });
    }).then(function () { pkMsg(m, "Done. Next time, tap \u201cSign in with fingerprint\u201d on the login screen.", 1); pkList(); })
      .catch(function (er) { pkMsg(m, er && er.name === "NotAllowedError" ? "Fingerprint was cancelled or timed out." : er && er.name === "InvalidStateError" ? "This device is already registered." : (er.message || "Could not enable fingerprint.")); })
      .then(function () { b.disabled = false; });
  });

  /* Tab bar: line icons, dimmed zero counts, and the active tab always scrolled into view */
  (function () {
    var I = {
      ovw: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
      today: '<rect x="3.5" y="4.5" width="17" height="16" rx="3"/><path d="M3.5 9.5h17M8 3v3M16 3v3"/><path d="m9 14.5 2 2 4-4"/>',
      orders: '<path d="M6 3h12l1 4H5z"/><path d="M5 7v13h14V7"/><path d="M9 11h6"/>',
      subs: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.8c1.8.7 3 2.4 3 5.2"/>',
      add: '<circle cx="10" cy="8" r="3.4"/><path d="M3.5 20c0-3.4 2.9-5.6 6.5-5.6"/><path d="M18 14v6M15 17h6"/>',
      mpay: '<rect x="2.5" y="6" width="19" height="13" rx="2.5"/><path d="M2.5 10.5h19M6.5 15h4"/>',
      gft: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
      rsl: '<path d="M4 9.5 5.5 4h13L20 9.5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5 12.5V20h14v-7.5"/><path d="M10 20v-4.5h4V20"/>',
      cust: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16c.6-1.5 1.8-2.2 3.2-2.2s2.6.7 3.2 2.2M14.5 10h4M14.5 13.5h3"/>',
      board: '<path d="M4 10v4a1 1 0 0 0 1 1h2l6 4V5L7 9H5a1 1 0 0 0-1 1z"/><path d="M17 9.5a3.5 3.5 0 0 1 0 5"/>',
      rev: '<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.8l-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z"/>',
      cpn: '<path d="M3 12V5a1 1 0 0 1 1-1h7l9 9-7 7z"/><circle cx="8" cy="8.5" r="1.3"/>',
      bal: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18"/><path d="M16 14.5h2"/>',
      rmd: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 19a2 2 0 0 0 4 0"/>',
      prod: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
      sheets: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 9v12"/>',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
      acctlog: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3"/>',
      vault: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><circle cx="12" cy="12" r="3"/><path d="M12 9v-1M12 16v1M9 12H8M16 12h1"/>',
      bin: '<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="M6 7l1 12.5a1 1 0 0 0 1 .9h8a1 1 0 0 0 1-.9L18 7"/><path d="M10 11v5M14 11v5"/>',
      act: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
      fwd: '<path d="m15 4 6 5.5-6 5.5"/><path d="M21 9.5H9a5 5 0 0 0-5 5V20"/>',
      sec: '<path d="M12 3 5 6v5.5c0 4.2 2.8 7.6 7 9.5 4.2-1.9 7-5.3 7-9.5V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>'
    }, bar = document.querySelector(".adm-tabs");
    if (!bar) return;
    bar.querySelectorAll(".adm-tab").forEach(function (b) { var d = I[b.dataset.t]; if (d) b.insertAdjacentHTML("afterbegin", '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"); });
    function fade() { var more = bar.scrollWidth - bar.clientWidth > 4; bar.classList.toggle("sc", more); bar.classList.toggle("s0", more && bar.scrollLeft < 6); bar.classList.toggle("s1", more && bar.scrollLeft > bar.scrollWidth - bar.clientWidth - 6); }
    function zeros() { bar.querySelectorAll(".adm-tab i").forEach(function (i) { i.classList.toggle("z", i.textContent.trim() === "0"); }); }
    bar.addEventListener("scroll", fade); window.addEventListener("resize", fade); fade(); zeros();
    new MutationObserver(zeros).observe(bar, { childList: true, subtree: true, characterData: true });
    bar.addEventListener("click", function (e) { var t = e.target.closest(".adm-tab"); if (t && t.scrollIntoView && bar.scrollWidth - bar.clientWidth > 4) t.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); });

    /* Phones: the strip of 20+ tabs is replaced by one button (current page) that opens a sheet with every section as a tile. */
    var side = document.querySelector(".adm-side"), sfoot = side && side.querySelector(".adm-sfoot");
    if (!side || !sfoot) return;
    var chev = '<svg class="cv" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    var trig = document.createElement("button"); trig.type = "button"; trig.className = "adm-nvb"; trig.setAttribute("aria-haspopup", "dialog"); trig.setAttribute("aria-expanded", "false");
    side.insertBefore(trig, sfoot);
    var sheet = document.createElement("div"); sheet.className = "adm-nvs"; sheet.hidden = true; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", "Admin sections");
    sheet.innerHTML = '<div class="adm-nvd"></div><div class="adm-nvp"><i class="adm-nvh"></i><div class="adm-nvc"></div></div>';
    document.body.appendChild(sheet);
    function tabName(b) { return [].map.call(b.childNodes, function (n) { return n.nodeType === 3 ? n.textContent : ""; }).join("").trim(); }
    function groupOf(b) { var g = b; while ((g = g.previousElementSibling)) if (g.classList.contains("adm-ng")) return g.textContent; return ""; }
    function esc2(x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function syncTrig() {
      var on = bar.querySelector('.adm-tab[aria-selected="true"]'); if (!on) return;
      var sv = on.querySelector("svg"), c = on.querySelector("i:not(.z)");
      trig.innerHTML = (sv ? '<span class="ic">' + sv.outerHTML + "</span>" : "") + '<span class="tx"><small>' + esc2(groupOf(on)) + "</small><b>" + esc2(tabName(on)) + "</b></span>" + (c ? "<em>" + esc2(c.textContent.trim()) + "</em>" : "") + chev;
    }
    function build() {
      var h = "", cur = "", open = false;
      [].forEach.call(bar.children, function (el) {
        if (el.classList.contains("adm-ng")) { if (open) h += "</div>"; h += '<p>' + esc2(el.textContent) + '</p><div class="adm-nvg">'; open = true; return; }
        if (!el.classList.contains("adm-tab")) return;
        var sv = el.querySelector("svg"), c = el.querySelector("i:not(.z)");
        h += '<button type="button" class="adm-nvt' + (el.getAttribute("aria-selected") === "true" ? " on" : "") + '" data-t="' + el.dataset.t + '">' + (sv ? sv.outerHTML : "") + "<b>" + esc2(tabName(el)) + "</b>" + (c ? "<em>" + esc2(c.textContent.trim()) + "</em>" : "") + "</button>";
      });
      if (open) h += "</div>";
      h += '<a class="adm-nvo" href="/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>Open site</a>';
      sheet.querySelector(".adm-nvc").innerHTML = h;
    }
    var back = null;
    function openM() { back = document.activeElement; build(); sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add("open"); document.documentElement.classList.add("adm-noscroll"); trig.setAttribute("aria-expanded", "true"); var o = sheet.querySelector(".adm-nvt.on"); if (o) { o.focus({ preventScroll: true }); o.scrollIntoView({ block: "center" }); } }
    function closeM(noFocus) { sheet.classList.remove("open"); document.documentElement.classList.remove("adm-noscroll"); trig.setAttribute("aria-expanded", "false"); setTimeout(function () { if (!sheet.classList.contains("open")) sheet.hidden = true; }, 260); if (!noFocus && back && back.focus) back.focus({ preventScroll: true }); }
    trig.addEventListener("click", openM);
    sheet.addEventListener("click", function (e) {
      if (e.target.classList.contains("adm-nvd")) { closeM(); return; }
      var b = e.target.closest(".adm-nvt"); if (!b) return;
      var t = bar.querySelector('.adm-tab[data-t="' + b.dataset.t + '"]'); closeM(true); if (t) t.click();
    });
    window.addEventListener("keydown", function (e) {
      if (!sheet.classList.contains("open")) return;
      if (e.key === "Escape") { closeM(); return; }
      if (e.key === "Tab") { var f = [].slice.call(sheet.querySelectorAll(".adm-nvt")), i = f.indexOf(document.activeElement); e.preventDefault(); f[e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i < 0 || i >= f.length - 1 ? 0 : i + 1)].focus(); }
    });
    window.matchMedia("(min-width:701px)").addEventListener("change", function (m) { if (m.matches && sheet.classList.contains("open")) { sheet.classList.remove("open"); sheet.hidden = true; document.documentElement.classList.remove("adm-noscroll"); trig.setAttribute("aria-expanded", "false"); } });
    sheet.addEventListener("touchmove", function (e) { var pn = sheet.querySelector(".adm-nvp"); if (!pn.contains(e.target) || pn.scrollHeight <= pn.clientHeight) e.preventDefault(); }, { passive: false });
    bar.querySelectorAll(".adm-tab").forEach(function (b) { b.addEventListener("click", function () { setTimeout(syncTrig, 0); }); });
    new MutationObserver(syncTrig).observe(bar, { childList: true, subtree: true, characterData: true });
    syncTrig();
  })();

  /* Buttons that press another button (no inline handlers, so the page can run under a strict Content-Security-Policy) */
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-clickid]"); if (b) { var t = document.getElementById(b.dataset.clickid); if (t) t.click(); } });
  /* Link every label to its field (tap the label to focus it; screen readers read it), including fields drawn later */
  (function () {
    var n = 0;
    function link(root) {
      (root.querySelectorAll ? root.querySelectorAll("label:not([for])") : []).forEach(function (l) {
        if (l.querySelector("input,select,textarea")) return;
        var c = l.nextElementSibling && l.nextElementSibling.matches("input,select,textarea") ? l.nextElementSibling : l.parentNode && l.parentNode.querySelector("input:not([type=hidden]),select,textarea");
        if (!c || (c.labels && c.labels.length)) return;
        if (!c.id) c.id = "af" + (++n); l.setAttribute("for", c.id);
      });
    }
    var t; function soon() { clearTimeout(t); t = setTimeout(function () { link(document); }, 120); }
    new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); link(document);
  })();
  /* Sign-in: show or hide the key */
  (function () { var b = $("#ake"), i = $("#ak"); if (!b || !i) return; b.addEventListener("click", function () { var show = i.type === "password"; i.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show"; b.setAttribute("aria-pressed", show); b.setAttribute("aria-label", show ? "Hide key" : "Show key"); }); })();
  /* Sign out after 30 minutes without use (the key is kept in this tab, so an open panel should not stay open forever) */
  (function () {
    var last = Date.now(), LIM = 30 * 60 * 1000;
    ["pointerdown", "keydown", "touchstart", "scroll"].forEach(function (ev) { window.addEventListener(ev, function () { last = Date.now(); }, { passive: true }); });
    function check() { if ((key || tok) && Date.now() - last > LIM) { try { sessionStorage.removeItem("sx_admin"); sessionStorage.removeItem("sx_tok"); } catch (x) {} location.reload(); } }
    setInterval(check, 60000); document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
  })();
  /* Console header: the open section's group, name and a line on what it holds. */
  (function () {
    function head(b) {
      var g = b, grp = ""; while ((g = g.previousElementSibling)) if (g.classList.contains("adm-ng")) { grp = g.textContent; break; }
      var name = [].map.call(b.childNodes, function (n) { return n.nodeType === 3 ? n.textContent : ""; }).join("").trim();
      if ($("#pgt")) { $("#pgt").textContent = name; $("#pgg").textContent = grp; $("#pgd").textContent = b.dataset.d || ""; }
      document.title = name + " \u00b7 StreamX admin";
      var pn = $("#panel"); if (pn) pn.dataset.pane = b.dataset.t;
      if (b.dataset.t === "today") todayPaint();
      if (b.dataset.t === "ovw") ovwLoad();
      if (b.dataset.t === "mpay") mpLoad();
    }
    document.querySelectorAll(".adm-tab").forEach(function (b) { b.addEventListener("click", function () { head(b); window.scrollTo({ top: 0 }); }); });
    var on = document.querySelector('.adm-tab[aria-selected="true"]'); if (on) head(on);
    var day = $("#pgday"); if (day) day.textContent = new Date().toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
    var so = $("#sideout"); if (so) so.addEventListener("click", function () { $("#pkout").click(); });
  })();

  /* Resellers: add / remove, the price list, and the reseller picker in Add user */
  var RSL = [], RP = [];
  function rsFill() {
    var sel = $("#rsel"), w = $("#rswrap"), cur = sel ? sel.value : "";
    if (sel) { sel.innerHTML = '<option value="">Choose a reseller</option>' + RSL.map(function (r) { return '<option value="' + esc(r.email) + '">' + esc((r.name || r.email) + " · " + r.email) + "</option>"; }).join(""); sel.value = cur; var nn = $("#rsnone"); if (nn) nn.hidden = !!RSL.length; }
    var pw = $("#rpwho"), pc = pw ? pw.value : ""; if (pw) { pw.innerHTML = '<option value="">All resellers (shared list)</option>' + RSL.map(function (r) { return '<option value="' + esc(r.email) + '">Only ' + esc(r.name || r.email) + "</option>"; }).join(""); pw.value = pc; }
    if ($("#tcrs")) $("#tcrs").textContent = RSL.length;
    var L = $("#rslist"); if (!L) return;
    L.innerHTML = RSL.length ? RSL.map(function (r, i) { return '<div class="adm-rhr" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between"><div><b>' + esc(r.name || r.email) + "</b> <small>" + esc(r.email) + (r.phone ? " · " + esc(r.phone) : "") + (r.wa_name ? " · WhatsApp: " + esc(r.wa_name) : "") + " · " + r.active + " active, " + r.total + ' sold</small></div><div class="adm-btns"><button class="ac-btn ac-sm ac-ghost" type="button" data-rsp="' + i + '">Their prices</button><button class="ac-btn ac-sm ac-ghost" type="button" data-rsx="' + i + '">Remove</button></div></div>'; }).join("") : '<p class="ac-note">No resellers yet. Add one above.</p>';
  }
  /* Gifts: bought by customers (public/gift page); claimed ones become the recipient's subscription */
  /* Submitted manual payments: check the Transaction ID in your wallet app, then Approve (delivers like an online payment) or Reject. */
  var MP = [], MPF = "", MPQ = "";
  function mpLoad() {
    var box = $("#mplist"); if (!box) return;
    api("?manualpay=1").then(function (d) {
      MP = d.rows || []; var c = $("#tc11"); if (c) { c.textContent = d.pending || 0; c.classList.toggle("zero", !d.pending); }
      mpDraw(); if (typeof todayPaint === "function") try { todayPaint(); } catch (e) {}
    }).catch(function () { box.innerHTML = '<p class="ac-note">Could not load payments.</p>'; });
  }
  function mpDup(r) {
    var d = r.dups; if (!d) return "";
    return '<div class="mp-dup' + (d.soft ? " soft" : "") + '" role="alert"><b>' + (d.soft ? "Same number used as reference before" : "Same Transaction ID as another payment") + "</b>" + d.list.map(function (o) {
      return "<span>Order " + esc(o.mtid) + " · " + esc(o.name || o.email || "") + " · ৳" + esc(o.total || "") + " · " + esc(o.status) + "</span>"; }).join("") + (d.soft ? "" : "<em>Do not approve this one unless it is a different payment.</em>") + "</div>";
  }
  /* Tabs (To check / Approved / Rejected / All), and the day's approved total per method to tally against the wallet apps. */
  function mpBar(cnt) {
    var t = $("#mptabs"); if (!t) return;
    var T = [["todo", "To check"], ["ok", "Approved"], ["no", "Rejected"], ["all", "All"]];
    t.innerHTML = T.map(function (x) { return '<button type="button" role="tab" class="mp-tab" data-mpf="' + x[0] + '" aria-selected="' + (MPF === x[0]) + '">' + x[1] + (cnt && cnt[x[0]] != null ? " <i>" + cnt[x[0]] + "</i>" : "") + "</button>"; }).join("");
    var td = $("#mptd"), dk = function (v) { return v ? new Date(new Date(v).getTime() + 6 * 3600000).toISOString().slice(0, 10) : ""; }, by = {}, n = 0;
    MP.forEach(function (r) { var m = r.manual || {}; if (m.status === "approved" && dk(m.decided_at) === today) { var k = m.method || "Other"; by[k] = (by[k] || 0) + (Number(m.total) || 0); n++; } });
    if (td) { var ks = Object.keys(by); td.hidden = !ks.length; td.innerHTML = ks.length ? "<b>Approved today</b> (" + n + (n === 1 ? " payment" : " payments") + "): " + ks.map(function (k) { return esc(k) + " \u09f3" + by[k].toLocaleString("en-US"); }).join(" \u00b7 ") : ""; }
  }
  /* How many months an amount looks like for one purchase, from what that plan has cost so far. */
  function mpSuggest(sb, amt) {
    var a = Number(amt) || 0, mo = parseFloat(sb.months) || 0, pr = Number(sb.price) || 0, pm = mo > 0 && pr > 0 ? pr / mo : 0;
    if (!(a > 0) || !(pm > 0)) return null;
    var ratio = a / pm, n = Math.round(ratio);
    if (n >= 1 && n <= 12 && Math.abs(ratio - n) <= 0.12 * n) return { n: n, hint: "Suggested " + n + " month" + (n > 1 ? "s" : "") + ": \u09f3" + a + " \u00f7 about \u09f3" + Math.round(pm) + " a month (what this plan cost before). Check it before you extend." };
    return { n: 0, hint: "\u09f3" + a + " does not match a whole number of months: this plan has cost about \u09f3" + Math.round(pm) + " a month. Pick the months yourself." };
  }
  /* The customer's purchases under a payment, so a verified payment can be turned into an extension without leaving the list. */
  function mpSubs(r, st) {
    var L = r.subs || []; if (!L.length) return '<div class="mp-subs"><small class="mp-sh">No purchases under this email yet.</small></div>';
    var txt = (((r.manual && r.manual.for) || "") + " " + (r.items || []).map(function (l) { return (l.name || "") + " " + (l.plan || ""); }).join(" ")).toLowerCase(), used = (r.manual && r.manual.used) || [];
    var mt = function (x) { return x.service && txt.indexOf(String(x.service).toLowerCase()) >= 0 ? 1 : 0; };
    L = L.slice().sort(function (a, b) { return mt(b) - mt(a) || (b.end_date > a.end_date ? 1 : b.end_date < a.end_date ? -1 : 0); });
    var rows = L.map(function (x) {
      var left = days(today, x.end_date), uz = used.filter(function (u) { return Number(u.sub) === Number(x.id); })[0], c = left < 0 ? "#ef4444" : left <= 7 ? "#f59e0b" : "#22c55e";
      return '<div class="mp-sub' + (left < 0 ? " off" : "") + '"><span><b>' + esc(x.service) + "</b>" + (x.plan ? " \u00b7 " + esc(x.plan) : "") + (x.unpaid ? ' <span class="adm-pill warn">Unpaid</span>' : "") + (mt(x) && st !== "rejected" ? ' <span class="adm-pill">Matches this payment</span>' : "") + '<br><small>Ends ' + esc(x.end_date || "") + ' \u00b7 <span style="color:' + c + '">' + (left < 0 ? "Expired " + (-left) + (left === -1 ? " day ago" : " days ago") : left === 0 ? "ends today" : left + (left === 1 ? " day left" : " days left")) + "</span></small></span>" + (st === "approved" ? (uz ? '<span class="adm-pill ok" title="Already extended from this payment">Extended' + (uz.months ? " +" + uz.months : "") + " \u2713</span>" : '<button class="ac-btn ac-sm" type="button" data-mpx="' + esc(r.mtid) + "|" + x.id + '">Extend</button>') : "") + "</div>";
    }).join("");
    return '<div class="mp-subs"><small class="mp-sh">Subscriptions of this customer' + (st === "pending" ? " \u00b7 approve the payment first, then you can extend here" : st === "approved" ? " \u00b7 payment verified, tap Extend" : "") + "</small>" + rows + "</div>";
  }
  function mpDraw() {
    var box = $("#mplist"); if (!box) return;
    if (!MP.length) { box.innerHTML = '<p class="ac-note">No submitted payments yet.</p>'; mpBar([]); return; }
    var stOf = function (r) { return (r.manual && r.manual.status) || "pending"; }, cnt = { todo: 0, ok: 0, no: 0, all: MP.length };
    MP.forEach(function (r) { var q = stOf(r); cnt[q === "pending" ? "todo" : q === "approved" ? "ok" : "no"]++; });
    if (!MPF) MPF = cnt.todo ? "todo" : "all";
    var qv = MPQ.trim().toLowerCase().replace(/\s+/g, ""), L = MP.filter(function (r) {
      var q = stOf(r); if (MPF === "todo" && q !== "pending" || MPF === "ok" && q !== "approved" || MPF === "no" && q !== "rejected") return false;
      if (!qv) return true; var m = r.manual || {};
      return [m.tx, m.txn, r.name, r.email, r.phone, r.mtid, m.by, m.for].join(" ").toLowerCase().replace(/\s+/g, "").indexOf(qv) >= 0;
    });
    mpBar(cnt);
    if (!L.length) { box.innerHTML = '<p class="ac-note">' + (qv ? "No payment matches that search." : MPF === "todo" ? "Nothing to check. All caught up." : "Nothing here.") + "</p>"; return; }
    box.innerHTML = L.map(function (r) {
      var m = r.manual || {}, st = m.status || "pending", lk = m.kind === "link", when = new Date(m.at || r.created_at).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
      var items = lk ? esc(m.for || "Payment link") : (r.items || []).map(function (l) { return esc((l.name || "") + (l.plan ? " · " + l.plan : "") + (l.q > 1 ? " ×" + l.q : "")); }).join("<br>");
      var pill = st === "pending" ? '<span class="adm-pill warn">To check</span>' : st === "approved" ? '<span class="adm-pill ok">Approved</span>' : '<span class="adm-pill">Rejected</span>';
      var ph = String(r.phone || "").replace(/[^0-9]/g, ""), wmsg = "Hi " + (r.name || "") + ", this is StreamX. About your payment (ref " + r.mtid + ", " + (m.method || "") + ", ID " + (m.tx || "") + "): ";
      var wa = ph ? '<a class="ac-btn ac-sm" target="_blank" rel="noopener" href="https://wa.me/' + ph + "?text=" + encodeURIComponent(wmsg) + '">WhatsApp customer</a>' : "";
      var act = st === "pending" ? '<button class="ac-btn ac-sm" data-mpok="' + esc(r.mtid) + '" type="button">Approve</button> <button class="ac-btn ac-sm ac-ghost" data-mpno="' + esc(r.mtid) + '" type="button">Reject</button> ' : "";
      var diff = m.amt && Number(m.amt) !== Number(m.total) ? '<span class="mp-diff">Customer typed ৳' + esc(m.amt) + ", order is ৳" + esc(m.total) + "</span>" : "";
      return '<div class="adm-rhr mp-card' + (r.dups && !r.dups.soft && st === "pending" ? " mp-flag" : "") + '"><div class="mp-top"><b>৳' + esc(m.total || "") + " · " + esc(m.method || "") + "</b> " + pill + (lk ? ' <span class="adm-pill">Payment link</span>' : "") + '</div><div class="mp-tx" title="Transaction ID"><span>Transaction ID</span><b>' + esc(m.tx || "") + "</b></div>" + mpDup(r) + diff + "<small>Sender " + esc(m.by || "") + " · " + esc(when) + " · ref " + esc(r.mtid) + "</small><br><small>" + esc(r.name || "") + " · " + esc(r.email || "") + " · " + esc(r.phone || "") + (r.coupon ? " · coupon " + esc(r.coupon) : "") + "</small><br><small>" + items + (m.note ? "<br>Note: " + esc(m.note) : "") + '</small>' + mpSubs(r, st) + '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">' + act + wa + "</div></div>";
    }).join("");
  }
  if ($("#mpq")) $("#mpq").addEventListener("input", function () { MPQ = this.value; mpDraw(); });
  var mpd = $("#mpdlg"), mpCur = null;
  function mpOpen(kind, id) {
    var r = MP.filter(function (x) { return x.mtid === id; })[0]; if (!r || !mpd) return; var m = r.manual || {};
    mpCur = { kind: kind, id: id };
    $("#mpd-t").textContent = kind === "approve" ? "Approve this payment?" : "Reject this payment?";
    $("#mpd-s").textContent = " ৳" + (m.total || "") + " · " + (m.method || "") + " · " + (m.tx || "");
    var w = $("#mpd-w"); w.hidden = !(r.dups && kind === "approve"); w.innerHTML = r.dups ? mpDup(r) : "";
    $("#mpd-p").textContent = kind === "approve" ? "Only approve after you saw this Transaction ID and the amount in your wallet or bank app." + (m.kind === "link" ? " It will be marked as received. Nothing is delivered automatically, so add the subscription yourself." : " The customer's plan is activated right away.") : "The order stays unpaid. Nothing is delivered.";
    $("#mpd-nw").style.display = kind === "approve" ? "none" : ""; $("#mpd-tl").style.display = kind === "approve" ? "none" : "flex"; $("#mpd-n").value = "";
    var g = $("#mpdgo"); g.textContent = kind === "approve" ? (r.dups && !r.dups.soft ? "Approve anyway" : "Approve and deliver") : "Reject payment"; g.disabled = false;
    if (!mpd.open) mpd.showModal();
  }
  if (mpd) {
    $("#mpdx").addEventListener("click", function () { mpd.close(); }); $("#mpdno").addEventListener("click", function () { mpd.close(); });
    $("#mpdgo").addEventListener("click", function () {
      if (!mpCur) return; var g = this, body = mpCur.kind === "approve" ? { action: "approve" } : { action: "reject", note: $("#mpd-n").value.trim(), tell: $("#mpd-c").checked };
      g.disabled = true;
      api("?manualpay=" + encodeURIComponent(mpCur.id), { method: "PATCH", body: JSON.stringify(body) }).then(function (j) {
        mpd.close();
        if (body.action === "approve") {
          var rr = MP.filter(function (x) { return x.mtid === mpCur.id; })[0], lk = rr && rr.manual && rr.manual.kind === "link";
          if (j.subs > 0) toast("Approved. " + j.subs + " subscription" + (j.subs === 1 ? "" : "s") + " created.");
          else if (lk) toast("Approved and marked as received.");
          else toast("Approved, but no subscription was created. Check Orders and add it by hand.", 1);
        }
        else toast("Rejected.");
        mpLoad(); orders();
      }).catch(function (er) { g.disabled = false; toast(er.message || "Could not save.", 1); });
    });
  }
  document.addEventListener("click", function (e) {
    var tf = e.target.closest("[data-mpf]");
    if (tf) { MPF = tf.dataset.mpf; mpDraw(); return; }
    var mx = e.target.closest("[data-mpx]");
    if (mx) {
      var pr = mx.dataset.mpx.split("|"), rr = MP.filter(function (y) { return y.mtid === pr[0]; })[0], sb0 = rr && (rr.subs || []).filter(function (y) { return String(y.id) === pr[1]; })[0];
      if (rr && sb0) {
        mx.disabled = true;   /* the list may be out of date (the customer may have renewed since): always extend from the current row */
        api("?q=" + encodeURIComponent(sb0.email)).then(function (d) {
          var sb = (d.rows || []).filter(function (y) { return String(y.id) === pr[1]; })[0];
          if (!sb) throw new Error("not found");
          var mm = rr.manual || {}, pmn = PAYM.filter(function (n) { return n.toLowerCase() === String(mm.method || "").toLowerCase(); })[0] || "";
          /* the payment itself is already in the books (approved orders count as revenue), so "Amount received" stays empty: filling it would count the money twice */
          xOpen(sb, { pm: pmn, tx: mm.tx || "" }); $("#xch").value = "Website"; mpX = { id: rr.mtid, sub: sb.id, amt: Number(mm.total) || 0 };
          var sg = mpSuggest(sb, mm.total), note = "\u09f3" + (mm.total || 0) + " is already counted from this payment, so Amount received is left empty (filling it would count it twice).";
          if (sg && sg.n) { $("#xmo").value = String(sg.n); xPrev(); }
          $("#xhint").textContent = (sg ? sg.hint + " " : "") + note; $("#xhint").hidden = false;
        }).catch(function () { toast("Could not load the latest details. Please try again.", 1); }).then(function () { mx.disabled = false; });
      }
      return;
    }
    var ok = e.target.closest("[data-mpok]"), no = e.target.closest("[data-mpno]");
    if (ok) mpOpen("approve", ok.dataset.mpok); else if (no) mpOpen("reject", no.dataset.mpno);
  });
  document.querySelectorAll('.adm-tab[data-t="mpay"]').forEach(function (b) { b.addEventListener("click", mpLoad); });
  function gfLoad() {
    var box = $("#gftlist"); if (!box) return;
    api("?gifts=1").then(function (d) {
      var g = d.rows || [];
      if (!g.length) { box.innerHTML = '<p class="ac-note">No gifts yet.</p>'; return; }
      box.innerHTML = g.map(function (r) {
        var st = r.status === "claimed" ? "Claimed by " + esc(r.claimed_by) : r.status === "ready" ? (r.send_on ? "Opens " + esc(r.send_on) : "Waiting to be claimed") : esc(r.status);
        return '<div class="adm-rhr"><b>' + esc(r.service) + " · " + esc(r.plan) + '</b><br><small>From ' + esc(r.buyer_name || r.buyer_email) + " (" + esc(r.buyer_email) + ")" + (r.to_name ? " to " + esc(r.to_name) : "") + " · " + esc(r.occasion) + " · ৳" + esc(r.price) + " · " + st + " · " + esc(String(r.created_at).slice(0, 10)) + "</small></div>";
      }).join("");
    }).catch(function () { box.innerHTML = '<p class="ac-note">Could not load gifts.</p>'; });
  }
  document.querySelectorAll('.adm-tab[data-t="gft"]').forEach(function (b) { b.addEventListener("click", gfLoad); });
  function rsLoad() { return api("?resellers=1").then(function (d) { if (d.needSql) { var m = $("#rsm"); if (m) { m.className = "ac-msg"; m.textContent = "Run the latest SQL in Supabase first (Resellers block)."; } } RSL = d.rows || []; rsFill(); }).catch(function () {}); }
  function rpPaint() {
    var q = ($("#rpq").value || "").toLowerCase(), who = $("#rpwho").value, last = "";
    $("#rprows").innerHTML = RP.map(function (r, i) {
      if (q && r.service.toLowerCase().indexOf(q) < 0) return "";
      var ph = r.fallback ? "shared ৳" + r.fallback : "";
      return "<tr><td>" + (r.service === last ? "" : esc(r.service)) + "</td><td>" + esc(r.plan) + "</td><td>৳" + Number(r.catalog).toLocaleString("en-US") + '</td><td><input class="ac-in" data-rp="' + i + '" inputmode="decimal" style="max-width:120px" placeholder="' + esc(ph) + '" value="' + (r.price == null ? "" : esc(r.price)) + '"></td></tr>';
    }).join("");
    $("#rphint").textContent = who ? "Prices only for this reseller. A blank box uses the shared list (shown grey), then the normal price." : '"All resellers" is the shared list. Pick one reseller to give that reseller their own price for a plan.';
  }
  function rpLoad() { api("?resellers=prices&email=" + encodeURIComponent($("#rpwho").value)).then(function (d) { RP = (d.rows || []).map(function (r) { r.orig = r.price; return r; }); rpPaint(); }).catch(function (er) { $("#rpm").className = "ac-msg"; $("#rpm").textContent = er.message; }); }
  document.querySelectorAll('.adm-tab[data-t="rsl"]').forEach(function (b) { b.addEventListener("click", function () { rsLoad().then(rpLoad); }); });
  if ($("#rsf")) {
    $("#rsf").addEventListener("submit", function (e) {
      e.preventDefault(); var f = e.target, m = $("#rsm");
      api("?resellers=add", { method: "POST", body: JSON.stringify({ email: f.email.value, name: f.name.value, phone: f.phone.value, wa_name: f.wa.value }) })
        .then(function () { m.className = "ac-msg ok"; m.textContent = "Reseller added."; f.reset(); return rsLoad(); })
        .catch(function (er) { m.className = "ac-msg"; m.textContent = er.message; });
    });
    $("#rslist").addEventListener("click", function (e) {
      var p = e.target.closest("[data-rsp]"), x = e.target.closest("[data-rsx]");
      if (p) { $("#rpwho").value = RSL[+p.dataset.rsp].email; rpLoad(); $("#rpwho").scrollIntoView({ block: "center", behavior: "smooth" }); }
      if (x) { var r = RSL[+x.dataset.rsx]; if (!window.confirm("Remove " + (r.name || r.email) + " as a reseller? Their subscriptions stay, they just stop being resold.")) return; api("?resellers=remove", { method: "POST", body: JSON.stringify({ email: r.email }) }).then(function () { toast("Reseller removed."); rsLoad(); }).catch(function (er) { toast(er.message, true); }); }
    });
    $("#rpwho").addEventListener("change", rpLoad); $("#rpq").addEventListener("input", rpPaint);
    $("#rprows").addEventListener("input", function (e) { var t = e.target.closest("[data-rp]"); if (t) RP[+t.dataset.rp].price = t.value.trim() === "" ? null : t.value; });
    $("#rpsave").addEventListener("click", function () {
      var m = $("#rpm"), b = this; b.disabled = true;
      api("?resellers=prices", { method: "POST", body: JSON.stringify({ email: $("#rpwho").value, rows: RP.filter(function (r) { return String(r.price == null ? "" : r.price) !== String(r.orig == null ? "" : r.orig); }).map(function (r) { return { service: r.service, plan: r.plan, price: r.price }; }) }) })
        .then(function (d) { b.disabled = false; m.className = "ac-msg ok"; m.textContent = "Saved: " + d.saved + " price" + (d.saved === 1 ? "" : "s") + " set" + (d.cleared ? ", " + d.cleared + " cleared" : "") + "."; rpLoad(); })
        .catch(function (er) { b.disabled = false; m.className = "ac-msg"; m.textContent = er.message; });
    });
  }
  /* Add user: pick a reseller -> their email, and the price from their list */
  if ($("#rsel")) {
    $("#ctype").addEventListener("click", function (e) {
      var b = e.target.closest("[data-ct]"); if (!b) return; var rs = b.dataset.ct === "reseller";
      [].forEach.call(this.querySelectorAll("[data-ct]"), function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
      $("#rswrap").hidden = !rs;
      /* A reseller reaches you on the reseller WhatsApp line: preset "Sold through" (only when it is empty or already the other client type's default) */
      var ch = $("#af").channel; if (ch) { if (rs && !ch.value) ch.value = "Reseller WhatsApp"; else if (!rs && ch.value === "Reseller WhatsApp") ch.value = ""; }
      if (!rs && $("#rsel").value) { $("#rsel").value = ""; $("#rsel").dispatchEvent(new Event("change")); }
    });
    $("#af").price.addEventListener("input", function () { this.dataset.man = "1"; });
    $("#rsel").addEventListener("change", function () {
      var em = this.value, f = $("#af"); f.price.dataset.man = "";
      if (!em) { RSMAP = null; paintHint(); return; }
      f.email.value = em; var r = RSL.filter(function (x) { return x.email === em; })[0]; if (r && !f.phone.value) f.phone.value = r.phone || "";
      api("?resellers=map&email=" + encodeURIComponent(em)).then(function (d) { RSMAP = d.map || {}; paintHint(); }).catch(function () { RSMAP = {}; paintHint(); });
    });
    ["#svc", "#pln", "#mon"].forEach(function (id) { $(id).addEventListener("change", function () { if ($("#rsel").value) { $("#af").price.dataset.man = ""; } }); });
    document.querySelectorAll('.adm-tab[data-t="add"]').forEach(function (b) { b.addEventListener("click", rsLoad); });
    if (key || tok) rsLoad();
  }
  if (key || tok) list();
})();

/* Every field gets an accessible name: placeholder, or the nearest label text above it */
(function () { try { document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]),select,textarea").forEach(function (e) {
  if ((e.labels && e.labels.length) || e.getAttribute("aria-label") || e.title) return;
  var t = e.getAttribute("placeholder") || ""; if (!t) { var p = e.previousElementSibling, h = 0; while (p && h++ < 3 && !t) { if (/^(LABEL|DIV|B|SPAN)$/.test(p.tagName) && p.textContent.trim().length < 60) t = p.textContent.trim(); p = p.previousElementSibling; } }
  e.setAttribute("aria-label", t || e.name || e.id || "Field"); }); } catch (e) { /* labels are an extra */ } })();
