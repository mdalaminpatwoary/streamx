/* Plans added in Admin > Products > "Add a plan" (window.__NEWP from /api/catalog?a=ovr) shown on a service page as a "More plans" section.
   The page itself is static, so these cards are drawn here. Buying works like the built-in plans (data-buy: cart + checkout). */
(function () {
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var taka = function (n) { return "\u09f3" + Number(n).toLocaleString("en-US"); };
  function product() { var a = $("[data-buy]"), d; try { d = a && JSON.parse(a.getAttribute("data-buy")); } catch (e) { d = null; } return d && d.n; }
  function css() {
    if ($("#npcss")) return; var s = document.createElement("style"); s.id = "npcss";
    s.textContent = ".np-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:18px;margin-top:28px}" +
      ".np-card{display:flex;flex-direction:column;padding:24px;border-radius:24px;border:1px solid rgba(255,255,255,.1);background:linear-gradient(180deg,rgba(20,25,53,.7),rgba(12,15,32,.88))}" +
      ".np-h{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap}.np-h h3{margin:0;font-size:20px}" +
      ".np-t{font-size:12px;font-weight:800;padding:4px 10px;border-radius:999px;background:rgba(237,49,36,.16);color:#ff8a80}" +
      ".np-card>p{margin:10px 0 0;color:var(--mut);line-height:1.6;font-size:14.5px}" +
      ".np-ft,.np-nt{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:7px;font-size:14px}.np-ft li{padding-left:22px;position:relative}" +
      ".np-ft li:before{content:\"\";position:absolute;left:2px;top:.45em;width:7px;height:12px;border:solid #22c55e;border-width:0 2px 2px 0;transform:rotate(45deg) translateY(-30%)}" +
      ".np-nt li{color:var(--mut);font-size:13px}";
    document.head.appendChild(s);
  }
  function go() {
    var L = window.__NEWP, name = product(); if (!L || !name || $("#newplans")) return;
    var o = window.__OVR || {}, mine = L.filter(function (v) { return v.product === name && v.plans && v.plans.length; }); if (!mine.length) return;
    var cards = mine.map(function (v) {
      var rows = v.plans.map(function (pl) {
        var k = o[[name, v.n, pl.v].join("|")] || {}, p = k.p > 0 ? k.p : pl.p; if (k.off) return "";
        var d = { n: name, vr: v.n, v: pl.v, i: [name, v.n, pl.v].join("|"), p: p };
        return '<a class="sp-row" href="#newplans" data-buy="' + esc(JSON.stringify(d)) + '"><span>' + esc(pl.v) + (pl.m > 1 ? "<small>" + taka(Math.round(p / pl.m)) + " / month</small>" : "") + "</span><b>" + taka(p) + "</b><i>Buy</i></a>";
      }).join(""); if (!rows) return "";
      var badge = (o[[name, v.n, "*"].join("|")] || {}).b || v.tag;
      return '<div class="np-card"><div class="np-h"><h3>' + esc(v.n) + "</h3>" + (badge ? '<span class="np-t">' + esc(badge) + "</span>" : "") + "</div>" + (v.line ? "<p>" + esc(v.line) + "</p>" : "") +
        '<ul class="np-ft">' + v.f.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" + (v.notes && v.notes.length ? '<ul class="np-nt">' + v.notes.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : "") + '<div class="sp-rows">' + rows + "</div></div>";
    }).join(""); if (!cards) return;
    css();
    var sec = document.createElement("section"); sec.className = "sp-sec"; sec.id = "newplans";
    sec.innerHTML = '<div class="sp-wrap"><span class="sp-eyebrow">More plans</span><h2>More ' + esc(name) + ' plans</h2><div class="np-grid">' + cards + "</div></div>";
    var anchor = $("#plans"); if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(sec, anchor.nextSibling); else return;
    if (window.spDecorate) window.spDecorate(sec); // add-to-cart buttons (when the cart script has already run)
  }
  function start() {
    if (window.__NEWP !== undefined || window.__OVR) return go();
    var e = document.createElement("script"); e.src = "/api/catalog?a=ovr"; e.onload = go; document.head.appendChild(e);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
