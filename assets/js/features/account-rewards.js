/* My account → Balance: Rewards card. Review links (Facebook 50, video 200), refer a friend (5%, up to 50), birthday gift and the renewal streak.
   Needs the SQL block "Rewards" in supabase/schema.sql; until it is run the card stays hidden. */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var tok = function () { try { return localStorage.getItem("sx_session") || ""; } catch (e) { return ""; } };
  var H = function () { return { "Content-Type": "application/json", Authorization: "Bearer " + tok() }; };
  var D = null;
  try { var m = /[?&]ref=([A-Za-z0-9]{6,12})/.exec(location.search); if (m) localStorage.setItem("sx_ref", m[1].toUpperCase()); } catch (e) {}
  function call(a, body) { return fetch("/api/account?a=" + a, { method: body ? "POST" : "GET", headers: H(), body: body ? JSON.stringify(body) : undefined, cache: "no-store" }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); }); }
  var ST = { pending: "Waiting for approval", approved: "Reward added", rejected: "Not approved" };
  function claimRow(kind, title, amt, hint) {
    var mine = (D.claims || []).filter(function (c) { return c.kind === kind && c.status !== "rejected"; })[0];
    var s = '<div class="rw-row"><div><b>' + title + ' <em>৳' + amt + '</em></b><small>' + hint + '</small>';
    if (mine) s += '<span class="rw-st ' + mine.status + '">' + ST[mine.status] + "</span></div></div>";
    else s += '<div class="rw-f"><input class="ac-in" data-rwl="' + kind + '" placeholder="Paste the link (https://…)" inputmode="url" autocomplete="off"><button type="button" class="ac-btn ac-sm" data-rwc="' + kind + '">Send</button></div></div></div>';
    return s;
  }
  function paint() {
    var box = $("#rwCard"); if (!box || !D) return;
    var link = location.origin + "/account/?ref=" + D.code, refTxt = "";
    if (D.can_refer) refTxt = '<div class="rw-have"><label>Have a friend’s referral code?</label><div class="rw-f"><input class="ac-in" id="rwcode" maxlength="12" placeholder="Referral code" autocomplete="off" style="text-transform:uppercase"><button type="button" class="ac-btn ac-sm" id="rwapply">Apply</button></div><small>Works on your first order only.</small></div>';
    else if (D.referred_by) refTxt = '<small class="rw-ok">A friend’s referral code is saved on your account.</small>';
    box.innerHTML = '<div class="ac-card rw"><h3 class="bl-h">Rewards</h3><p class="ac-note" style="margin:0 0 10px">Earn balance you can spend on StreamX.</p>' +
      claimRow("fb_review", "Facebook review", D.amounts.fb_review, "Review StreamX on our Facebook page, then paste the link to your review. We add the balance after we check it.") +
      claimRow("video_review", "Video review", D.amounts.video_review, "Post a short video review of StreamX (Facebook, YouTube or TikTok) and paste the link.") +
      '<div class="rw-row"><div><b>Refer a friend <em>' + D.refer.pct + '% back</em></b><small>When your friend buys for the first time with your code, you get ' + D.refer.pct + '% of their order as balance (up to ৳' + D.refer.max + ').</small>' +
      '<div class="rw-code"><code>' + esc(D.code) + '</code><button type="button" class="ac-btn ac-sm ac-ghost" data-rwcp="' + esc(link) + '">Copy link</button></div>' +
      (D.friends ? '<small class="rw-ok">' + D.friends_paid + " of " + D.friends + " friends ordered · you earned ৳" + D.earned + "</small>" : "") + "</div></div>" + (refTxt ? '<div class="rw-row">' + refTxt + "</div>" : "") +
      '<div class="rw-row"><div><b>Birthday gift <em>৳' + D.birthday + '</em></b><small>Stay with us 11+ months with a running plan and add your birth date in Edit profile. We add the gift on your birthday.</small></div></div>' +
      '<div class="rw-row"><div><b>Renewal streak <em>' + D.streak.pct + '% extra</em></b><small>Renew on time for ' + D.streak.months + ' months in a row and get ' + D.streak.pct + '% back, then again after 12 months.</small></div></div>' +
      '<p class="ac-msg" id="rwm" role="alert"></p></div>';
  }
  function load() {
    if (!tok()) return;
    call("rw-info").then(function (o) {
      if (!o.ok || !o.j || !o.j.code) return;
      D = o.j; var saved = ""; try { saved = localStorage.getItem("sx_ref") || ""; } catch (e) {}
      if (saved && D.can_refer && saved !== D.code) { call("rw-ref", { code: saved }).then(function () { try { localStorage.removeItem("sx_ref"); } catch (e) {} return call("rw-info"); }).then(function (r2) { if (r2 && r2.ok) { D = r2.j; paint(); } }); }
      else if (saved) { try { localStorage.removeItem("sx_ref"); } catch (e) {} }
      paint();
    }).catch(function () {});
  }
  document.addEventListener("click", function (e) {
    var m = $("#rwm"), c = e.target.closest("[data-rwc]"), cp = e.target.closest("[data-rwcp]"), ap = e.target.closest("#rwapply");
    if (cp) { var t = cp.dataset.rwcp; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { cp.textContent = "Copied"; }).catch(function () { window.prompt("Copy your link", t); }); return; }
    if (c) {
      var k = c.dataset.rwc, inp = document.querySelector('[data-rwl="' + k + '"]'); c.disabled = true;
      call("rw-claim", { kind: k, link: inp.value.trim() }).then(function (o) { c.disabled = false; if (!o.ok) { if (m) { m.className = "ac-msg"; m.textContent = o.j.error || "Could not send."; } return; } return call("rw-info").then(function (r) { if (r.ok) { D = r.j; paint(); var m2 = $("#rwm"); if (m2) { m2.className = "ac-msg ok"; m2.textContent = "Thank you! We will check your link and add the balance."; } } }); });
    }
    if (ap) {
      ap.disabled = true;
      call("rw-ref", { code: ($("#rwcode").value || "").trim() }).then(function (o) { ap.disabled = false; if (!o.ok) { if (m) { m.className = "ac-msg"; m.textContent = o.j.error || "Could not apply the code."; } return; } return call("rw-info").then(function (r) { if (r.ok) { D = r.j; paint(); var m2 = $("#rwm"); if (m2) { m2.className = "ac-msg ok"; m2.textContent = "Code saved. Your friend gets rewarded after your first order."; } } }); });
    }
  });
  document.addEventListener("ac:data", load);
  if (document.readyState !== "loading") setTimeout(load, 0);
})();
