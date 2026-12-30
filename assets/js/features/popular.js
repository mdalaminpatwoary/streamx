/* Footer "Popular": the services StreamX sells most (from /api/catalog?a=popular). The links already in the page stay if this cannot load. */
(function () {
  var h = [].slice.call(document.querySelectorAll("footer h4")).filter(function (x) { return x.textContent.trim() === "Popular"; })[0];
  if (!h) return;
  var col = h.parentNode, old = [].slice.call(col.querySelectorAll("a"));
  if (!old.length) return;
  var cls = old[0].className, plan = !!old[0].getAttribute("data-plan"), esc = function (t) { return String(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var run = function () {
    fetch("/api/catalog?a=popular").then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var l = d && d.list; if (!l || l.length < 3) return;
      old.forEach(function (a) { a.remove(); });
      col.insertAdjacentHTML("beforeend", l.map(function (x) { return '<a class="' + esc(cls) + '" href="/services/' + esc(x.s) + '/"' + (plan ? ' data-plan="' + esc(x.n) + '"' : "") + "><b>" + esc(x.l) + "</b></a>"; }).join(""));
    }).catch(function () {});
  };
  (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(run);
})();
