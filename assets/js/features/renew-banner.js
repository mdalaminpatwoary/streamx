/* "Renews soon" banner on the home page. Signed-in customers with a subscription ending within 7 days see which one and a Renew now button that opens
   that subscription's renew popup in My account (/account/#renew=<id>). The list comes from localStorage "sx_me" (saved by My account and the header menu),
   so there is no extra request; days are counted from today's date in Bangladesh on this device. Closing it hides it for the rest of the day. */
(function () {
  var path = location.pathname.replace(/\/+$/, "");
  if (path !== "" && path !== "/index.html") return;
  var m, day = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 10), t0 = Date.parse(day + "T00:00:00Z");
  try {
    if (!localStorage.getItem("sx_session")) return;
    if (sessionStorage.getItem("sx_rb") === day) return;
    m = JSON.parse(localStorage.getItem("sx_me") || "null");
  } catch (e) { return; }
  var due = ((m && m.sv) || []).map(function (x) { return x && x.e ? { i: x.i, s: x.s, d: Math.round((Date.parse(x.e + "T00:00:00Z") - t0) / 864e5) } : null; })
    .filter(function (x) { return x && x.s && x.d <= 7; }).sort(function (a, b) { return a.d - b.d; });
  if (!due.length) return;
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function tile(n) {   /* brand logo tile from logos.js (already on the home page); a red dot when the service has no logo */
    var L = null;
    try { L = typeof LOGOS !== "undefined" && typeof LOGO_OF !== "undefined" ? LOGOS[LOGO_OF[n] || String(n).toLowerCase().replace(/[^a-z0-9]/g, "")] : null; } catch (e) {}
    return L && L.p ? '<span class="rb-l" style="background:' + esc(L.bg) + ";color:" + esc(L.fg || "#fff") + '"><svg viewBox="' + esc(L.vb) + '" style="width:' + Math.min(34, Math.round(24 * (L.a || 1))) + 'px;height:24px" aria-hidden="true"><path d="' + L.p + '"/></svg><i></i></span>' : '<span class="rb-d" aria-hidden="true"></span>';
  }
  var a = due[0], when = a.d <= 0 ? "ends today" : a.d === 1 ? "ends tomorrow" : "ends in " + a.d + " days", more = due.length - 1;
  var st = document.createElement("style");
  st.textContent = ".rb{max-width:1180px;margin:96px auto 0;padding:0 clamp(14px,3vw,20px)}" +
    ".rb-c{position:relative;display:flex;align-items:center;gap:12px;padding:12px 14px 12px 16px;border-radius:20px;color:#fff;background:radial-gradient(240px circle at 0 0,rgba(237,49,36,.4),transparent 65%),linear-gradient(160deg,#1a2048,#0c1022);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 18px 36px -22px rgba(237,49,36,.6)}" +
    ".rb-l{position:relative;flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;box-shadow:0 0 0 1px rgba(255,255,255,.2),0 10px 22px -8px rgba(0,0,0,.7);animation:rbTile .7s cubic-bezier(.2,.9,.3,1.3) .3s both}" +
    ".rb-l svg{fill:currentColor}.rb-l i{position:absolute;top:-4px;right:-4px;width:12px;height:12px;border-radius:50%;background:#ff5a4a;box-shadow:0 0 0 2px #0f1430;animation:rbPulse 1.8s ease-out 1s infinite}" +
    "@keyframes rbTile{0%{opacity:0;transform:scale(.4) rotate(-14deg)}100%{opacity:1;transform:none}}" +
    ".rb-d{flex:none;width:9px;height:9px;border-radius:50%;background:#ff5a4a;box-shadow:0 0 0 4px rgba(255,90,74,.25)}" +
    ".rb-t{flex:1;min-width:0;font-size:14px;font-weight:700;line-height:1.35}.rb-t b{font-weight:800}.rb-t small{display:block;margin-top:2px;font-size:12px;font-weight:600;color:#b4bcd6}" +
    ".rb-a{flex:none;display:inline-flex;align-items:center;height:38px;padding:0 16px;border-radius:99px;background:linear-gradient(135deg,#ed3124,#ff5a4a);color:#fff;font-weight:800;font-size:13.5px;text-decoration:none;box-shadow:0 8px 18px -8px rgba(237,49,36,.9),inset 0 1px 0 rgba(255,255,255,.35)}" +
    ".rb-x{flex:none;width:30px;height:30px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#c9d0f0;font-size:18px;line-height:1;cursor:pointer}" +
    ".rb+.hero{padding-top:22px}" +
    "@keyframes rbIn{0%{opacity:0;transform:translateY(-18px) scale(.96);filter:blur(6px)}60%{opacity:1;transform:translateY(3px) scale(1.01);filter:blur(0)}100%{opacity:1;transform:none;filter:blur(0)}}" +
    "@keyframes rbShine{0%,45%{transform:translateX(-120%) skewX(-18deg)}100%{transform:translateX(420%) skewX(-18deg)}}" +
    "@keyframes rbPulse{0%{box-shadow:0 0 0 0 rgba(255,90,74,.55)}70%,100%{box-shadow:0 0 0 10px rgba(255,90,74,0)}}" +
    "@keyframes rbPop{0%{opacity:0;transform:translateY(8px) scale(.9)}100%{opacity:1;transform:none}}" +
    "@keyframes rbBreath{0%,100%{box-shadow:0 8px 18px -8px rgba(237,49,36,.9),inset 0 1px 0 rgba(255,255,255,.35)}50%{box-shadow:0 10px 26px -6px rgba(255,90,74,1),inset 0 1px 0 rgba(255,255,255,.45)}}" +
    ".rb-c{overflow:hidden;animation:rbIn .8s cubic-bezier(.2,.9,.3,1.1) .15s both}" +
    ".rb-c::after{content:'';position:absolute;top:0;bottom:0;left:0;width:26%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16),transparent);animation:rbShine 5.5s ease-in-out 1.1s infinite both}" +
    ".rb-d{animation:rbPulse 1.8s ease-out 1s infinite}" +
    ".rb-t{animation:rbPop .6s cubic-bezier(.2,.9,.3,1) .45s both}.rb-a{animation:rbPop .6s cubic-bezier(.2,.9,.3,1) .6s both,rbBreath 2.8s ease-in-out 1.6s infinite}" +
    ".rb-a:active{transform:scale(.96)}.rb-x{transition:background .2s,transform .2s}.rb-x:active{transform:scale(.88)}" +
    ".rb.rb-out{transition:opacity .32s,transform .32s,max-height .38s .12s,margin .38s .12s;opacity:0;transform:translateY(-10px) scale(.97);max-height:0!important;margin-top:0!important;overflow:hidden}" +
    "@media(prefers-reduced-motion:reduce){.rb-c,.rb-t,.rb-a,.rb-d,.rb-l,.rb-l i{animation:none!important}.rb-c::after{display:none}.rb.rb-out{transition:none}}" +
    "@media(max-width:560px){.rb-c{flex-wrap:wrap;padding:12px 14px}.rb-t{flex-basis:calc(100% - 60px)}.rb-a{flex:1 1 auto;justify-content:center;order:3}}";
  document.head.appendChild(st);
  var box = document.createElement("section");
  box.className = "rb"; box.setAttribute("aria-label", "Renewal reminder");
  box.innerHTML = '<div class="rb-c">' + tile(a.s) + '<div class="rb-t"><b>' + esc(a.s) + "</b> " + when +
    (more > 0 ? "<small>and " + more + " more " + (more > 1 ? "subscriptions are" : "subscription is") + " due this week</small>" : "<small>Renew now so you don't lose access</small>") +
    '</div><button type="button" class="rb-x" aria-label="Dismiss">&times;</button><a class="rb-a" href="/account/' + (a.i ? "#renew=" + encodeURIComponent(a.i) : "") + '">Renew now</a></div>';
  var main = document.getElementById("main");
  if (!main) return;
  main.insertBefore(box, main.firstChild);
  box.querySelector(".rb-x").addEventListener("click", function () { try { sessionStorage.setItem("sx_rb", day); } catch (e) {} box.style.maxHeight = box.offsetHeight + "px"; box.offsetHeight; box.classList.add("rb-out"); setTimeout(function () { box.remove(); }, 560); });
})();
