/* Scroll story: scrolling the tall section pans a stage of six chained scenes. Without this script, or with reduced motion, the page just shows the list of steps. */
(function () {
  "use strict";
  /* Prices roll from the old number to the new one (only the text changes; honours reduced motion) */
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function num(x) { return parseInt(String(x).replace(/[^\d]/g, ""), 10) || 0; }
  function countTo(el, from, text) {
    var to = num(text), pre = String(text).replace(/[\d,\s].*$/, "");
    if (el._cu) cancelAnimationFrame(el._cu);
    if (calm || from === to || !from) { el.textContent = text; return; }
    var t0 = null, D = 520;
    (function step(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min(1, (ts - t0) / D), e = 1 - Math.pow(1 - k, 3), v = Math.round(from + (to - from) * e);
      el.textContent = k >= 1 ? text : pre + v.toLocaleString("en-US");
      if (k < 1) el._cu = requestAnimationFrame(step); else el._cu = 0;
    })(performance.now());
  }
  (function () {
    var card = document.querySelector(".nf-card"); if (!card) return;
    var lab = null, out = null, bs = [].slice.call(card.querySelectorAll(".nfc-seg button"));
    bs.forEach(function (b) { b.addEventListener("click", function () {
      bs.forEach(function (x) { var on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
       var dv = card.querySelector(".nfc-dev"); if (dv) dv.setAttribute("data-tv", b.getAttribute("data-tv") || "0");  var gt = card.querySelector(".nfc-gt"), nm = (b.textContent || "").trim(); if (gt && !/^(See what we offer)/.test(gt.textContent)) gt.textContent = /^[\d$]/.test(nm) ? "See plans & prices" : "See " + nm + " plans"; var fo = card.querySelector(".nfc-price span"); if (fo) fo.textContent = b.getAttribute("data-f") || ""; var bl = document.getElementById("spBuyL"), bp = document.getElementById("spBuyP"); if (bl && bp) { bl.textContent = b.firstChild.textContent.trim() + (b.querySelector(".ed") ? " Edition" : "") + " · " + (bs.indexOf(b) ? "price" : "from"); bp.textContent = b.getAttribute("data-p"); } out.classList.remove("pop"); void out.offsetWidth; out.classList.add("pop");
    }); });
  })();
  (function () {
    var ban = document.querySelector(".nfc-ban"); if (!ban) return;
    var sl = [].slice.call(ban.querySelectorAll(".nfa-s")), ds = [].slice.call(ban.querySelectorAll(".nfa-dots button")), ar = [].slice.call(ban.querySelectorAll(".nfa-a")), at = 0, tm = 0;
    function show(i) { at = (i + sl.length) % sl.length; sl.forEach(function (x, k) { x.classList.toggle("on", k === at); }); ds.forEach(function (x, k) { x.classList.toggle("on", k === at); }); ar.forEach(function (x, k) { x.classList.toggle("on", k === at); }); }
    function stop() { if (tm) { clearInterval(tm); tm = 0; } }
    function restart() { var d = ds[at]; if (!d) return; d.classList.remove("on"); void d.offsetWidth; d.classList.add("on"); }
    function play() { stop(); restart(); if (window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches) return; tm = setInterval(function () { if (!document.hidden) show(at + 1); }, 6500); }
    ds.forEach(function (d, k) { d.addEventListener("click", function () { show(k); play(); }); });
    ban.addEventListener("pointerenter", stop); ban.addEventListener("pointerleave", play); play();
  })();
  (function () {
    var st = document.querySelector(".nfc-brand"); if (!st || !window.matchMedia || !matchMedia("(hover:hover)").matches) return;
    st.addEventListener("pointermove", function (e) { var r = st.getBoundingClientRect(); st.classList.add("is-aim"); st.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%"); st.style.setProperty("--my", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%"); });
    st.addEventListener("pointerleave", function () { st.classList.remove("is-aim"); st.style.removeProperty("--mx"); st.style.removeProperty("--my"); });
  })();
  (function () {
    var card = document.querySelector(".nf-card"), go = card && card.querySelector(".nfc-go"); if (!go) return;
    go.addEventListener("click", function (e) {
      var bs = [].slice.call(card.querySelectorAll(".nfc-seg button")), i = bs.findIndex(function (x) { return x.classList.contains("on"); }), cs = document.querySelectorAll(".nfp-card"), c = i > -1 && cs[i];
      if (!c) return; e.preventDefault(); c.scrollIntoView({ behavior: "smooth", block: "center" });
      setTimeout(function () { c.classList.add("nfp-hl"); setTimeout(function () { c.classList.remove("nfp-hl"); }, 1800); }, 500);
    });
  })();
  (function () {
    var g = document.querySelector(".nfp-grid"), tabs = [].slice.call(document.querySelectorAll(".nfp-dur button")); if (!g || !tabs.length) return;
    tabs.forEach(function (t) { t.addEventListener("click", function () {
      tabs.forEach(function (x) { var on = x === t; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
      var oldK = g.getAttribute("data-d"), newK = t.getAttribute("data-k"), before = [].map.call(g.querySelectorAll(".nfp-card"), function (c) { var b = c.querySelector('.nfp-pr[data-k="' + oldK + '"] b'); return b ? num(b.getAttribute("data-t") || b.textContent) : 0; });
      g.setAttribute("data-d", newK);
      [].forEach.call(g.querySelectorAll(".nfp-card"), function (c, i) { var b = c.querySelector('.nfp-pr[data-k="' + newK + '"] b'); if (!b) return; if (!b.getAttribute("data-t")) b.setAttribute("data-t", b.textContent); countTo(b, before[i], b.getAttribute("data-t")); });
    }); });
  })();
  (function () {
    var sh, last;
    function vis(root, sel) { var l = root.querySelectorAll(sel); for (var i = 0; i < l.length; i++) if (l[i].offsetParent !== null) return l[i]; return null; }
    function make() {
      sh = document.createElement("div"); sh.className = "nfs"; sh.hidden = true;
      sh.innerHTML = '<div class="nfs-bg" data-c></div><div class="nfs-p" role="dialog" aria-modal="true" aria-label="Plan details"><button type="button" class="nfs-x" data-c aria-label="Close">\u2715</button><div class="nfs-b"></div></div>';
      document.body.appendChild(sh);
      sh.addEventListener("click", function (e) { var t = e.target; if (t.closest && (t.closest("[data-c]") || t.closest("[data-buy]"))) shut(); });
    }
    function shut() { if (!sh || sh.hidden) return; sh.classList.remove("on"); sh.hidden = true; document.documentElement.classList.remove("nfs-lock"); if (last) { try { last.focus(); } catch (e) {} } }
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") shut(); });
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest(".nfp-all"); if (!btn) return;
      var card = btn.closest(".nfp-card"), tpl = card && card.querySelector("template.nfp-full"); if (!tpl) return;
      if (!sh) make(); last = btn;
      var tag = card.querySelector(".nfp-tag"), pr = vis(card, ".nfp-pr"), sv = card.querySelector(".nfc2-save"), dv = card.querySelector(".nfc-dev"), by = vis(card, ".nfp-act a[data-buy]");
      sh.querySelector(".nfs-b").innerHTML =
        '<div class="nfs-h">' + (tag ? '<span class="nfp-tag">' + tag.textContent + '</span>' : "") + '<h3>' + card.querySelector("h3").textContent + '</h3></div>' +
        '<div class="nfs-pr">' + (pr ? pr.outerHTML : "") + (sv ? sv.outerHTML : "") + '</div>' +
        (dv ? dv.outerHTML : "") +
        '<span class="nfs-t">Everything included</span>' + tpl.innerHTML +
        (by ? '<div class="nfp-acts"><div class="nfp-act">' + by.outerHTML + '</div></div>' : "");
      sh.hidden = false; document.documentElement.classList.add("nfs-lock");
      requestAnimationFrame(function () { sh.classList.add("on"); sh.querySelector(".nfs-x").focus(); });
    });
  })();
  (function () {
    /* FAQ: smooth open and close */
    var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    [].forEach.call(document.querySelectorAll(".nf #faq .sp-faq"), function (d) {
      var sm = d.querySelector("summary"), p = d.querySelector("p"), run = null;
      if (!sm || !p || !d.animate) return;
      sm.addEventListener("click", function (e) {
        if (calm) return;
        e.preventDefault();
        if (run) run.cancel();
        var opening = !d.open;
        if (opening) d.open = true;
        var h = p.offsetHeight;
        var from = opening ? 0 : h, to = opening ? h : 0;
        p.style.overflow = "hidden";
        run = p.animate([{ height: from + "px", opacity: opening ? 0 : 1 }, { height: to + "px", opacity: opening ? 1 : 0 }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
        run.onfinish = run.oncancel = function () { run = null; p.style.overflow = ""; if (!opening) d.open = false; };
      });
    });
  })();
  (function () {
    /* looping animations only run while their section is on (or just off) the screen */
    if (!("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle("nfx-off", !e.isIntersecting); }); }, { rootMargin: "160px 0px" });
    [].forEach.call(document.querySelectorAll(".nf .sp-hero, .nf main > section, .nf main section.sp-sec"), function (s) { io.observe(s); });
  })();
  (function () {
    var hero = document.querySelector(".nf .sp-hero"); if (!hero || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (es) { document.body.classList.toggle("nf-hero", es[0].isIntersecting); }, { threshold: .2 }).observe(hero);
  })();
})();
