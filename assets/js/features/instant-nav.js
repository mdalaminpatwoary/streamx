/* Starts loading a page the moment a visitor touches or points at its link, so it opens almost instantly.
   The page is fetched like a normal visit (the service worker saves it), never on Data Saver / slow connections, only for public pages. */
(function () {
  var c = navigator.connection || {};
  if (c.saveData || /(^|-)2g$/.test(c.effectiveType || "") || !window.fetch) return;
  var OK = /^\/(services|explore|top-rated|about|faq)(\/|$)/, done = {}, timer = 0;
  function target(e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return "";
    var u; try { u = new URL(a.href, location.href); } catch (x) { return ""; }
    if (u.origin !== location.origin || !OK.test(u.pathname) || u.pathname === location.pathname) return "";
    return u.pathname + u.search;
  }
  function go(p) {
    if (!p || done[p]) return; done[p] = 1;
    fetch(p, { credentials: "same-origin", priority: "low", headers: { Accept: "text/html" } }).catch(function () { delete done[p]; });
  }
  addEventListener("touchstart", function (e) { go(target(e)); }, { passive: true, capture: true });
  addEventListener("mousedown", function (e) { go(target(e)); }, { capture: true });
  addEventListener("mouseover", function (e) { var p = target(e); clearTimeout(timer); if (p) timer = setTimeout(function () { go(p); }, 90); }, { passive: true, capture: true });
})();
