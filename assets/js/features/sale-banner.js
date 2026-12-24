/* Highlighted banner for a time-limited percentage sale. The sale itself (prices, dates) lives on the server (api/_sale.js) and arrives as window.__SALE
   with the price overrides, so the banner and the prices always agree and both disappear when the sale ends. */
(function () {
  var path = location.pathname.replace(/\/+$/, ""), slug = path.split("/").pop();
  var home = path === "" || path === "/index.html", hub = path === "/services", svc = /^\/services\/[^/]+$/.test(path) && !hub;
  if (!home && !hub && !svc) return;
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var sl = function (n) { return String(n).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); };
  function css() {
    if (document.getElementById("sbCss")) return;
    var s = document.createElement("style"); s.id = "sbCss";
    s.textContent = ".sb{max-width:1180px;margin:18px auto;padding:0 clamp(14px,3vw,20px)}" +
      ".sb-c{position:relative;overflow:hidden;border-radius:26px;color:#fff;padding:clamp(18px,3vw,28px);background:radial-gradient(60% 120% at 100% 0,rgba(255,255,255,.1),transparent 60%),linear-gradient(135deg,#00372a 0%,#005a42 55%,#0a7a58 100%);box-shadow:0 26px 60px -28px rgba(0,90,66,.9),0 0 0 1px rgba(255,255,255,.14) inset}" +
      ".sb-c::before{content:\"\";position:absolute;right:-90px;top:-90px;width:300px;height:300px;border-radius:50%;background:radial-gradient(circle,rgba(244,42,65,.3) 0,rgba(244,42,65,.14) 62%,transparent 64%);pointer-events:none}" +
      ".sb-h{position:relative;display:flex;align-items:center;gap:clamp(14px,2.4vw,24px);flex-wrap:wrap}" +
      ".sb-p{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:104px;height:104px;border-radius:50%;line-height:1;gap:3px;background:radial-gradient(circle at 35% 30%,#ff5a6b,#f42a41 55%,#d81b34);box-shadow:0 12px 30px -10px rgba(244,42,65,.85),0 0 0 6px rgba(244,42,65,.2),0 0 0 7px rgba(255,255,255,.2)}" +
      ".sb-p b{font-size:36px;font-weight:800;letter-spacing:-1.5px}.sb-p span{font-size:15px;font-weight:800;letter-spacing:.16em}" +
      ".sb-t{flex:1 1 260px;min-width:0}.sb-k{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22)}.sb-k i{width:7px;height:7px;border-radius:50%;background:#f42a41;box-shadow:0 0 0 3px rgba(244,42,65,.3)}" +
      ".sb-t h3{margin:10px 0 4px;font-size:clamp(22px,3vw,30px);line-height:1.15;letter-spacing:-.02em;color:#fff}.sb-t p{margin:0;font-size:14px;color:rgba(255,255,255,.82)}" +
      ".sb-cd{flex:none;align-self:flex-start;font-size:13px;font-weight:700;padding:7px 13px;border-radius:999px;background:rgba(0,0,0,.3);white-space:nowrap}" +
      ".sb-g{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,300px));justify-content:start;gap:12px;margin-top:20px}" +
      ".sb-i{display:flex;flex-direction:column;gap:6px;padding:14px 16px;border-radius:18px;text-decoration:none;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);transition:transform .18s,background .18s,border-color .18s}" +
      ".sb-i:hover{transform:translateY(-3px);background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.34)}" +
      ".sb-n{font-weight:700;font-size:15px;line-height:1.25}.sb-pr{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.sb-pr b{font-size:22px;font-weight:800;letter-spacing:-.02em}.sb-pr s{font-size:13px;opacity:.6}.sb-pr small{font-size:12px;opacity:.75}" +
      ".sb-go{margin-top:2px;font-size:12.5px;font-weight:700;color:#9df0cf}" +
      "@media(max-width:560px){.sb-p{width:88px;height:88px}.sb-p b{font-size:30px}.sb-g{grid-template-columns:1fr 1fr}.sb-cd{order:3}}" +
      "@media(prefers-reduced-motion:reduce){.sb-i{transition:none}}" +
      /* Christmas look: burgundy velvet, gold foil, hanging baubles, fine snow (gold seal, never a red disc on green) */
      ".sb-xm .sb-c{background:linear-gradient(90deg,transparent,#f6e2a0 30%,#c99b3e 50%,#f6e2a0 70%,transparent) top/100% 2px no-repeat,radial-gradient(55% 130% at 88% 0,rgba(255,206,130,.2),transparent 62%),linear-gradient(45deg,rgba(255,255,255,.028) 25%,transparent 25% 75%,rgba(255,255,255,.028) 75%) 0 0/26px 26px,linear-gradient(135deg,#260409 0%,#55101b 46%,#7c1626 100%);box-shadow:0 24px 54px rgba(38,4,9,.6),inset 0 0 90px rgba(0,0,0,.38),inset 0 0 0 1px rgba(246,226,160,.32)}" +
      ".sb-xm .sb-c::before{background:radial-gradient(circle,rgba(255,206,130,.16) 0,rgba(255,206,130,.05) 62%,transparent 64%)}" +
      ".sb-xm .sb-c::after{content:\"\";position:absolute;inset:2px 0 0;pointer-events:none;opacity:.6;background-image:radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(1.5px 1.5px at 90px 80px,#fff,transparent),radial-gradient(2.5px 2.5px at 160px 20px,#fff,transparent),radial-gradient(1.5px 1.5px at 230px 110px,#fff,transparent),radial-gradient(2px 2px at 300px 60px,#fff,transparent);background-size:340px 140px;animation:sbSnow 12s linear infinite}" +
      "@keyframes sbSnow{to{background-position:-40px 140px}}" +
      ".sb-xm .sb-p{background:radial-gradient(circle at 35% 28%,#fff3c4,#e6c26a 50%,#b98428);box-shadow:0 0 0 4px #3a0a12,0 0 0 6px rgba(246,226,160,.7),0 14px 30px rgba(0,0,0,.5);gap:2px}" +
      ".sb-xm .sb-p span{color:#55101b;font-size:11px;letter-spacing:.2em}.sb-xm .sb-p svg{width:56px;height:56px;display:block;margin-top:-4px}" +
      ".sb-xm .sb-k{background:rgba(246,226,160,.1);border:1px solid rgba(246,226,160,.38);color:#f6e2a0}.sb-xm .sb-k i{background:#f6e2a0;box-shadow:0 0 8px #f6e2a0}" +
      ".sb-xm .sb-t h3{font-family:Georgia,\"Times New Roman\",serif;font-weight:700;letter-spacing:-.01em;background:linear-gradient(180deg,#fff7d9 0%,#f2d67f 52%,#c99b3e 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}" +
      ".sb-xm .sb-t p{color:rgba(255,240,215,.78)}" +
      ".sb-xm .sb-i{background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(0,0,0,.18));border-color:rgba(246,226,160,.3)}.sb-xm .sb-i:hover{background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(0,0,0,.14));border-color:#f6e2a0}" +
      ".sb-xm .sb-pr b{color:#fff7e3}.sb-xm .sb-pr small{color:#f6e2a0;opacity:1;font-weight:800}.sb-xm .sb-go{color:#f6e2a0}.sb-xm .sb-cd{background:rgba(0,0,0,.28);border:1px solid rgba(246,226,160,.32);color:#f6e2a0}" +
      ".sb-xm .sb-c{padding-top:calc(clamp(18px,3vw,28px) + 18px)}" +
      ".sb-lt{position:absolute;left:0;right:0;top:2px;height:30px;display:flex;overflow:hidden;padding-left:4px;pointer-events:none;z-index:2}" +
      ".sb-lt i{position:relative;flex:none;width:40px;height:30px}" +
      ".sb-lt i::before{content:\"\";position:absolute;left:20px;top:2px;width:40px;height:9px;border-bottom:1.5px solid rgba(201,155,62,.8);border-radius:0 0 50% 50%}" +
      ".sb-lt i::after{content:\"\";position:absolute;left:20px;top:3px;width:9px;height:14px;margin-left:-4.5px;border-radius:50% 50% 46% 46%/58% 58% 42% 42%;background:radial-gradient(circle at 35% 28%,#fff,var(--c) 58%);box-shadow:0 0 9px 2px var(--c);animation:sbTw 2.6s ease-in-out infinite}" +
      ".sb-lt i:nth-child(4n+1){--c:#ffd666}.sb-lt i:nth-child(4n+2){--c:#ff5566}.sb-lt i:nth-child(4n+3){--c:#fff1cc}.sb-lt i:nth-child(4n){--c:#ffa94d}" +
      ".sb-lt i:nth-child(2n)::after{animation-delay:-.9s}.sb-lt i:nth-child(3n)::after{animation-delay:-1.7s}" +
      "@keyframes sbTw{0%,100%{opacity:1;filter:brightness(1.05)}50%{opacity:.5;filter:brightness(.7)}}" +
      ".sb-orn{position:absolute;top:0;right:225px;width:150px;height:120px;pointer-events:none;z-index:1}" +
      "@media(max-width:1000px){.sb-orn{display:none}}" +
      ".sb-xm .sb-h,.sb-xm .sb-g{z-index:1}" +
      "@media(prefers-reduced-motion:reduce){.sb-xm .sb-c::after,.sb-lt i::after{animation:none}}";
    document.head.appendChild(s);
  }
  function left(end) {
    var ms = end - Date.now(); if (ms <= 0) return "";
    var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return h >= 24 ? Math.floor(h / 24) + "d " + (h % 24) + "h left" : h + "h " + m + "m left";
  }
  function build(S) {
    if (!S || !S.length) return;
    /* flat deals (Christmas Festival) are front-page offers: shown on the home page and the services page only, never on a single service page */
    S = S.filter(function (x) { return !x.deals || home || hub; }); if (!S.length) return;
    var s = S[0], mine = svc && s.names.some(function (n) { return sl(n) === slug; });
    if (svc && !mine) return;
    var anchor = home ? document.getElementById("flash") || document.getElementById("pricing") : hub ? document.getElementById("flash") || document.getElementById("streaming") : document.getElementById("plans");
    if (!anchor || document.getElementById("saleBar")) return;
    css();
    var o = window.__OVR || {}, fmt = function (n) { return "\u09F3" + Number(n).toLocaleString("en-US"); };
    function from(n) { var p = 0, w = 0; Object.keys(o).forEach(function (k) { if (k.indexOf(n + "|") !== 0 || k.slice(-2) === "|*") return; var x = o[k]; if (x && x.p > 0 && x.was > 0 && (!p || x.p < p)) { p = x.p; w = x.was; } }); return p ? { p: p, w: w } : null; }
    var dl = s.deals ? s.deals.filter(function (d) { return !svc || sl(d.n) === slug; }) : null;
    var el = document.createElement("section"); el.className = "sb" + (dl ? " sb-xm" : ""); el.id = "saleBar"; el.setAttribute("aria-label", dl ? s.title : s.pct + "% off sale");
    var endTxt = new Date(s.end).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
    var tiles = dl ? dl.map(function (d) {
      var x = o[d.n + "|" + d.vr + "|" + d.pl] || {}, now = x.p > 0 ? x.p : 0, was = x.was || 0;
      return '<a class="sb-i" href="' + (svc ? "#plans" : "/services/" + sl(d.n) + "/?deal=" + encodeURIComponent(s.id)) + '"><span class="sb-n">' + esc(d.n) + '<br><small style="font-weight:600;opacity:.75">' + esc(d.vr) + ' &middot; ' + esc(d.pl) + '</small></span>' +
        (now ? '<span class="sb-pr"><b>' + fmt(now) + '</b>' + (was ? '<s>' + fmt(was) + '</s>' : '') + '<small>' + fmt(d.off) + ' off</small></span>' : '<span class="sb-pr"><b>' + fmt(d.off) + ' off</b></span>') +
        '<span class="sb-go">' + (svc ? "See plans" : "Get the deal") + ' &rarr;</span></a>';
    }).join("") : s.names.map(function (n) {
      var f = from(n); return '<a class="sb-i" href="' + (svc ? "#plans" : "/services/" + sl(n) + "/") + '"><span class="sb-n">' + esc(n) + '</span>' +
        (f ? '<span class="sb-pr"><small>from</small><b>' + fmt(f.p) + '</b><s>' + fmt(f.w) + '</s></span>' : '<span class="sb-pr"><b>' + esc(s.pct) + '% off</b></span>') + '<span class="sb-go">' + (svc ? "See plans" : "Get the deal") + ' &rarr;</span></a>';
    }).join("");
    var one = svc ? s.names.filter(function (n) { return sl(n) === slug; }) : null;
    if (one && !dl) tiles = tiles.split('</a>').filter(function (t) { return t.indexOf('>' + one[0] + '<') > -1; }).map(function (t) { return t + '</a>'; }).join("");
    var head = dl ? '<div class="sb-p"><svg viewBox="0 0 44 44" aria-hidden="true"><path fill="#55101b" d="M22 1l1.7 3.6 3.9.5-2.9 2.7.8 3.9L22 9.8l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z"/><g fill="#55101b"><path d="M22 10L31 22H13z"/><path d="M22 17L34 31H10z"/><path d="M22 25L37 38H7z"/><rect x="20" y="37" width="4" height="6" rx="1"/></g><g fill="#f6e2a0"><circle cx="22" cy="19" r="1.5"/><circle cx="17" cy="28" r="1.6"/><circle cx="27.5" cy="27" r="1.4"/><circle cx="13" cy="35" r="1.5"/><circle cx="22" cy="33" r="1.6"/><circle cx="31" cy="35" r="1.4"/></g></svg><span>XMAS</span></div>' : '<div class="sb-p"><b>' + esc(s.pct) + '%</b><span>OFF</span></div>',
      kick = dl ? "Christmas Festival \uD83C\uDF81" : "Victory Day &middot; 16 December",
      ttl = dl ? (svc ? "Christmas deal on " + esc(one[0]) : "Christmas deals on Netflix and Prime Video") : esc(s.pct) + "% flat off on " + (svc ? esc(one[0]) : "four streaming favourites"),
      sub = dl ? "A little off on selected plans. The deal price is already applied at checkout." : "Every plan, any duration. The sale price is already applied at checkout.";
    el.innerHTML = '<div class="sb-c">' + (dl ? '<div class="sb-lt" aria-hidden="true">' + new Array(42).join("<i></i>") + '</div>' + '<svg class="sb-orn" viewBox="0 0 150 120" aria-hidden="true"><defs><radialGradient id="sbg1" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".55" stop-color="#e6c26a"/><stop offset="1" stop-color="#a97720"/></radialGradient><radialGradient id="sbg2" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8a8a"/><stop offset=".5" stop-color="#c4202f"/><stop offset="1" stop-color="#6e0b17"/></radialGradient></defs><g stroke="#f2d67f" stroke-width=".8" opacity=".85"><path d="M30 0V44M78 0V76M122 0V56"/></g><g fill="#e6c26a"><rect x="26" y="42" width="8" height="5" rx="1"/><rect x="74" y="74" width="8" height="5" rx="1"/><rect x="118" y="54" width="8" height="5" rx="1"/></g><circle cx="30" cy="62" r="15" fill="url(#sbg2)"/><circle cx="78" cy="98" r="19" fill="url(#sbg1)"/><circle cx="122" cy="72" r="14" fill="url(#sbg1)"/><path d="M22 60q8-6 16 0" stroke="#f6e2a0" stroke-width="1.2" fill="none" opacity=".7"/><path d="M66 96q12-8 24 0" stroke="#7c1626" stroke-width="1.2" fill="none" opacity=".5"/></svg>' : "") + '<div class="sb-h">' + head +
      '<div class="sb-t"><span class="sb-k"><i></i>' + kick + '</span><h3>' + ttl + '</h3>' +
      '<p>' + sub + '</p></div><span class="sb-cd" id="sbCd">' + esc(left(s.end)) + ' &middot; ends ' + esc(endTxt) + '</span></div>' +
      '<div class="sb-g">' + tiles + '</div></div>';
    anchor.parentNode.insertBefore(el, anchor);
    var cd = document.getElementById("sbCd");
    setInterval(function () { var t = left(s.end); if (t) cd.textContent = t + " \u00b7 ends " + endTxt; else el.remove(); }, 30000);
  }
  function go() { build(window.__SALE); }
  if (window.__OVR) return go();
  var e = document.createElement("script"); e.src = "/api/catalog?a=ovr"; e.onload = go; document.head.appendChild(e);
})();
