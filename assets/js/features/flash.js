/* Flash sale section (under the hero). The deals come from FLASH in data/catalog.js; prices are read from the live catalog, so they always match checkout. */
(function () {
  var sec = document.getElementById("flash");
  if (!sec || typeof FLASH === "undefined" || typeof PRODUCTS === "undefined") return;
  var box = document.getElementById("flashList"), timer = 0;
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function dhakaDay() { return new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10); }
  function endMs(u) { return Date.parse(u + "T23:59:59+06:00"); }
  function deals() {
    var out = [];
    FLASH.forEach(function (f) {
      if (f.until && dhakaDay() > f.until) return;
      var pi = PRODUCTS.findIndex(function (p) { return p.name === f.product; }); if (pi < 0) return;
      var p = PRODUCTS[pi], vi = p.variants.findIndex(function (v) { return v.n === f.variant; }); if (vi < 0) return;
      var v = p.variants[vi], ki = v.plans.findIndex(function (x) { return x.m === f.months; }); if (ki < 0) return;
      var pl = v.plans[ki]; if (!(pl.p > 0)) return;
      out.push({ f: f, p: p, v: v, pl: pl, href: "/services/" + slug(p.name) + "/#plan-" + vi });
    });
    return out;
  }
  function left(u) {
    var ms = endMs(u) - Date.now(); if (ms <= 0) return "";
    var d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return (d ? d + "d " : "") + h + "h " + m + "m left";
  }
  function paint() {
    var L = deals();
    if (!L.length) { sec.hidden = true; return; }
    box.innerHTML = L.map(function (d) {
      var pts = d.v.f.filter(function (x) { return !/No login|Share your storage|Notebook/i.test(x); }).slice(0, 4);
      return '<article class="fl-c"><span class="fl-tag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>Flash sale</span>' +
        '<div class="fl-in"><div class="fl-l">' + (typeof ptile === "function" ? ptile(d.p) : "") +
        '<div class="fl-t"><h3>' + esc(d.f.name || d.p.name) + '</h3><p>' + esc(d.f.line || d.v.line) + '</p></div></div>' +
        '<ul class="fl-f">' + pts.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + '</ul>' +
        '<div class="fl-r"><div class="fl-p"><b>' + taka(d.pl.p) + '</b><span>/ ' + esc(d.pl.v) + '</span></div>' +
        (d.f.until ? '<small class="fl-cd" data-u="' + esc(d.f.until) + '">' + left(d.f.until) + '</small>' : '') +
        '<a class="btn grad-bg fl-go" href="' + d.href + '">Grab this deal</a></div></div></article>';
    }).join("");
    sec.hidden = false;
    if (window.flSlider) window.flSlider(box);
    clearInterval(timer);
    if (box.querySelector(".fl-cd")) timer = setInterval(function () {
      box.querySelectorAll(".fl-cd").forEach(function (e) { var t = left(e.dataset.u); if (t) e.textContent = t; else paint(); });
    }, 30000);
  }
  paint();
})();
