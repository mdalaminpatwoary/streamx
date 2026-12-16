/* Flash sale slider: with two or more deals the cards sit side by side and swipe (a peek of the next card shows on phones),
   with dots and a slow auto-advance that stops as soon as the visitor touches, hovers or uses it. One deal stays a plain card. */
(function () {
  var timer = 0;
  function init(list) {
    if (!list || !list.parentNode) return;
    clearInterval(timer);
    var par = list.parentNode, old = par.querySelector(":scope>.fl-dots"); if (old) old.remove();
    list.classList.remove("fl-sl");
    var cards = Array.prototype.slice.call(list.children).filter(function (e) { return e.classList.contains("fl-c"); }), n = cards.length;
    if (n < 2) return;
    list.classList.add("fl-sl");
    var dots = document.createElement("div"); dots.className = "fl-dots"; dots.setAttribute("role", "group"); dots.setAttribute("aria-label", "Flash sale deals");
    var cur = 0, stopped = false, hover = false, raf = 0;
    cards.forEach(function (c, i) {
      var b = document.createElement("button"); b.type = "button"; b.setAttribute("aria-label", "Show deal " + (i + 1) + " of " + n);
      b.addEventListener("click", function () { stopped = true; go(i); });
      dots.appendChild(b);
    });
    list.after(dots);
    function mark() { Array.prototype.forEach.call(dots.children, function (b, i) { b.classList.toggle("on", i === cur); if (i === cur) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); }); }
    function nearest() { var x = list.scrollLeft, best = 0, bd = 1e9; cards.forEach(function (c, i) { var d = Math.abs(c.offsetLeft - x); if (d < bd) { bd = d; best = i; } }); return best; }
    function go(i) { cur = i; mark(); try { list.scrollTo({ left: cards[i].offsetLeft, behavior: "smooth" }); } catch (e) { list.scrollLeft = cards[i].offsetLeft; } }
    list.addEventListener("scroll", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { var k = nearest(); if (k !== cur) { cur = k; mark(); } }); }, { passive: true });
    ["pointerdown", "touchstart", "wheel", "keydown"].forEach(function (ev) { list.addEventListener(ev, function () { stopped = true; }, { passive: true }); });
    list.addEventListener("mouseenter", function () { hover = true; }); list.addEventListener("mouseleave", function () { hover = false; });
    mark();
    var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches, vis = true;
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(list);
    if (!calm) timer = setInterval(function () { if (stopped || hover || !vis || document.hidden) return; go((cur + 1) % n); }, 6000);
  }
  window.flSlider = init;
  function auto() { var l = document.querySelector(".hb-flash .fl-list"); if (l) init(l); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto); else auto();
})();
