/* Quietly saves the rest of the site on the visitor's device after the home page has finished loading, so the next pages open fast.
   Runs only when the browser is idle, never on Data Saver, 2G/3G or slow connections, and never touches prices, accounts or orders. */
(function () {
  if (!("serviceWorker" in navigator) || !window.caches) return;
  var c = navigator.connection || {};
  if (c.saveData || /(^|-)[23]g$/.test(c.effectiveType || "") || (c.downlink && c.downlink < 1.5)) return;   // only on a fast connection: this is about 1 MB of background downloads
  var idle = window.requestIdleCallback || function (f) { return setTimeout(function () { f({ timeRemaining: function () { return 20; } }); }, 1500); };
  var PAGES = ["/", "/services/", "/explore/", "/top-rated/", "/about/", "/faq/"];
  function start() {
    navigator.serviceWorker.register("/sw.js").then(function () { return navigator.serviceWorker.ready; }).then(function () {
      var links = [].slice.call(document.querySelectorAll('a[href^="/services/"]')).map(function (a) { return a.getAttribute("href"); });
      var pages = PAGES.concat(links.filter(function (h, i) { return h.split("#")[0].length > 10 && links.indexOf(h) === i; }).slice(0, 12));
      var seen = {}, queue = [], busy = 0;
      var add = function (u) { if (!seen[u]) { seen[u] = 1; queue.push(u); } };
      var pump = function () {
        if (busy >= 2 || !queue.length) return;
        var u = queue.shift(); busy++;
        idle(function () {
          fetch(u, { priority: "low", credentials: "same-origin", headers: /\.html?$|\/$/.test(u.split("?")[0]) ? { Accept: "text/html" } : {} }).then(function (r) { return /\.html?$|\/$/.test(u.split("?")[0]) && r.ok ? r.text() : ""; })
            .then(function (t) { (t.match(/(?:href|src)="\/?assets\/[^"]+"/g) || []).forEach(function (m) { add("/" + m.replace(/^(?:href|src)="\/?/, "").replace(/"$/, "")); }); })
            .catch(function () {}).then(function () { busy--; pump(); pump(); });
        });
      };
      pages.forEach(add); pump(); pump();
    }).catch(function () {});
  }
  if (document.readyState === "complete") idle(start); else addEventListener("load", function () { setTimeout(function () { idle(start); }, 2500); });
})();
