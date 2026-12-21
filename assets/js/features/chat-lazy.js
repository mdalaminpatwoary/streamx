/* Chat assistant: loaded after the page has finished, so the page itself paints first.
   Starts on the first touch / scroll / key press, or when the browser is idle after load, or at once if the chat button is tapped. */
(function () {
  var root = document.getElementById("cw"); if (!root) return;
  /* weak devices: no chat (the phone tab bar then keeps its WhatsApp button). Phones get the chat through the tab bar's Chat button; the floating bubble is hidden there. */
  var lite = document.documentElement.classList.contains("lite"), phone = matchMedia("(max-width:640px)").matches;
  if (lite && !phone) { root.remove(); return; }   // weak desktops: no chat. Weak phones keep it, but it loads only when "Ask AI" is tapped
  var btn = document.getElementById("cwBtn"), bubble = document.getElementById("cwBubble");
  var started = false, ready = null, wantOpen = false, lean = !!window.spData, cssP = null, avP = null;
  var CSS = "/assets/css/components/chatbot.css?v=44";
  var JS = ["/assets/js/features/chatbot.js?v=20261221zi", "/assets/js/features/chat-avatar.js?v=20261218a"];
  function loadCss() { return cssP || (cssP = new Promise(function (ok) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = CSS; l.onload = l.onerror = ok; document.head.appendChild(l); })); }
  function put(src) { return new Promise(function (ok) { var s = document.createElement("script"); s.src = src; s.onload = s.onerror = ok; document.body.appendChild(s); }); }
  /* Pages that fetch their catalog on demand: the small avatar/button script loads when idle; the assistant (which needs the catalog) only when its button is tapped. */
  function avatarOnly() { return avP || (avP = Promise.all([loadCss(), put(JS[1])])); }
  function load() {
    if (started) return ready; started = true;
    ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (t) { removeEventListener(t, load, true); removeEventListener(t, idleLoad, true); });
    var css = loadCss();
    var js = (lean ? [JS[0]].concat(avP ? [] : [JS[1]]) : JS).reduce(function (p, src) { return p.then(function () { return put(src); }); }, window.spData ? window.spData() : Promise.resolve());
    ready = Promise.all([css, js]).then(function () {
      if (!window.sxBot) {   /* a script did not arrive (slow or dropped connection): say so, and let the next tap try again instead of staying dead */
        if (wantOpen) note("Chat could not load. Check your connection and tap Chat again.", 4500);
        started = false; ready = null; cssP = null; avP = null; wantOpen = false;
        [].forEach.call(document.querySelectorAll('script[src*="/features/chat"]'), function (n) { n.remove(); });
        return;
      }
      btn && btn.removeEventListener("click", early, true); bubble && bubble.removeEventListener("click", early, true);
      if (wantOpen) { note(""); window.sxBot.open(); }
    });
    return ready;
  }
  /* Tiny message shown at once when Chat is tapped, so a slow connection never looks like nothing happened (the chat styles are not loaded yet, so it is styled inline). */
  var toast = null, toastT = 0;
  function note(msg, ms) {
    clearTimeout(toastT);
    if (!msg) { if (toast) { toast.remove(); toast = null; } return; }
    if (!toast) { toast = document.createElement("div"); toast.setAttribute("role", "status"); toast.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:2147483000;max-width:88vw;padding:11px 18px;border-radius:99px;background:rgba(18,20,36,.96);color:#fff;font:600 14px/1.3 system-ui,sans-serif;border:1px solid rgba(255,255,255,.16);box-shadow:0 12px 30px rgba(0,0,0,.45);text-align:center"; document.body.appendChild(toast); }
    toast.textContent = msg; if (ms) toastT = setTimeout(function () { note(""); }, ms);
  }
  /* If the button is tapped before the chat has loaded, load it and open it as soon as it is ready. */
  function early(e) { if (e.target.closest && e.target.closest("#cwX")) return; e.preventDefault(); e.stopPropagation(); wantOpen = true; if (!window.sxBot) note("Opening chat\u2026"); load(); }
  btn && btn.addEventListener("click", early, true); bubble && bubble.addEventListener("click", early, true);
  if (lite) return;   // weak phones: nothing loads until the Ask AI button is tapped (early() then loads and opens the chat)
  if (lean) { (window.requestIdleCallback || function (f) { setTimeout(f, 800); })(function () { if (!started) avatarOnly(); }, { timeout: 3000 }); return; }
  /* Touch / scroll / key: load when the browser is idle (not in the middle of the first scroll). The chat button itself still opens it at once (early()). */
  function idleLoad() { ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (t) { removeEventListener(t, idleLoad, true); }); setTimeout(function () { (window.requestIdleCallback || function (f) { f(); })(load, { timeout: 5000 }); }, 3000); }
  ["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (t) { addEventListener(t, idleLoad, { capture: true, once: true, passive: true }); });
  function later() { setTimeout(function () { (window.requestIdleCallback || function (f) { f(); })(load, { timeout: 4000 }); }, 10000); }   // not in the first seconds: the page stays free for the visitor; touch/scroll/key or the chat button still start it at once
  /* weak phones (lite mode): wait for the first touch instead of loading the chat on idle */
  if (document.documentElement.classList.contains("lite")) return;
  if (document.readyState === "complete") later(); else addEventListener("load", later);
})();
