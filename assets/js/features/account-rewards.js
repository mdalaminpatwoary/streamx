/* My account → Rewards tab: review links (Facebook 50, video 200), refer a friend (5%, up to 50), birthday gift and the renewal streak.
   Also a one-line teaser on the Subscriptions tab. Needs the SQL block "Rewards" in supabase/schema.sql; until then the tab stays hidden. */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var tok = function () { try { return localStorage.getItem("sx_session") || ""; } catch (e) { return ""; } };
  var H = function () { return { "Content-Type": "application/json", Authorization: "Bearer " + tok() }; };
  var D = null;
  try { var m = /[?&]ref=([A-Za-z0-9]{6,12})/.exec(location.search); if (m) localStorage.setItem("sx_ref", m[1].toUpperCase()); } catch (e) {}
  function call(a, body) { return fetch("/api/account?a=" + a, { method: body ? "POST" : "GET", headers: H(), body: body ? JSON.stringify(body) : undefined, cache: "no-store" }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); }); }
  var IC = {
    fb: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/><path d="M9 11h6M9 14h4"/></svg>',
    vid: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10.5 9.5 4 2.5-4 2.5z"/></svg>',
    ref: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M17 5.5a3 3 0 0 1 0 5.8M21 19c0-2.4-1.3-4.2-3.4-5"/></svg>',
    bd: '<svg viewBox="0 0 24 24"><path d="M4 20h16v-6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2zM12 12V8M12 8c-1.2-1-1.2-2.4 0-3.4 1.2 1 1.2 2.4 0 3.4zM4 16c2 1.5 3.5 1.5 4 0 .5 1.5 3.5 1.5 4 0 .5 1.5 3.5 1.5 4 0 .5 1.5 2 1.5 4 0"/></svg>',
    clk: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 3 5.5 13.2H11L10 21l7.5-10.2H12z"/></svg>',
    cup: '<svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a1 1 0 0 0-1 1c0 2.2 1.6 3.8 4 4M16 6h3a1 1 0 0 1 1 1c0 2.2-1.6 3.8-4 4M12 13v4M8.5 20h7M10 17h4v3h-4z"/></svg>',
    st: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 0 1-13.7 5.6L4 15.5M4 20v-4.5h4.5"/></svg>'
  };
  var ST = { pending: "Waiting for approval", approved: "Reward added" };
  function mine(kind) { return (D.claims || []).filter(function (c) { return c.kind === kind && c.status !== "rejected"; })[0]; }
  function claimTile(kind, icon, title, amt, hint) {
    var c = mine(kind), body;
    if (c) body = '<span class="rx-st ' + c.status + '">' + (c.status === "approved" ? "✓ " : "") + ST[c.status] + "</span>";
    else body = '<div class="rx-f"><input class="ac-in" data-rwl="' + kind + '" placeholder="Paste the link (https://…)" inputmode="url" autocomplete="off" aria-label="' + esc(title) + ' link"><button type="button" class="ac-btn ac-sm" data-rwc="' + kind + '">Send</button></div>';
    return row(icon, title, hint, "৳" + amt, body, c && c.status === "approved");
  }
  /* One row of a rewards card: icon, title, short text, the value on the right, and an optional extra block underneath. */
  function row(icon, title, text, val, extra, done) {
    return '<div class="rx-row' + (done ? " done" : "") + '"><span class="rx-ic">' + icon + '</span><div class="rx-bd"><b>' + title + '</b><p>' + text + '</p>' + (extra || "") + '</div><span class="rx-v">' + val + '</span></div>';
  }
  /* Rewards waiting to be claimed (streak, birthday, monthly prize). One tap adds them to the balance; they stay for 6 months. */
  function claimCard() {
    var V = D.vouchers || []; if (!V.length) return "";
    var ic = { streak: IC.bolt, birthday: IC.bd, top: IC.cup }, txt = { streak: "Your renewal streak is complete.", birthday: "A gift from us on your day.", top: "You won a place on the monthly board." };
    return sec("Ready to claim") + '<div class="rx-card rx-ready">' + V.map(function (v) {
      var x = '<div class="rx-f"><button type="button" class="ac-btn ac-sm" data-rwt="' + v.id + '">Claim ৳' + Number(v.amount).toLocaleString("en-US") + '</button><small class="rx-ok" style="align-self:center">Available until ' + esc(dmy(v.expires_at)) + '</small></div>';
      return row(ic[v.kind] || IC.bolt, esc(v.label || "Reward"), txt[v.kind] || "Tap Claim to add it to your balance.", "৳" + Number(v.amount).toLocaleString("en-US"), x);
    }).join("") + '</div>';
  }
  function sec(label) { return '<h4 class="rx-sec"><span>' + label + '</span></h4>'; }
  /* Top top-up users of the month, as a podium. Names are hidden except the first letters; the server ranks by balance added this month. */
  function topCard() {
    var T = D.topup; if (!T) return "";
    var m = T.me || {}, cls = ["gold", "silver", "bronze"], ord = ["1st", "2nd", "3rd"];
    var cup = '<svg viewBox="0 0 24 24"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z"/><path d="M8 6H5a1 1 0 0 0-1 1c0 2.2 1.6 3.8 4 4M16 6h3a1 1 0 0 1 1 1c0 2.2-1.6 3.8-4 4M12 13v4M8.5 20h7M10 17h4v3h-4z"/></svg>';
    function slot(i) {
      var r = T.board[i];
      return '<li class="tb-s tb-' + cls[i] + (r && r.me ? " me" : "") + (r ? "" : " open") + '"><span class="tb-av">' + (r && r.pic ? '<img src="' + esc(r.pic) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : "") + '<b>' + (r ? esc(String(r.name).charAt(0).toUpperCase()) : "?") + '</b><i class="tb-rk">' + (i + 1) + '</i></span>' +
        '<span class="tb-nm">' + (r ? esc(r.name) : "Open spot") + '</span>' + (r && r.me ? '<em class="tb-you">You</em>' : "") + '<b class="tb-pz">৳' + T.prizes[i] + '</b><span class="tb-ped"><small>' + ord[i] + '</small></span></li>';
    }
    var left = 0; try { var now = new Date(Date.now() + 6 * 3600000), e = T.ends.split("-"); left = Math.round((Date.UTC(+e[0], +e[1] - 1, +e[2]) - Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) / 86400000) + 1; } catch (x) { left = 0; }
    var when = left <= 1 ? "Ends today" : left + " days left";
    var pct = m.in ? 100 : T.need > 0 ? Math.max(4, Math.min(99, Math.round(m.amount * 100 / T.need))) : 0, gap = Math.max(1, Math.ceil(T.need - m.amount + 1));
    var you = m.in ? '<div class="tb-me"><b>You are in place ' + m.rank + '</b><span>Keep it up until the month ends.</span><div class="tb-bar"><i style="width:100%"></i></div></div>'
      : m.amount > 0 ? '<div class="tb-me"><b>You are in place ' + m.rank + '</b><span>Add about ৳' + gap.toLocaleString("en-US") + ' more to reach the top 3.</span><div class="tb-bar"><i style="width:' + pct + '%"></i></div></div>'
      : '<div class="tb-me"><b>Claim a spot</b><span>Add balance this month to join the board. Every top-up counts.</span></div>';
    return '<div class="tb"><div class="tb-hd"><span class="tb-ic">' + cup + '</span><div class="tb-tt"><b>Top top-up users</b><small>' + esc(T.month) + ' · ' + when + '</small></div><span class="tb-chip">Up to ৳' + T.prizes[0] + '</span></div>' +
      '<ol class="tb-pod">' + slot(1) + slot(0) + slot(2) + '</ol>' + you +
      '<p class="tb-ft">The 3 customers who add the most balance each month win ৳' + T.prizes.join(", ৳") + ' as balance. Winners can claim their prize here in the first days of next month. Balance top-ups are not refundable.</p></div>';
  }
  function streakBar() {
    var g = D.streak && D.streak.progress, n = g ? g.into : 0, of = g ? g.of : D.streak.months, left = of - n, dots = "";
    for (var k = 0; k < of; k++) dots += '<i' + (k < n ? ' class="on"' : "") + "></i>";
    return '<div class="rx-seg" aria-label="' + n + " of " + of + ' months"><div class="rx-dots">' + dots + "</div><small>" + (g ? esc(g.service) + ": " + n + " of " + of + " months" + (left === 1 ? ", 1 more to go" : ", " + left + " more to go") : "0 of " + of + " months. Your first monthly renewal starts the count.") + "</small></div>";
  }
  /* Level card: Starter / Pro / Elite from what the customer has spent in the last 365 days (the server works it out). */
  function dmy(d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? (+m[3]) + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][+m[2] - 1] + " " + m[1] : d; }
  function levelCard() {
    var L = D.level; if (!L) return "";
    var money = function (n) { return "৳" + Math.round(n).toLocaleString("en-US"); }, nx = L.next, pct = 100, from = 0;
    (L.levels || []).forEach(function (x) { if (x.key === L.key) from = x.min; });
    if (nx) pct = Math.max(5, Math.min(100, Math.round(((L.spend || 0) / nx.min) * 100)));
    var line = nx ? "Spend <b>" + money(nx.need) + "</b> more in 365 days to reach <b>" + esc(nx.name) + "</b> and earn " + nx.pct + "% back on every on-time renewal." : "You are at our highest level. Thank you for being with us.";
    var keep = "";
    if (L.keep && L.keep.until) { var days = Math.round((Date.parse(L.keep.until + "T00:00:00Z") - Date.parse(new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10) + "T00:00:00Z")) / 86400000); if (days <= 45) keep = '<div class="lv-keep"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5M12 16.5v.01"/><circle cx="12" cy="12" r="9"/></svg><span>To stay <b>' + esc(L.name) + "</b> after " + esc(dmy(L.keep.until)) + ", renew " + money(L.keep.need) + " more on time by then.</span></div>"; }
    var lock = '<svg class="lv-lk" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', cur = (L.levels || []).findIndex(function (y) { return y.key === L.key; });
    var steps = (L.levels || []).map(function (x, i) { var on = x.key === L.key, past = cur > i; return '<div class="lv-s lv-s-' + esc(x.key) + (on ? " on" : past ? " past" : "") + '">' + (i > cur ? lock : "<i></i>") + "<b>" + esc(x.name) + "</b><span>" + x.pct + "% back</span><em>" + (x.min ? (i > cur ? "Unlock at " : "From ") + money(x.min) + "" : "From ৳0") + "</em></div>"; }).join("");
    var ex = (L.levels || []).map(function (x) { return "৳" + (10 * x.pct) + " at " + esc(x.name); }).join(", ");
    var meter = nx ? '<div class="lv-pl"><span><b>' + money(L.spend) + "</b> spent in 365 days</span><span>" + money(nx.min) + " for " + esc(nx.name) + "</span></div>" : '<div class="lv-pl"><span><b>' + money(L.spend) + "</b> spent in 365 days</span><span>Top level</span></div>";
    return '<div class="lv-card lv-' + esc(L.key) + '">' +
      '<div class="lv-hd"><span class="lv-brand"><img src="/assets/img/brand/logo-80.webp" alt="" width="28" height="28" decoding="async"><b>STREAM<i>X</i></b></span><span class="lv-tag">Rewards level</span></div>' +
      '<div class="lv-main"><div><small>Current level</small><h3>' + esc(L.name) + '</h3></div><div class="lv-rate"><b>' + L.pct + '<sup>%</sup></b><small>on-time cashback</small></div></div>' +
      '<div class="lv-prog">' + meter + '<div class="lv-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div><p>' + line + '</p></div>' + keep +
      '<div class="lv-steps">' + steps + '</div>' +
      '<details class="lv-ft"><summary>Based on your last 365 days <u>How levels work</u></summary><p>Your level comes from everything you have spent with us in the last 365 days, new purchases and renewals alike. Each payment counts for 365 days after you make it. Money you add to your balance counts when you add it, and paying from your balance is not counted again. Coupon discounts and refunds are taken off.</p><p>There is no reset date. Your level moves up as you spend and eases down only if older payments fall out of the 365 days.</p><p>Cashback is only for renewing on time, while your plan is still running or on its last day. Purchases and late renewals do not earn it, but they still count toward your level.</p><p>Example: on a ৳1,000 on-time renewal you get back ' + ex + '.</p></details></div>';
  }
  function paint() {
    var box = $("#rwCard"); if (!box || !D) return;
    var link = location.origin + "/account/?ref=" + D.code, ap = "";
    if (D.can_refer) ap = '<div class="rw-have"><label for="rwcode">Have a friend’s code?</label><div class="rw-f"><input class="ac-in" id="rwcode" maxlength="12" placeholder="Enter code" autocomplete="off" style="text-transform:uppercase"><button type="button" class="ac-btn ac-sm ac-ghost" id="rwapply">Apply</button></div><small>Works on your first order only, for new customers (one person, one email, one mobile number).</small></div>';
    else if (D.referred_by) ap = '<small class="rw-ok">✓ A friend’s referral code is saved on your account.</small>';
    var ps = D.streak && D.streak.progress ? D.streak.progress.into : 0;
    box.innerHTML = levelCard() +
      '<div class="rx-stats"><div><small>Rewards earned</small><b>৳' + (Number(D.total) || 0).toLocaleString("en-US") + '</b></div><div><small>Friends joined</small><b>' + (D.friends_paid || 0) + '</b></div><div><small>Renewal streak</small><b>' + ps + '<i> / ' + D.streak.months + '</i></b></div></div>' +
      '<p class="rx-lead">Renewal cashback and referral rewards are added to your balance on their own. The streak, birthday and monthly prizes are yours to claim here and stay available for 3 months. Balance can be spent on any StreamX plan.</p>' + claimCard() +
      sec("Earn on every renewal") +
      '<div class="rx-card">' +
      (D.ontime ? row(IC.clk, "On-time renewal", "Renew before your plan ends, paying online or from your balance, and get " + D.ontime.pct + "% cashback on that renewal, every time.", D.ontime.pct + "% back") : "") +
      row(IC.bolt, "Renewal streak", "Renew a monthly plan on time " + D.streak.months + " months in a row and get " + D.streak.pct + "% of one month’s price back, then claim it here and the streak starts again. Paying 6 or 12 months at once, or renewing late, resets it.", D.streak.pct + "% back", streakBar()) +
      row(IC.bd, "Birthday gift", "With us for 11+ months and a running plan? Add your birth date in Edit profile your gift will be waiting here to claim on your day.", "৳" + D.birthday) +
      '</div>' +
      sec("Monthly challenge") + topCard() +
      sec("Share and earn") +
      '<div class="rx-card">' +
      row(IC.ref, "Refer a friend", "When your friend’s first order uses your code, you get " + D.refer.pct + "% of it as balance (up to ৳" + D.refer.max + ").", D.refer.pct + "% back",
        '<div class="rx-code"><code>' + esc(D.code) + '</code><button type="button" class="ac-btn ac-sm" data-rwcp="' + esc(link) + '">Copy invite link</button></div>' +
        (D.friends ? '<small class="rx-ok">' + D.friends_paid + " of " + D.friends + " friends ordered · you earned ৳" + D.earned + "</small>" : "") + ap) +
      claimTile("fb_review", IC.fb, "Facebook review", D.amounts.fb_review, "Review StreamX on our Facebook page and paste the link. We add the balance once we check it.") +
      claimTile("video_review", IC.vid, "Video review", D.amounts.video_review, "Post a short video about StreamX on Facebook, YouTube or TikTok and paste the link.") +
      '</div><p class="ac-msg" id="rwm" role="alert"></p>';
    var t = $("#tabRw"); if (t) t.hidden = false;
    tease();
  }
  function tease() {
    var el = $("#rwTease"); if (!el || !D) return;
    var nv = (D.vouchers || []).length; var open = !mine("fb_review") ? ["Facebook review", D.amounts.fb_review] : !mine("video_review") ? ["Video review", D.amounts.video_review] : null;
    el.innerHTML = '<button type="button" class="rw-tz" data-rwgo><span class="rw-i">' + IC.ref.replace(/<path[^>]*\/>/g, "") + '<svg viewBox="0 0 24 24"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg></span><span><b>' + (nv ? "You have " + nv + (nv === 1 ? " reward" : " rewards") + " ready to claim" : open ? "Earn ৳" + open[1] + " for a " + open[0].toLowerCase() : "Refer a friend and earn " + D.refer.pct + "% back") + '</b><small>' + (nv ? "Tap to claim your balance" : "See all StreamX rewards") + '</small></span><em>›</em></button>';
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
  function refresh(msg) { return call("rw-info").then(function (r) { if (r.ok) { D = r.j; paint(); var m2 = $("#rwm"); if (m2 && msg) { m2.className = "ac-msg ok"; m2.textContent = msg; } } }); }
  document.addEventListener("click", function (e) {
    var m = $("#rwm"), c = e.target.closest("[data-rwc]"), cp = e.target.closest("[data-rwcp]"), ap = e.target.closest("#rwapply"), go = e.target.closest("[data-rwgo]"), tk = e.target.closest("[data-rwt]");
    if (tk) { tk.disabled = true; call("rw-take", { id: tk.dataset.rwt }).then(function (o) { if (!o.ok) { tk.disabled = false; if (m) { m.className = "ac-msg"; m.textContent = (o.j && o.j.error) || "Could not claim."; } return; } return refresh("Claimed! ৳" + Number(o.j.amount).toLocaleString("en-US") + " was added to your balance."); }).catch(function () { tk.disabled = false; }); return; }
    if (go) { var tb = $('#tabs [data-tab="rw"]'); if (tb) { tb.click(); window.scrollTo({ top: 0, behavior: "smooth" }); } return; }
    if (cp) { var t = cp.dataset.rwcp; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { cp.textContent = "Copied ✓"; }).catch(function () { window.prompt("Copy your invite link", t); }); return; }
    if (c) {
      var k = c.dataset.rwc, inp = document.querySelector('[data-rwl="' + k + '"]'); c.disabled = true;
      call("rw-claim", { kind: k, link: inp.value.trim() }).then(function (o) { c.disabled = false; if (!o.ok) { if (m) { m.className = "ac-msg"; m.textContent = o.j.error || "Could not send."; } return; } return refresh("Thank you! We will check your link and add the balance."); });
    }
    if (ap) {
      ap.disabled = true;
      call("rw-ref", { code: ($("#rwcode").value || "").trim() }).then(function (o) { ap.disabled = false; if (!o.ok) { if (m) { m.className = "ac-msg"; m.textContent = o.j.error || "Could not apply the code."; } return; } return refresh("Code saved. Your friend gets rewarded after your first order."); });
    }
  });
  document.addEventListener("ac:data", load);
  if (document.readyState !== "loading") setTimeout(load, 0);
})();
