/* Home page Rewards section: the "Top top-up users" board loads when the section scrolls near the screen. Public data only (masked names, prizes). The section is always visible; this only fills in the names. */
(function () {
  var sec = document.getElementById("rewards"); if (!sec) return;
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  function paint(t) {
    if (!t || !t.board || !t.prizes) return;
    var left = 0; try { var n = new Date(Date.now() + 6 * 3600000), e = t.ends.split("-"); left = Math.round((Date.UTC(+e[0], +e[1] - 1, +e[2]) - Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate())) / 86400000) + 1; } catch (x) {}
    var sub = document.getElementById("tbhSub"); if (sub) sub.textContent = t.month + (left > 0 ? " · " + (left <= 1 ? "Ends today" : left + " days left") : "") + ". Add balance, climb the board, win more balance.";
    var h = ""; for (var i = 0; i < 3; i++) { var r = t.board[i]; h += '<li' + (r ? "" : ' class="open"') + '><span class="tbh-rk">' + (i + 1) + '</span><span class="tbh-nm">' + (r ? esc(r.name) : (i === 0 ? "Be the first" : "Open")) + '</span><b class="tbh-pz">\u09f3' + (+t.prizes[i] || 0) + "</b></li>"; }
    document.getElementById("tbhList").innerHTML = h;
  }
  function load() { fetch("/api/catalog?a=board").then(function (r) { return r.ok ? r.json() : null; }).then(paint).catch(function () {}); }
  if ("IntersectionObserver" in window) { var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "600px 0px" }); io.observe(sec); }
  else load();
})();
