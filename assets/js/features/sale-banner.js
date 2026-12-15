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
      ".sb-g{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-top:20px}" +
      ".sb-i{display:flex;flex-direction:column;gap:6px;padding:14px 16px;border-radius:18px;text-decoration:none;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);transition:transform .18s,background .18s,border-color .18s}" +
      ".sb-i:hover{transform:translateY(-3px);background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.34)}" +
      ".sb-n{font-weight:700;font-size:15px;line-height:1.25}.sb-pr{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.sb-pr b{font-size:22px;font-weight:800;letter-spacing:-.02em}.sb-pr s{font-size:13px;opacity:.6}.sb-pr small{font-size:12px;opacity:.75}" +
      ".sb-go{margin-top:2px;font-size:12.5px;font-weight:700;color:#9df0cf}" +
      "@media(max-width:560px){.sb-p{width:88px;height:88px}.sb-p b{font-size:30px}.sb-g{grid-template-columns:1fr 1fr}.sb-cd{order:3}}" +
      "@media(prefers-reduced-motion:reduce){.sb-i{transition:none}}";
    document.head.appendChild(s);
  }
  function left(end) {
    var ms = end - Date.now(); if (ms <= 0) return "";
    var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return h >= 24 ? Math.floor(h / 24) + "d " + (h % 24) + "h left" : h + "h " + m + "m left";
  }
  function build(S) {
    if (!S || !S.length) return;
    var s = S[0], mine = svc && s.names.some(function (n) { return sl(n) === slug; });
    if (svc && !mine) return;
    var anchor = home ? document.getElementById("flash") || document.getElementById("products") : hub ? document.getElementById("flash") || document.getElementById("streaming") : document.getElementById("plans");
    if (!anchor || document.getElementById("saleBar")) return;
    css();
    var o = window.__OVR || {}, fmt = function (n) { return "\u09F3" + Number(n).toLocaleString("en-US"); };
    function from(n) { var p = 0, w = 0; Object.keys(o).forEach(function (k) { if (k.indexOf(n + "|") !== 0 || k.slice(-2) === "|*") return; var x = o[k]; if (x && x.p > 0 && x.was > 0 && (!p || x.p < p)) { p = x.p; w = x.was; } }); return p ? { p: p, w: w } : null; }
    var el = document.createElement("section"); el.className = "sb"; el.id = "saleBar"; el.setAttribute("aria-label", s.pct + "% off sale");
    var tiles = s.names.map(function (n) {
      var f = from(n); return '<a class="sb-i" href="' + (svc ? "#plans" : "/services/" + sl(n) + "/") + '"><span class="sb-n">' + esc(n) + '</span>' +
        (f ? '<span class="sb-pr"><small>from</small><b>' + fmt(f.p) + '</b><s>' + fmt(f.w) + '</s></span>' : '<span class="sb-pr"><b>' + esc(s.pct) + '% off</b></span>') + '<span class="sb-go">' + (svc ? "See plans" : "Get the deal") + ' &rarr;</span></a>';
    }).join("");
    var one = svc ? s.names.filter(function (n) { return sl(n) === slug; }) : null;
    if (one) tiles = tiles.split('</a>').filter(function (t) { return t.indexOf('>' + one[0] + '<') > -1; }).map(function (t) { return t + '</a>'; }).join("");
    el.innerHTML = '<div class="sb-c"><div class="sb-h"><div class="sb-p"><b>' + esc(s.pct) + '%</b><span>OFF</span></div>' +
      '<div class="sb-t"><span class="sb-k"><i></i>Victory Day &middot; 16 December</span><h3>' + esc(s.pct) + '% flat off on ' + (svc ? esc(one[0]) : "four streaming favourites") + '</h3>' +
      '<p>Every plan, any duration. The sale price is already applied at checkout.</p></div><span class="sb-cd" id="sbCd">' + esc(left(s.end)) + ' &middot; ends 16 Dec</span></div>' +
      '<div class="sb-g">' + tiles + '</div></div>';
    anchor.parentNode.insertBefore(el, anchor);
    var cd = document.getElementById("sbCd");
    setInterval(function () { var t = left(s.end); if (t) cd.textContent = t + " \u00b7 ends 16 Dec"; else el.remove(); }, 30000);
  }
  function go() { build(window.__SALE); }
  if (window.__OVR) return go();
  var e = document.createElement("script"); e.src = "/api/catalog?a=ovr"; e.onload = go; document.head.appendChild(e);
})();
