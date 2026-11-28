/* My account → Balance: store credit. Shows the balance and history, and lets the customer add balance
   online (EPS, credited automatically) or by sending a payment and entering the Transaction ID (approved by StreamX).
   The tab stays hidden until the balance feature is switched on (SQL block "Balance" in supabase/schema.sql). */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var tk = function (n) { return "৳" + Number(n).toLocaleString("en-US"); };
  var tok = function () { try { return localStorage.getItem("sx_session") || ""; } catch (e) { return ""; } };
  var H = function () { return { "Content-Type": "application/json", Authorization: "Bearer " + tok() }; };
  var N1 = "01309009329", N3 = "01956476739";
  var WAYS = [["bkash", "bKash", "#e2136e", N1, "Send Money"], ["nagad", "Nagad", "#f6602b", N3, "Send Money"], ["rocket", "Rocket", "#8c3494", N3, "Send Money"], ["upay", "Upay", "#f5b800", N3, "Send Money"]];
  var KIND = { topup: "Balance added", spend: "Paid an order", refund: "Refunded", adjust: "Adjusted by StreamX" };
  var state = { balance: 0, mode: "online", way: "bkash" };

  function load() {
    if (!tok()) return;
    fetch("/api/account?a=wallet", { headers: H(), cache: "no-store" }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (o) {
      if (!o.ok || o.j.enabled === false) return;
      var t = $("#tabBal"); if (t) t.hidden = false;
      state.balance = o.j.balance || 0; $("#blAmt").textContent = tk(state.balance);
      try { localStorage.setItem("sx_bal", String(state.balance)); } catch (e) {}
      $("#blHist").innerHTML = (o.j.ledger || []).length ? o.j.ledger.map(function (r) {
        return '<div class="ac-card bl-row"><div><b>' + esc(KIND[r.kind] || "Balance") + "</b><small>" + esc(r.note || "") + (r.note ? " · " : "") + esc(String(r.created_at).slice(0, 10)) + '</small></div><span class="' + (r.amount < 0 ? "bl-out" : "bl-in") + '">' + (r.amount < 0 ? "−" : "+") + tk(Math.abs(r.amount)) + "</span></div>";
      }).join("") : '<div class="ac-card ac-empty">No balance activity yet.</div>';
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
    if (t.closest("#blAdd")) { var f = $("#blForm"); if (f.hidden) { form(); f.hidden = false; f.scrollIntoView({ behavior: "smooth", block: "nearest" }); } else f.hidden = true; return; }
    var c = t.closest(".bl-chip"); if (c) { $("#blA").value = c.dataset.amt; document.querySelectorAll(".bl-chip").forEach(function (x) { x.classList.toggle("on", x === c); }); return; }
    var m = t.closest("[data-mode]"); if (m && m.closest("#blForm")) { var keep = $("#blA") ? $("#blA").value : ""; state.mode = m.dataset.mode; form(); $("#blA").value = keep; return; }
    var w = t.closest("[data-way]"); if (w) { var k = $("#blA").value; state.way = w.dataset.way; form(); $("#blA").value = k; return; }
    var cp = t.closest("#blForm [data-cp]"); if (cp) { try { navigator.clipboard.writeText(cp.dataset.cp); cp.textContent = "Copied"; setTimeout(function () { cp.textContent = "Copy"; }, 1400); } catch (x) {} return; }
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
