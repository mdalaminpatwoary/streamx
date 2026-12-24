/* Home page: a sliding "gift a subscription" banner after the Pricing and Combo sections (before Reviews). Three slides (general, birthday/Eid, parents) that auto-advance
   until the visitor touches, hovers or uses it. Each one opens /gift/ with the occasion already chosen. Built with DOM calls (no user data). */
(function () {
  var path = location.pathname.replace(/\/+$/, "");
  if (path !== "" && path !== "/index.html") return;
  var anchor = document.getElementById("reviews"); if (!anchor || document.getElementById("gb")) return;
  var S = [
    { o: "gift", e: "🎁", c: ["netflix", "spotify", "chatgpt"], g: ["#ed3124", "#4f6bff"], k: "New · Gift a subscription", t: "Gift Netflix, Spotify, ChatGPT and more", p: "Pick a plan, add a message and send a private link on WhatsApp." },
    { o: "birthday", e: "🎂", g: ["#f0642b", "#8f5bff"], k: "Birthdays & Eid", t: "Make their special day unforgettable", p: "Pick the date and it opens on the big day, with your message and a little confetti." },
    { o: "parents", e: "💙", g: ["#2f8fe8", "#16a39a"], k: "For Ammu & Abbu", t: "Give your parents their favourite shows", p: "No setup for you, no hassle for them. They claim it in a minute." }
  ];
  var st = document.createElement("style");
  st.textContent = ".gb{max-width:1140px;width:calc(100% - 40px);margin:-30px auto 6px;padding:0}" +
    ".gb-w{position:relative}.gb-l{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;border-radius:16px;-webkit-overflow-scrolling:touch}.gb-l::-webkit-scrollbar{display:none}" +
    ".gb-s{flex:0 0 100%;scroll-snap-align:start;position:relative;overflow:hidden;color:#fff;background:radial-gradient(55% 130% at 88% 50%,color-mix(in srgb,var(--gba) 26%,transparent),transparent 70%),radial-gradient(45% 110% at 0 0,color-mix(in srgb,var(--gbb) 12%,transparent),transparent 65%),linear-gradient(160deg,#1f2550,#12122a);box-shadow:inset 0 0 0 1px rgba(122,140,255,.22);padding:clamp(16px,2.2vw,22px) clamp(20px,3vw,34px);min-height:128px;display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;grid-template-areas:\"tx b ch art\";align-items:center;column-gap:22px;text-decoration:none;isolation:isolate}" +
        ".gb-tx{grid-area:tx;min-width:0}.gb-k{display:inline-block;margin-bottom:6px;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,var(--gba) 22%,rgba(255,255,255,.06));box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);color:#fff;font:800 10.5px Manrope,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}" +
    ".gb-t{margin:0 0 6px;padding:0;text-align:left;color:#fff;font:800 clamp(19px,2.3vw,27px)/1.15 Manrope,system-ui,sans-serif;letter-spacing:-.02em}.gb-t::after{display:none}.gb-p{margin:0;max-width:640px;font:500 clamp(13px,1.3vw,14.5px)/1.5 Manrope,system-ui,sans-serif;color:#c9d0e8}" +
    ".gb-b{grid-area:b;display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:0 16px;border-radius:999px;background:#fff;color:#111;font:800 13.5px Manrope,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)}" +
    ".gb-art{grid-area:art;position:relative;width:clamp(64px,8vw,88px);aspect-ratio:1;display:grid;place-items:center;font-size:clamp(44px,5.4vw,60px);filter:drop-shadow(0 14px 28px color-mix(in srgb,var(--gba) 45%,rgba(0,0,0,.4)));animation:gbfl 4.5s ease-in-out infinite}" +
    ".gb-art i{position:absolute;font-style:normal;font-size:.28em;animation:gbtw 3s ease-in-out infinite}.gb-art i:nth-child(1){left:-4%;top:6%}.gb-art i:nth-child(2){right:-6%;top:30%;animation-delay:-1s}.gb-art i:nth-child(3){left:12%;bottom:-2%;animation-delay:-2s}" +
    "@keyframes gbfl{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-10px) rotate(4deg)}}@keyframes gbtw{0%,100%{opacity:.35;transform:scale(.8)}50%{opacity:1;transform:scale(1.15)}}" +
    ".gb-d{display:flex;justify-content:center;gap:8px;margin-top:10px}.gb-d button{width:8px;height:8px;padding:0;border:0;border-radius:99px;background:rgba(255,255,255,.28);cursor:pointer;transition:width .25s,background .25s}.gb-d button.on{width:26px;background:#ff4f3f}" +
    ".gb-s:focus-visible,.gb-d button:focus-visible{outline:2px solid #fff;outline-offset:3px}" +
    ".gb-ch{grid-area:ch;position:relative;width:136px;height:86px;pointer-events:none}.gb-ch img{position:absolute;width:46px;height:46px;border-radius:14px;box-shadow:0 14px 26px -8px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.22);transform:rotate(var(--r));animation:gbch 5s ease-in-out infinite}" +
    "@keyframes gbch{0%,100%{transform:translateY(0) rotate(var(--r))}50%{transform:translateY(-8px) rotate(var(--r))}}" +
    ".gb-ch img:nth-child(1){left:0;top:26px;--r:-10deg}.gb-ch img:nth-child(2){left:42px;top:2px;--r:7deg;animation-delay:-1.6s}.gb-ch img:nth-child(3){left:84px;top:34px;--r:-5deg;animation-delay:-3.2s}" +
    "@media(max-width:1060px){.gb-ch{display:none}}@media(max-width:700px){.gb-s{grid-template-columns:minmax(0,1fr) auto;grid-template-areas:\"tx art\" \"b art\";row-gap:12px;align-items:center}.gb-b{justify-self:start}}" +
    "@media(max-width:560px){.gb-s{min-height:0;padding:16px 16px;column-gap:10px}.gb-art{width:62px;font-size:42px}.gb-b{min-height:38px;padding:0 14px}}" +
    "@media(prefers-reduced-motion:reduce){.gb-art,.gb-art i,.gb-ch img{animation:none}}";
  document.head.appendChild(st);
  var sec = document.createElement("section"); sec.className = "gb"; sec.id = "gb"; sec.setAttribute("aria-label", "Gift a subscription");
  var w = document.createElement("div"); w.className = "gb-w"; var list = document.createElement("div"); list.className = "gb-l";
  var dots = document.createElement("div"); dots.className = "gb-d"; dots.setAttribute("role", "group"); dots.setAttribute("aria-label", "Banner slides");
  function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var slides = S.map(function (s, i) {
    var a = mk("a", "gb-s"); a.href = "/gift/?o=" + s.o; a.style.setProperty("--gba", s.g[0]); a.style.setProperty("--gbb", s.g[1]);
    var tx = mk("div", "gb-tx"); tx.appendChild(mk("span", "gb-k", s.k)); tx.appendChild(mk("h2", "gb-t", s.t)); tx.appendChild(mk("p", "gb-p", s.p));
    var b = mk("span", "gb-b", "Send a gift →");
    var art = mk("div", "gb-art"); art.setAttribute("aria-hidden", "true"); art.appendChild(mk("i", null, "✨")); art.appendChild(mk("i", null, "🎉")); art.appendChild(mk("i", null, "✨")); art.appendChild(document.createTextNode(s.e));
    if (s.c) { var ch = mk("div", "gb-ch"); ch.setAttribute("aria-hidden", "true"); s.c.forEach(function (n) { var im = document.createElement("img"); im.src = "/assets/img/logos/" + n + ".svg"; im.alt = ""; im.width = 62; im.height = 62; im.loading = "lazy"; ch.appendChild(im); }); a.appendChild(ch); }
    a.appendChild(tx); a.appendChild(b); a.appendChild(art); list.appendChild(a);
    var d = mk("button"); d.type = "button"; d.setAttribute("aria-label", "Show slide " + (i + 1) + " of " + S.length); dots.appendChild(d); return a;
  });
  w.appendChild(list); sec.appendChild(w); sec.appendChild(dots); anchor.parentNode.insertBefore(sec, anchor);
  var cur = 0, stopped = false, hover = false, raf = 0;
  function mark() { Array.prototype.forEach.call(dots.children, function (b, i) { b.classList.toggle("on", i === cur); }); }
  function go(i) { cur = i; mark(); try { list.scrollTo({ left: slides[i].offsetLeft, behavior: "smooth" }); } catch (e) { list.scrollLeft = slides[i].offsetLeft; } }
  Array.prototype.forEach.call(dots.children, function (b, i) { b.addEventListener("click", function () { stopped = true; go(i); }); });
  list.addEventListener("scroll", function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { var k = Math.round(list.scrollLeft / Math.max(1, slides[1].offsetLeft - slides[0].offsetLeft)); if (k !== cur && k >= 0 && k < S.length) { cur = k; mark(); } }); }, { passive: true });
  ["pointerdown", "touchstart", "wheel", "keydown"].forEach(function (ev) { list.addEventListener(ev, function () { stopped = true; }, { passive: true }); });
  sec.addEventListener("mouseenter", function () { hover = true; }); sec.addEventListener("mouseleave", function () { hover = false; });
  mark();
  if (!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) {
    setInterval(function () { if (stopped || hover || document.hidden) return; go((cur + 1) % S.length); }, 5200);
  }
})();
