/* Updates the prices already printed in a static service page to match Admin > Products (window.__OVR).
   Each plan row carries its own data-buy="{i:'Product|Variant|Plan', p:price}". Runs after the page is ready. */
(function () {
  function go() {
    var o = window.__OVR; if (!o) return;
    var fmt = function (n) { return "৳" + Number(n).toLocaleString("en-US"); };
    [].slice.call(document.querySelectorAll("[data-buy]")).forEach(function (el) {
      var d; try { d = JSON.parse(el.getAttribute("data-buy")); } catch (e) { return; }
      var k = o[d.i]; if (!k) return;
      var act = el.closest(".nfp-act"), card = el.closest(".nfp-card"), npr = card && act ? card.querySelector('.nfp-pr[data-k="' + act.getAttribute("data-k") + '"]') : null;
      var mo = (function (v) { var m = /(\d+)\s*Month/i.exec(v) || null, y = /(\d+)\s*Year/i.exec(v); return m ? +m[1] : y ? +y[1] * 12 : 1; })(d.v || "");
      if (k.off) {
        if (npr) { npr.classList.add("nfp-ask"); var nb = npr.querySelector("b"), ns = npr.querySelector("span"); if (nb) nb.textContent = "Sold out"; if (ns) ns.textContent = "Price on WhatsApp"; var at = el.querySelector("span"); if (at) at.textContent = "Ask on WhatsApp"; }
        el.removeAttribute("data-buy"); el.classList.add("is-off");
        var b = el.querySelector("b"), i = el.querySelector("i"), sm = el.querySelector("small");
        if (b) b.textContent = "Sold out"; if (i) i.textContent = "Ask"; if (sm) sm.remove();
        if (window.WA_NUMBER) { el.href = "https://wa.me/" + window.WA_NUMBER + "?text=" + encodeURIComponent("Hi StreamX! Is " + d.i.split("|")[0] + " (" + d.i.split("|").slice(1).join(" · ") + ") available?"); el.target = "_blank"; el.rel = "noopener"; }
        return;
      }
      if (k.p > 0 && k.p !== d.p) {
        var pb = el.querySelector("b"); if (pb) { if (pb.querySelector("em") && pb.firstChild && pb.firstChild.nodeType === 3) pb.firstChild.nodeValue = fmt(k.p); else pb.textContent = fmt(k.p); }
        if (k.was > 0) { var so = (npr || el).querySelector("s"), su = (npr || el).querySelector("u"); if (so) so.textContent = fmt(k.was); if (su) su.textContent = "Save " + fmt(k.was - k.p); }   /* a running offer: the struck-through price is the regular price and the saving follows it */
        if (npr) { var nb2 = npr.querySelector("b"), ns2 = npr.querySelector("span"); if (nb2) nb2.textContent = fmt(k.p); if (ns2 && mo > 1) ns2.textContent = fmt(Math.round(k.p / mo)) + " / month"; }
        var sm2 = el.querySelector("small"), m = el.querySelector("span") && /(\d+)\s*Month|(\d+)\s*Year/i.exec(el.querySelector("span").textContent);
        if (sm2 && m) { var mo = m[1] ? +m[1] : +m[2] * 12; if (mo > 1) sm2.textContent = fmt(Math.round(k.p / mo)) + " / month"; }
        d.p = k.p; el.setAttribute("data-buy", JSON.stringify(d));
      }
    });
    // Variant badges
    [].slice.call(document.querySelectorAll(".sp-vcard,.nfp-card")).forEach(function (c) {
      var h = c.querySelector(".sp-vh h3,header h3"), r = c.querySelector("[data-buy]"); if (!h || !r) return;
      var d; try { d = JSON.parse(r.getAttribute("data-buy")); } catch (e) { return; }
      var parts = d.i.split("|"), t = o[d.i] && o[d.i].pb ? o[d.i] : o[parts[0] + "|" + parts[1] + "|*"]; if (!t || !t.b) return;
      if (!(o[d.i] && o[d.i].pb) && parts[1] === "Packs" && [].some.call(document.querySelectorAll("[data-buy]"), function (q) { try { return !!(o[JSON.parse(q.getAttribute("data-buy")).i] || {}).pb; } catch (e) { return false; } })) return;   /* Entertainment Combo: an offer on one pack puts its badge on that pack only */
      var story = !!c.querySelector("header .nfp-tag") || c.classList.contains("nfp-card"), tg = c.querySelector(".sp-vh .sp-tag,header .nfp-tag"); if (!tg) { tg = document.createElement("span"); tg.className = story ? "nfp-tag" : "sp-tag"; (c.querySelector(".sp-vh") || c.querySelector("header")).appendChild(tg); } tg.textContent = t.b;
    });
  }
  function start() {
    if (window.__OVR) return go();
    var e = document.createElement("script"); e.src = "/api/catalog?a=ovr"; e.onload = go; document.head.appendChild(e); // edge-cached, a few hundred bytes
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
