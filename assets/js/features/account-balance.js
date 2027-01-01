/* My account → Balance: store credit. Shows the balance and history, and lets the customer add balance
   online (EPS, credited automatically) or by sending a payment and entering the Transaction ID (approved by StreamX).
   The tab stays hidden until the balance feature is switched on (SQL block "Balance" in supabase/schema.sql). */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var sxPn = function (s) { return String(s == null ? "" : s).replace(/(Student )?\bPack ([1-4])\b/g, function (m, a, n) { return a ? m : "Student Pack " + n; }); };   /* display only; plan keys stay "Pack 1".."Pack 4" */
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var tk = function (n) { return "৳" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 }); };
  var tok = function () { try { return localStorage.getItem("sx_session") || ""; } catch (e) { return ""; } };
  var H = function () { return { "Content-Type": "application/json", Authorization: "Bearer " + tok() }; };
  var N1 = "01309009329", N3 = "01956476739";
  var WAYS = [["bkash", "bKash", "#e2136e", N1, "Send Money"], ["nagad", "Nagad", "#f6602b", N3, "Send Money"], ["rocket", "Rocket", "#8c3494", N3, "Send Money"], ["upay", "Upay", "#f5b800", N3, "Send Money"], ["tap", "Tap", "#2e9b4f", N3, "Send Money or Cash In"]];
  var KIND = { topup: "Balance added", spend: "Paid an order", refund: "Refunded", adjust: "Adjusted by StreamX", cashback: "On-time renewal bonus", reward: "Reward", "gift-out": "Gift sent", "gift-in": "Gift received" };
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function addM(iso, n) { var a = String(iso).split("-").map(Number), t = new Date(Date.UTC(a[0], a[1] - 1 + n, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); t.setUTCDate(Math.min(a[2], last)); return t.toISOString().slice(0, 10); }
  function fd(iso) { var a = String(iso).split("-"); return +a[2] + " " + MON[+a[1] - 1] + " " + a[0]; }
  var state = { balance: 0, mode: "online", way: "bkash" };

  /* Balance in the account header card: hidden by default (dots), the eye reveals it with a short count-up. The choice is remembered. */
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, shown = false, cuT = 0;
  try { shown = localStorage.getItem("sx_balshow") === "1"; } catch (e) {}
  function paintChip(animate) {
    var v = $("#acBalV"), eye = $("#acBalEye"); if (!v || !eye) return;
    eye.setAttribute("aria-pressed", shown ? "true" : "false"); eye.setAttribute("aria-label", shown ? "Hide balance" : "Show balance"); eye.classList.toggle("on", shown);
    var hn = $("#acBalH"); if (hn) hn.hidden = !(shown && (state.balance || 0) === 0);
    cancelAnimationFrame(cuT);
    if (!shown) { v.classList.add("mask"); setTimeout(function () { if (!shown) v.textContent = "৳ ••••"; }, reduce || !animate ? 0 : 180); return; }
    var to = state.balance || 0;
    if (reduce || !animate || to === 0) { v.textContent = tk(to); v.classList.remove("mask"); return; }
    var t0 = performance.now(), dur = Math.min(900, 400 + to / 8);
    v.classList.remove("mask");
    (function step(t) { var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); v.textContent = tk(Math.round(to * e)); if (k < 1) cuT = requestAnimationFrame(step); })(t0);
  }
  function chip() {
    var bar = $("#acBal"); if (!bar) return;
    var first = bar.hidden; bar.hidden = false;
    if (first) { bar.classList.add("in"); }
    paintChip(first);
  }
  function load() {
    if (!tok()) return;
    fetch("/api/account?a=wallet", { headers: H(), cache: "no-store" }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (o) {
      if (!o.ok || o.j.enabled === false) return;
      var t = $("#tabBal"); if (t) t.hidden = false; document.documentElement.classList.add("has-bal");
      state.balance = o.j.balance || 0; var ba = $("#blAmt"); if (ba) ba.textContent = tk(state.balance);
      chip(); if (gf.step !== "review" && !gf.busy) gift();
      try { localStorage.setItem("sx_bal", String(state.balance)); } catch (e) {}
      $("#blHist").innerHTML = (o.j.ledger || []).length ? o.j.ledger.map(function (r) {
        return '<div class="ac-card bl-row"><div><b>' + esc(KIND[r.kind] || "Balance") + "</b><small>" + esc(r.note || "") + (r.note ? " · " : "") + esc(String(r.created_at).slice(0, 10)) + '</small></div><span class="' + (r.amount < 0 ? "bl-out" : "bl-in") + '">' + (r.amount < 0 ? "−" : "+") + tk(Math.abs(r.amount)) + "</span></div>";
      }).join("") : '<div class="ac-card ac-empty">No balance activity yet.</div>';
      var rn = o.j.renewals, ab = $("#blAuto");
      if (ab) ab.innerHTML = rn && rn.length ? '<div class="ac-card bl-auto"><h3 class="bl-h">Auto-renew</h3><p class="ac-note" style="margin:0 0 6px">Keep a plan running without doing anything. On its last day we renew it from your balance, if the balance covers the price. If it does not, nothing is charged and we email you. Turn it on only when your balance covers the renewal. Every on-time renewal also gives you 2% cashback.</p>' + rn.map(function (r) {
        return '<div class="bl-ar"><div><b>' + esc(r.service) + "</b><small>" + esc(sxPn(r.plan)) + " · ends " + fd(r.end) + (r.locked ? " · prepaid, already paid" : " · renews for " + tk(r.price)) + '</small></div>' +
          (r.locked ? '<span class="bl-lock">Prepaid</span>' : '<button type="button" class="bl-sw' + (r.on ? " on" : "") + '" role="switch" aria-checked="' + (r.on ? "true" : "false") + '" data-ar="' + r.id + '" data-on="' + (r.on ? "1" : "0") + '" aria-label="Auto-renew ' + esc(r.service) + '"><i></i></button>') + "</div>";
      }).join("") + '<p class="ac-msg" id="blArM" role="alert"></p></div>' : '<div class="ac-card bl-auto"><h3 class="bl-h">Auto-renew</h3><p class="ac-note" style="margin:0">Active plans appear here so you can switch on auto-renew from your balance.</p></div>';
      var pp = o.j.prepaid || [], box = $("#blPre");
      if (box) box.innerHTML = pp.map(function (x) {
        var rows = "", i;
        for (i = 0; i < x.months; i++) rows += "<li><span>Month " + (i + 1) + "</span><em>" + fd(addM(x.start, i)) + " – " + fd(addM(x.start, i + 1)) + "</em><b>" + tk(x.per) + "</b></li>";
        return '<div class="ac-card bl-pre"><div class="bl-pt"><span class="bl-badge">Prepaid</span><b>' + esc(x.service) + " · " + esc(sxPn(x.plan)) + "</b></div>" +
          '<div class="bl-pe"><small>Expected expiry</small><b>' + fd(x.end) + "</b></div>" +
          '<p class="ac-note" style="margin:0 0 10px">You paid ' + tk(x.total) + " for " + x.months + " month" + (x.months > 1 ? "s" : "") + ' up front. Every month is already paid, so there is nothing to switch off and no extra charge. We will remind you before it ends.</p>' +
          '<ul class="bl-sch">' + rows + "</ul></div>";
      }).join("");
      var pend = (o.j.requests || []).filter(function (r) { return r.status === "pending"; });
      $("#blReq").innerHTML = pend.map(function (r) { return '<div class="ac-card bl-wait"><b>Waiting for approval</b><small>' + tk(r.amount) + " via " + esc(r.method) + ". We check each payment, usually within a few hours. Your balance updates as soon as we approve it.</small></div>"; }).join("");
      if (location.hash === "#balance-added") { var f = $("#blForm"); if (f) f.hidden = true; }
    }).catch(function () {});
  }

  function form() {
    var f = $("#blForm"), way = WAYS.filter(function (w) { return w[0] === state.way; })[0];
    var ph = ""; try { ph = localStorage.getItem("sx_tp") || ""; } catch (e) {}
    f.innerHTML = '<h3 class="bl-h">Add balance</h3>' +
      '<label class="bl-l">Amount (৳)</label><div class="bl-chips">' + [100, 200, 500, 1000].map(function (n) { return '<button type="button" class="bl-chip" data-amt="' + n + '">' + tk(n) + "</button>"; }).join("") + "</div>" +
      '<input class="ac-in" id="blA" type="number" inputmode="numeric" min="50" max="20000" placeholder="Other amount, from ৳50">' +
      '<div class="bl-seg" role="tablist"><button type="button" data-mode="online" class="' + (state.mode === "online" ? "on" : "") + '">Pay online</button><button type="button" data-mode="manual" class="' + (state.mode === "manual" ? "on" : "") + '">Send manually</button></div>' +
      (state.mode === "online"
        ? '<p class="ac-note">Pay with a card, bKash, Nagad or Rocket on the secure payment page. Your balance is added right away.</p><label class="bl-l">Your mobile number</label><input class="ac-in" id="blP" type="tel" inputmode="tel" autocomplete="tel" placeholder="01XXXXXXXXX" value="' + esc(ph) + '"><p class="ac-msg" id="blM" role="alert"></p><button class="ac-btn ac-full" id="blGo" type="button">Continue to payment</button>'
        : '<p class="ac-note">1) Send the amount to our number. 2) Enter the Transaction ID below. We approve it after checking, usually within a few hours.</p>' +
          '<div class="bl-ways">' + WAYS.map(function (w) { return '<button type="button" class="bl-way' + (w[0] === state.way ? " on" : "") + '" data-way="' + w[0] + '" style="--c:' + w[2] + '">' + w[1] + "</button>"; }).join("") + "</div>" +
          '<div class="bl-num"><span>' + esc(way[1]) + " · " + esc(way[4]) + '</span><b>' + way[3] + '</b><button type="button" class="ac-btn ac-ghost ac-sm" data-cp="' + way[3] + '">Copy</button></div>' +
          '<label class="bl-l">Transaction ID</label><input class="ac-in" id="blT" maxlength="20" autocomplete="off" autocapitalize="characters" placeholder="e.g. 9A7B6C5D4E">' +
          '<label class="bl-l">Number you paid from</label><input class="ac-in" id="blF" type="tel" inputmode="tel" autocomplete="off" placeholder="01XXXXXXXXX">' +
          '<p class="ac-msg" id="blM" role="alert"></p><button class="ac-btn ac-full" id="blSend" type="button">I have paid, send for approval</button>');
  }
  /* Send balance as a gift: details -> review (who it is) -> sent. The server re-checks everything. */
  var gf = { step: "form", open: false, to: "", amt: 0, note: "", msg: "", bad: false, who: null, busy: false };
  function gift() {
    var b = $("#blGift"); if (!b) return;
    var inner;
    if (gf.step === "done") inner = '<div class="bg-done"><span class="bg-ok" aria-hidden="true">\u2713</span><b>Gift sent</b><p>' + tk(gf.amt) + ' is on its way to ' + esc(gf.who.name) + ' (' + esc(gf.who.email) + '). We emailed you both.</p><button type="button" class="ac-btn ac-ghost ac-sm" data-gf="again">Send another</button></div>';
    else if (gf.step === "review") inner = '<div class="bg-rev"><small>You are sending</small><b>' + tk(gf.amt) + '</b><span>to ' + esc(gf.who.name) + ' \u00b7 ' + esc(gf.who.email) + '</span>' + (gf.note ? '<em>&ldquo;' + esc(gf.note) + '&rdquo;</em>' : "") + '<p class="ac-note" style="margin:10px 0 0">Gifts are final. The amount leaves your balance now (' + tk(state.balance) + ').</p></div><p class="ac-msg ' + (gf.bad ? "err" : "") + '" role="alert">' + esc(gf.msg) + '</p><div class="bg-btns"><button type="button" class="ac-btn ac-ghost" data-gf="back">Back</button><button type="button" class="ac-btn" data-gf="send"' + (gf.busy ? " disabled" : "") + '>' + (gf.busy ? "Sending\u2026" : "Send " + tk(gf.amt)) + '</button></div>';
    else inner = '<div class="bg-f"><div class="bg-c"><label class="bl-l" for="bgTo">Their email</label><input class="ac-in" id="bgTo" type="email" inputmode="email" autocomplete="off" placeholder="friend@example.com" maxlength="100" value="' + esc(gf.to) + '"></div>' +
      '<div class="bg-c"><label class="bl-l" for="bgN">Message <small>(optional)</small></label><input class="ac-in" id="bgN" maxlength="80" placeholder="Happy birthday!" value="' + esc(gf.note) + '"></div>' +
      '<div class="bg-c bg-wide"><label class="bl-l" for="bgA">Amount (\u09f3)</label><div class="bg-amt"><div class="bl-chips">' + [100, 200, 500, 1000].map(function (n) { return '<button type="button" class="bl-chip' + (gf.amt === n ? " on" : "") + '" data-gamt="' + n + '">' + tk(n) + '</button>'; }).join("") + '</div>' +
      '<input class="ac-in" id="bgA" type="number" inputmode="numeric" min="20" max="5000" placeholder="Other amount, \u09f320 to \u09f35,000" value="' + (gf.amt && [100, 200, 500, 1000].indexOf(gf.amt) < 0 ? gf.amt : "") + '"></div></div></div>' +
      '<p class="ac-msg ' + (gf.bad ? "err" : "") + '" role="alert">' + esc(gf.msg) + '</p><button type="button" class="ac-btn bg-go" data-gf="review"' + (gf.busy ? " disabled" : "") + '>' + (gf.busy ? "Checking\u2026" : "Continue") + '</button>';
    var open = gf.open || gf.step !== "form";
    b.innerHTML = '<div class="ac-card bl-gift' + (open ? " open" : "") + '"><button type="button" class="bg-head" data-gf="toggle" aria-expanded="' + open + '"><span class="bg-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7M7.5 8a2.5 2.5 0 1 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 1 1 0 5"/></svg></span><span class="bg-ht"><b>Send balance as a gift</b><small>Give store credit to a friend or family member</small></span><svg class="bg-ch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>' +
      (open ? '<div class="bg-body"><div class="bg-main"><p class="ac-note bg-lead">They can use it for any plan or renewal. Your balance: <b>' + tk(state.balance) + '</b>.</p>' + inner + '</div><a class="bg-sub" href="/gift/"><span aria-hidden="true">\ud83c\udf81</span><span>Want to gift a subscription instead?<small>Pick a plan and send a private link. They claim it in their own account.</small></span><span aria-hidden="true">\u2192</span></a></div>' : "") + '</div>';
  }
  function gpost(preview) {
    gf.busy = true; gf.msg = ""; gift();
    return fetch("/api/account?a=sendbal", { method: "POST", headers: H(), body: JSON.stringify({ to: gf.to, amount: gf.amt, note: gf.note, preview: preview || undefined }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .catch(function () { return { ok: false, j: { error: "Could not reach the server. Please try again." } }; })
      .then(function (o) { gf.busy = false; return o; });
  }
  function msg(t, ok) { var m = $("#blM"); if (m) { m.textContent = t; m.className = "ac-msg" + (ok ? " ok" : " err"); } }
  var amt = function () { var v = parseInt(($("#blA") || {}).value, 10); return v > 0 ? v : 0; };

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("#acBalEye")) { shown = !shown; try { localStorage.setItem("sx_balshow", shown ? "1" : "0"); } catch (x) {} paintChip(true); return; }
    if (t.closest("#acBalGo")) { if (window.spTopup) { window.spTopup(); return; } var tb = document.querySelector('#tabs [data-tab="bal"]'); if (tb) tb.click(); setTimeout(function () { var f = $("#blForm"), ad = $("#blAdd"); if (f && f.hidden && ad) ad.click(); }, 60); return; }
    if (t.closest("#blAdd") && window.spTopup) { window.spTopup(); return; }
    if (t.closest("#blAdd")) { var f = $("#blForm"); if (f.hidden) { form(); f.hidden = false; f.scrollIntoView({ behavior: "smooth", block: "nearest" }); } else f.hidden = true; return; }
    var ga = t.closest("[data-gamt]"); if (ga) { var tv = $("#bgTo"); if (tv) gf.to = tv.value; var nv = $("#bgN"); if (nv) gf.note = nv.value; gf.amt = +ga.dataset.gamt; gf.msg = ""; gift(); return; }
    var gb = t.closest("[data-gf]");
    if (gb) {
      var act = gb.dataset.gf;
      if (act === "again") { gf = { step: "form", open: true, to: "", amt: 0, note: "", msg: "", bad: false, who: null, busy: false }; gift(); return; }
      if (act === "toggle") { if (gf.step === "form") { gf.open = !gf.open; gift(); } return; }
      if (act === "back") { gf.step = "form"; gf.msg = ""; gift(); return; }
      if (act === "review") {
        gf.to = ($("#bgTo").value || "").trim(); gf.note = ($("#bgN").value || "").trim(); var oa = parseInt(($("#bgA").value || ""), 10); if (oa > 0) gf.amt = oa;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(gf.to)) { gf.msg = "Enter their email address."; gf.bad = true; gift(); return; }
        if (!(gf.amt >= 20 && gf.amt <= 5000)) { gf.msg = "Choose an amount between \u09f320 and \u09f35,000."; gf.bad = true; gift(); return; }
        if (gf.amt > state.balance) { gf.msg = "Your balance is " + tk(state.balance) + ". Add balance first, or choose a smaller amount."; gf.bad = true; gift(); return; }
        gpost(true).then(function (o) { if (o.ok) { gf.who = o.j.to; gf.step = "review"; gf.bad = false; gf.msg = ""; } else { gf.msg = o.j.error || "Could not check that email."; gf.bad = true; } gift(); }); return;
      }
      if (act === "send" && !gf.busy) { gpost(false).then(function (o) { if (o.ok) { gf.step = "done"; gf.who = o.j.to; if (o.j.balance != null) state.balance = o.j.balance; load(); } else { gf.msg = o.j.error || "The gift could not be sent."; gf.bad = true; } gift(); }); return; }
    }
    var c = t.closest(".bl-chip"); if (c) { $("#blA").value = c.dataset.amt; document.querySelectorAll(".bl-chip").forEach(function (x) { x.classList.toggle("on", x === c); }); return; }
    var m = t.closest("[data-mode]"); if (m && m.closest("#blForm")) { var keep = $("#blA") ? $("#blA").value : ""; state.mode = m.dataset.mode; form(); $("#blA").value = keep; return; }
    var w = t.closest("[data-way]"); if (w) { var k = $("#blA").value; state.way = w.dataset.way; form(); $("#blA").value = k; return; }
    var cp = t.closest("#blForm [data-cp]"); if (cp) { try { navigator.clipboard.writeText(cp.dataset.cp); cp.textContent = "Copied"; setTimeout(function () { cp.textContent = "Copy"; }, 1400); } catch (x) {} return; }
    var sw = t.closest("[data-ar]");
    if (sw) {
      var turnOn = sw.dataset.on !== "1", arm = $("#blArM"); sw.disabled = true; if (arm) { arm.textContent = ""; arm.className = "ac-msg"; }
      fetch("/api/account?a=autorenew", { method: "POST", headers: H(), body: JSON.stringify({ id: sw.dataset.ar, on: turnOn }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (o) { sw.disabled = false; if (o.ok) { load(); } else if (arm) { arm.textContent = o.j.error || "Could not change auto-renew."; arm.className = "ac-msg err"; } })
        .catch(function () { sw.disabled = false; if (arm) { arm.textContent = "Could not reach the server."; arm.className = "ac-msg err"; } });
      return;
    }
    if (t.closest("#blGo")) {
      var a = amt(); if (a < 50 || a > 20000) return msg("Enter an amount between ৳50 and ৳20,000.");
      var p = $("#blP").value.replace(/[\s\-()]/g, ""); if (!/^(?:(?:\+?88)?01[3-9]\d{8}|\+[1-9]\d{7,14})$/.test(p)) return msg("Enter your mobile number (01XXXXXXXXX).");
      try { localStorage.setItem("sx_tp", p); } catch (x) {}
      var nm = ""; try { nm = (JSON.parse(localStorage.getItem("sx_me") || "{}").n || ""); } catch (x) {}
      var b = t.closest("#blGo"); b.disabled = true; b.textContent = "Opening payment…";
      fetch("/api/checkout", { method: "POST", headers: H(), body: JSON.stringify({ topup: a, name: nm || "StreamX customer", phone: p }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (o) { if (o.ok && o.j.redirectUrl) { location.href = o.j.redirectUrl; return; } b.disabled = false; b.textContent = "Continue to payment"; msg(o.j.error || "Could not open the payment page."); })
        .catch(function () { b.disabled = false; b.textContent = "Continue to payment"; msg("Could not reach the server. Please try again."); });
      return;
    }
    if (t.closest("#blSend")) {
      var a2 = amt(); if (a2 < 50 || a2 > 50000) return msg("Enter an amount between ৳50 and ৳50,000.");
      var tx = $("#blT").value.trim(); if (tx.length < 6) return msg("Enter the Transaction ID from your payment message.");
      var fr = $("#blF").value.trim(); if (!fr) return msg("Enter the mobile number you paid from.");
      var b2 = t.closest("#blSend"); b2.disabled = true;
      fetch("/api/account?a=topup", { method: "POST", headers: H(), body: JSON.stringify({ amount: a2, method: state.way, trx: tx, from: fr }) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (o) { b2.disabled = false; if (o.ok) { $("#blForm").hidden = true; load(); } else msg(o.j.error || "Please check the details and try again."); })
        .catch(function () { b2.disabled = false; msg("Could not reach the server. Please try again."); });
    }
  });
  document.addEventListener("ac:data", load);
  if (document.readyState !== "loading") setTimeout(load, 0);
})();
