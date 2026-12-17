/* My account → Balance: store credit. Shows the balance and history, and lets the customer add balance
   online (EPS, credited automatically) or by sending a payment and entering the Transaction ID (approved by StreamX).
   The tab stays hidden until the balance feature is switched on (SQL block "Balance" in supabase/schema.sql). */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var tk = function (n) { return "৳" + Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 }); };
  var tok = function () { try { return localStorage.getItem("sx_session") || ""; } catch (e) { return ""; } };
  var H = function () { return { "Content-Type": "application/json", Authorization: "Bearer " + tok() }; };
  var N1 = "01309009329", N3 = "01956476739";
  var WAYS = [["bkash", "bKash", "#e2136e", N1, "Send Money"], ["nagad", "Nagad", "#f6602b", N3, "Send Money"], ["rocket", "Rocket", "#8c3494", N3, "Send Money"], ["upay", "Upay", "#f5b800", N3, "Send Money"], ["tap", "Tap", "#2e9b4f", N3, "Send Money or Cash In"]];
  var KIND = { topup: "Balance added", spend: "Paid an order", refund: "Refunded", adjust: "Adjusted by StreamX", cashback: "On-time renewal bonus", reward: "Reward" };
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
      chip();
      try { localStorage.setItem("sx_bal", String(state.balance)); } catch (e) {}
      $("#blHist").innerHTML = (o.j.ledger || []).length ? o.j.ledger.map(function (r) {
        return '<div class="ac-card bl-row"><div><b>' + esc(KIND[r.kind] || "Balance") + "</b><small>" + esc(r.note || "") + (r.note ? " · " : "") + esc(String(r.created_at).slice(0, 10)) + '</small></div><span class="' + (r.amount < 0 ? "bl-out" : "bl-in") + '">' + (r.amount < 0 ? "−" : "+") + tk(Math.abs(r.amount)) + "</span></div>";
      }).join("") : '<div class="ac-card ac-empty">No balance activity yet.</div>';
      var rn = o.j.renewals, ab = $("#blAuto");
      if (ab) ab.innerHTML = rn && rn.length ? '<div class="ac-card bl-auto"><h3 class="bl-h">Auto-renew</h3><p class="ac-note" style="margin:0 0 6px">Keep a plan running without doing anything. On its last day we renew it from your balance, if the balance covers the price. If it does not, nothing is charged and we email you. Turn it on only when your balance covers the renewal. Every on-time renewal also gives you 2% cashback.</p>' + rn.map(function (r) {
        return '<div class="bl-ar"><div><b>' + esc(r.service) + "</b><small>" + esc(r.plan) + " · ends " + fd(r.end) + (r.locked ? " · prepaid, already paid" : " · renews for " + tk(r.price)) + '</small></div>' +
          (r.locked ? '<span class="bl-lock">Prepaid</span>' : '<button type="button" class="bl-sw' + (r.on ? " on" : "") + '" role="switch" aria-checked="' + (r.on ? "true" : "false") + '" data-ar="' + r.id + '" data-on="' + (r.on ? "1" : "0") + '" aria-label="Auto-renew ' + esc(r.service) + '"><i></i></button>') + "</div>";
      }).join("") + '<p class="ac-msg" id="blArM" role="alert"></p></div>' : '<div class="ac-card bl-auto"><h3 class="bl-h">Auto-renew</h3><p class="ac-note" style="margin:0">Active plans appear here so you can switch on auto-renew from your balance.</p></div>';
      var pp = o.j.prepaid || [], box = $("#blPre");
      if (box) box.innerHTML = pp.map(function (x) {
        var rows = "", i;
        for (i = 0; i < x.months; i++) rows += "<li><span>Month " + (i + 1) + "</span><em>" + fd(addM(x.start, i)) + " – " + fd(addM(x.start, i + 1)) + "</em><b>" + tk(x.per) + "</b></li>";
        return '<div class="ac-card bl-pre"><div class="bl-pt"><span class="bl-badge">Prepaid</span><b>' + esc(x.service) + " · " + esc(x.plan) + "</b></div>" +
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
  function msg(t, ok) { var m = $("#blM"); if (m) { m.textContent = t; m.className = "ac-msg" + (ok ? " ok" : " err"); } }
  var amt = function () { var v = parseInt(($("#blA") || {}).value, 10); return v > 0 ? v : 0; };

  document.addEventListener("click", function (e) {
    var t = e.target;
    if (t.closest("#acBalEye")) { shown = !shown; try { localStorage.setItem("sx_balshow", shown ? "1" : "0"); } catch (x) {} paintChip(true); return; }
    if (t.closest("#acBalGo")) { if (window.spTopup) { window.spTopup(); return; } var tb = document.querySelector('#tabs [data-tab="bal"]'); if (tb) tb.click(); setTimeout(function () { var f = $("#blForm"), ad = $("#blAdd"); if (f && f.hidden && ad) ad.click(); }, 60); return; }
    if (t.closest("#blAdd") && window.spTopup) { window.spTopup(); return; }
    if (t.closest("#blAdd")) { var f = $("#blForm"); if (f.hidden) { form(); f.hidden = false; f.scrollIntoView({ behavior: "smooth", block: "nearest" }); } else f.hidden = true; return; }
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
