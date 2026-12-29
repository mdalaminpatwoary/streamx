/* "Install StreamX" prompt. Android / Chrome / Edge: one tap opens the browser's own install box. iPhone Safari: shows the two steps (Apple allows no button).
   Shown at most once every 14 days, only on phones, never inside the installed app. Any link or button with data-install also opens it. */
(function () {
  var KEY = "sx_inst", DAY = 864e5, deferred = null, box = null, shown = false;
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var standalone = function () { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; };
  if (standalone() || ls.get(KEY) === "done") {
    /* Already installed: the front page section still shows on phones, with the button turned into an "installed" state */
    var isPhone = window.matchMedia && matchMedia("(max-width:820px)").matches;
    [].forEach.call(document.querySelectorAll("[data-install-sec]"), function (e) {
      e.hidden = !isPhone; if (!isPhone) return;
      var g = e.querySelector("[data-install]"), n = e.querySelector(".app2-note");
      if (g) { g.removeAttribute("data-install"); g.disabled = true; g.classList.add("done"); g.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>StreamX is installed'; }
      if (n) n.textContent = "You are all set. Open StreamX from your home screen any time.";
    });
    /* Browsers give no uninstall event. Chrome and Edge only offer the install prompt when the app is NOT installed, so if it
       arrives in a normal tab the saved "installed" flag is stale (the app was removed): clear it and reload once to show Install again. */
    if (!standalone()) window.addEventListener("beforeinstallprompt", function () {
      try { if (sessionStorage.getItem("sx_inst_reset")) return; sessionStorage.setItem("sx_inst_reset", "1"); } catch (e) { return; }
      ls.set(KEY, ""); location.reload();
    });
    return;
  }
  var ua = navigator.userAgent || "", ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var phone = function () { return window.matchMedia && matchMedia("(max-width:820px)").matches; };
  /* The top bar's Install button (nav-tabs.js) shows when window.sxCanInstall is true; this file tells it when that changes. */
  var tell = function (v) { window.sxCanInstall = !!v; try { document.dispatchEvent(new Event("sx:install")); } catch (e) {} };
  /* "Take StreamX with you" section on the front page: shown on every phone that has not installed the app */
  var secs = function () { var on = !!window.sxCanInstall && window.matchMedia && matchMedia("(max-width:820px)").matches; [].forEach.call(document.querySelectorAll("[data-install-sec]"), function (e) { e.hidden = !on; }); };
  document.addEventListener("sx:install", secs);
  if (phone()) window.sxCanInstall = true;   /* any phone that has not installed the app sees the install UI; browsers without a native prompt get the manual steps */
  secs();
  try { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(function () {}); } catch (e) {}

  function css() {
    if (document.getElementById("sxi-css")) return;
    var s = document.createElement("style"); s.id = "sxi-css";
    s.textContent = ".sxi{position:fixed;left:max(12px,env(safe-area-inset-left,0px));right:max(12px,env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:70;max-width:460px;margin:0 auto;display:flex;align-items:center;gap:12px;padding:12px 12px 12px 14px;border-radius:20px;border:1px solid rgba(255,255,255,.14);background:linear-gradient(135deg,rgba(237,49,36,.2),rgba(16,20,42,.97) 55%),#10142a;box-shadow:0 18px 50px -12px rgba(0,0,0,.75);color:#fff;font-family:Manrope,system-ui,sans-serif;animation:sxiUp .5s cubic-bezier(.2,.9,.3,1) both}"
      + ".sxi img{flex:none;width:44px;height:44px;border-radius:12px}.sxi-t{flex:1;min-width:0}.sxi-t b{display:block;font-size:14.5px;line-height:1.25}.sxi-t span{display:block;margin-top:2px;font-size:12.5px;line-height:1.4;color:#b4bcd6}"
      + ".sxi-go{flex:none;min-height:40px;padding:0 18px;border:0;border-radius:999px;background:linear-gradient(135deg,#ed3124,#ff5a4a);color:#fff;font:800 14px Manrope,system-ui,sans-serif;cursor:pointer}.sxi-x{flex:none;width:32px;height:32px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#c3cae3;font-size:15px;line-height:1;cursor:pointer}"
      + ".sxi-go:focus-visible,.sxi-x:focus-visible{outline:2px solid #fff;outline-offset:2px}.sxi ol{margin:6px 0 0;padding-left:18px;font-size:12.5px;line-height:1.5;color:#dfe4f5}.sxi ol svg{width:14px;height:14px;vertical-align:-2px}"
      + "@keyframes sxiUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){.sxi{animation:none}}";
    document.head.appendChild(s);
  }
  function close(remember) { if (box) { box.remove(); box = null; } shown = false; if (remember) ls.set(KEY, String(Date.now())); }
  function build(steps) {
    css(); close(false); shown = true;
    box = document.createElement("aside"); box.className = "sxi"; box.setAttribute("aria-label", "Install the StreamX app");
    var im = document.createElement("img"); im.src = "/assets/img/pwa/icon-192.png"; im.alt = ""; im.width = 44; im.height = 44; box.appendChild(im);
    var t = document.createElement("div"); t.className = "sxi-t"; var b = document.createElement("b"); b.textContent = "Install StreamX"; t.appendChild(b);
    if (steps) {
      var ol = document.createElement("ol"), a = document.createElement("li"), c = document.createElement("li");
      a.innerHTML = 'Tap Share <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg> in Safari'; c.textContent = "Choose \u201cAdd to Home Screen\u201d";
      ol.appendChild(a); ol.appendChild(c); t.appendChild(ol);
    } else { var s = document.createElement("span"); s.textContent = "Opens full screen, no app store needed."; t.appendChild(s); }
    box.appendChild(t);
    if (!steps) { var g = document.createElement("button"); g.type = "button"; g.className = "sxi-go"; g.textContent = "Install"; g.onclick = install; box.appendChild(g); }
    var x = document.createElement("button"); x.type = "button"; x.className = "sxi-x"; x.setAttribute("aria-label", "Not now"); x.textContent = "\u2715"; x.onclick = function () { close(true); }; box.appendChild(x);
    document.body.appendChild(box);
  }
  function install() {
    if (!deferred) { if (ios) build(true); return; }
    var p = deferred; deferred = null; tell(true);
    try { p.prompt(); p.userChoice.then(function (r) { if (r && r.outcome === "accepted") { ls.set(KEY, "done"); close(false); } else close(true); }).catch(function () { close(true); }); } catch (e) { close(true); }
  }
  function recent() { var v = +ls.get(KEY); return v && Date.now() - v < 14 * DAY; }
  function offer() { if (window.sxMenuInstall) return; if (shown || recent() || !phone() || standalone()) return; if (deferred) build(false); else if (ios) build(true); }
  function later() { var n = (+ls.get("sx_inst_n") || 0) + 1; ls.set("sx_inst_n", String(n)); setTimeout(offer, n >= 2 ? 8000 : 30000); }

  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferred = e; tell(true); });
  window.addEventListener("appinstalled", function () { ls.set(KEY, "done"); close(false); tell(false); });
  document.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("[data-install]"); if (a) { e.preventDefault(); if (deferred) install(); else if (ios) build(true); else { css(); build(false); if (box) { var g = box.querySelector(".sxi-go"); if (g) g.remove(); var sp = box.querySelector(".sxi-t span"); if (sp) sp.textContent = "Open your browser menu and choose \u201cInstall app\u201d or \u201cAdd to Home screen\u201d."; } } } });
  if (document.readyState === "complete") later(); else window.addEventListener("load", later);
})();
