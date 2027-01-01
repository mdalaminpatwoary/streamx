/* Highlighted banner for a time-limited percentage sale. The sale itself (prices, dates) lives on the server (api/_sale.js) and arrives as window.__SALE
   with the price overrides, so the banner and the prices always agree and both disappear when the sale ends. */
(function () {
  var path = location.pathname.replace(/\/+$/, ""), slug = path.split("/").pop();
  var home = path === "" || path === "/index.html", hub = path === "/services", svc = /^\/services\/[^/]+$/.test(path) && !hub;
  if (!home && !hub && !svc) return;
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var sl = function (n) { return String(n).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace(/^gemini-plus$/, "gemini"); };
  function css() {
    if (document.getElementById("sbCss")) return;
    var s = document.createElement("style"); s.id = "sbCss";
    s.textContent = ".sb{max-width:1180px;margin:18px auto;padding:0 clamp(14px,3vw,20px)}" +
      ".sb-c{position:relative;overflow:hidden;border-radius:26px;color:#fff;padding:clamp(18px,3vw,28px);background:radial-gradient(60% 120% at 100% 0,rgba(255,255,255,.1),transparent 60%),linear-gradient(135deg,#00372a 0%,#005a42 55%,#0a7a58 100%);box-shadow:0 26px 60px -28px rgba(0,90,66,.9),0 0 0 1px rgba(255,255,255,.14) inset}" +
      ".sb-c::before{content:\"\";position:absolute;right:-90px;top:-90px;width:300px;height:300px;border-radius:50%;background:radial-gradient(circle,rgba(244,42,65,.3) 0,rgba(244,42,65,.14) 62%,transparent 64%);pointer-events:none}" +
      ".sb-h{position:relative;display:flex;align-items:center;gap:clamp(14px,2.4vw,24px);flex-wrap:wrap}" +
      ".sb-p{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:104px;height:104px;border-radius:50%;line-height:1;gap:3px;background:radial-gradient(circle at 35% 30%,#ff5a6b,#f42a41 55%,#d81b34);box-shadow:0 12px 30px -10px rgba(244,42,65,.85),0 0 0 6px rgba(244,42,65,.2),0 0 0 7px rgba(255,255,255,.2)}" +
      ".sb-p b{font-size:36px;font-weight:800;letter-spacing:-1.5px}.sb-p span{font-size:15px;font-weight:800;letter-spacing:.16em}" +
      ".sb-t{flex:1 1 260px;min-width:0}.sb-k{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;padding:5px 11px;border-radius:999px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22)}.sb-k i{width:7px;height:7px;border-radius:50%;background:#f42a41;box-shadow:0 0 0 3px rgba(244,42,65,.3)}" +
      ".sb-t h3{margin:10px 0 4px;font-size:clamp(22px,3vw,30px);line-height:1.15;letter-spacing:-.02em;color:#fff}.sb-t p{margin:0;font-size:14px;color:rgba(255,255,255,.82)}" +
      ".sb-cd{flex:none;align-self:flex-start;font-size:13px;font-weight:700;padding:7px 13px;border-radius:999px;background:rgba(0,0,0,.3);white-space:nowrap}" +
      ".sb-g{position:relative;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,300px));justify-content:start;gap:12px;margin-top:20px}" +
      ".sb-i{display:flex;flex-direction:column;gap:6px;padding:14px 16px;border-radius:18px;text-decoration:none;color:#fff;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);transition:transform .18s,background .18s,border-color .18s}" +
      ".sb-i:hover{transform:translateY(-3px);background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.34)}" +
      ".sb-n{font-weight:700;font-size:15px;line-height:1.25}.sb-pr{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.sb-pr b{font-size:22px;font-weight:800;letter-spacing:-.02em}.sb-pr s{font-size:13px;opacity:.6}.sb-pr small{font-size:12px;opacity:.75}" +
      ".sb-go{margin-top:2px;font-size:12.5px;font-weight:700;color:#9df0cf}" +
      "@media(max-width:560px){.sb-p{width:88px;height:88px}.sb-p b{font-size:30px}.sb-g{grid-template-columns:1fr 1fr}.sb-cd{order:3}}" +
      "@media(prefers-reduced-motion:reduce){.sb-i{transition:none}}" +
      /* Christmas look: burgundy velvet, gold foil, hanging baubles, fine snow (gold seal, never a red disc on green) */
      ".sb-xm .sb-c{background:linear-gradient(90deg,transparent,#f6e2a0 30%,#c99b3e 50%,#f6e2a0 70%,transparent) top/100% 2px no-repeat,radial-gradient(55% 130% at 88% 0,rgba(255,206,130,.2),transparent 62%),linear-gradient(45deg,rgba(255,255,255,.028) 25%,transparent 25% 75%,rgba(255,255,255,.028) 75%) 0 0/26px 26px,linear-gradient(135deg,#260409 0%,#55101b 46%,#7c1626 100%);box-shadow:0 24px 54px rgba(38,4,9,.6),inset 0 0 90px rgba(0,0,0,.38),inset 0 0 0 1px rgba(246,226,160,.32)}" +
      ".sb-xm .sb-c::before{background:radial-gradient(circle,rgba(255,206,130,.16) 0,rgba(255,206,130,.05) 62%,transparent 64%)}" +
      ".sb-xm .sb-c::after{content:\"\";position:absolute;inset:2px 0 0;pointer-events:none;opacity:.6;background-image:radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(1.5px 1.5px at 90px 80px,#fff,transparent),radial-gradient(2.5px 2.5px at 160px 20px,#fff,transparent),radial-gradient(1.5px 1.5px at 230px 110px,#fff,transparent),radial-gradient(2px 2px at 300px 60px,#fff,transparent);background-size:340px 140px;animation:sbSnow 12s linear infinite}" +
      "@keyframes sbSnow{to{background-position:-40px 140px}}" +
      ".sb-xm .sb-p{background:radial-gradient(circle at 35% 28%,#fff3c4,#e6c26a 50%,#b98428);box-shadow:0 0 0 4px #3a0a12,0 0 0 6px rgba(246,226,160,.7),0 14px 30px rgba(0,0,0,.5);gap:2px}" +
      ".sb-xm .sb-p span{color:#55101b;font-size:11px;letter-spacing:.2em}.sb-xm .sb-p svg{width:56px;height:56px;display:block;margin-top:-4px}" +
      ".sb-xm .sb-k{background:rgba(246,226,160,.1);border:1px solid rgba(246,226,160,.38);color:#f6e2a0}.sb-xm .sb-k i{background:#f6e2a0;box-shadow:0 0 8px #f6e2a0}" +
      ".sb-xm .sb-t h3{font-family:Georgia,\"Times New Roman\",serif;font-weight:700;letter-spacing:-.01em;background:linear-gradient(180deg,#fff7d9 0%,#f2d67f 52%,#c99b3e 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}" +
      ".sb-xm .sb-t p{color:rgba(255,240,215,.78)}" +
      ".sb-xm .sb-i{background:linear-gradient(160deg,rgba(255,255,255,.08),rgba(0,0,0,.18));border-color:rgba(246,226,160,.3)}.sb-xm .sb-i:hover{background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(0,0,0,.14));border-color:#f6e2a0}" +
      ".sb-xm .sb-pr b{color:#fff7e3}.sb-xm .sb-pr small{color:#f6e2a0;opacity:1;font-weight:800}.sb-xm .sb-go{color:#f6e2a0}.sb-xm .sb-cd{background:rgba(0,0,0,.28);border:1px solid rgba(246,226,160,.32);color:#f6e2a0}" +
      ".sb-xm .sb-c{padding-top:calc(clamp(18px,3vw,28px) + 18px)}" +
      ".sb-lt{position:absolute;left:0;right:0;top:2px;height:30px;display:flex;overflow:hidden;padding-left:4px;pointer-events:none;z-index:2}" +
      ".sb-lt i{position:relative;flex:none;width:40px;height:30px}" +
      ".sb-lt i::before{content:\"\";position:absolute;left:20px;top:2px;width:40px;height:9px;border-bottom:1.5px solid rgba(201,155,62,.8);border-radius:0 0 50% 50%}" +
      ".sb-lt i::after{content:\"\";position:absolute;left:20px;top:3px;width:9px;height:14px;margin-left:-4.5px;border-radius:50% 50% 46% 46%/58% 58% 42% 42%;background:radial-gradient(circle at 35% 28%,#fff,var(--c) 58%);box-shadow:0 0 9px 2px var(--c);animation:sbTw 2.6s ease-in-out infinite}" +
      ".sb-lt i:nth-child(4n+1){--c:#ffd666}.sb-lt i:nth-child(4n+2){--c:#ff5566}.sb-lt i:nth-child(4n+3){--c:#fff1cc}.sb-lt i:nth-child(4n){--c:#ffa94d}" +
      ".sb-lt i:nth-child(2n)::after{animation-delay:-.9s}.sb-lt i:nth-child(3n)::after{animation-delay:-1.7s}" +
      "@keyframes sbTw{0%,100%{opacity:1;filter:brightness(1.05)}50%{opacity:.5;filter:brightness(.7)}}" +
      ".sb-orn{position:absolute;top:0;right:225px;width:150px;height:120px;pointer-events:none;z-index:1}" +
      "@media(max-width:1000px){.sb-orn{display:none}}" +
      ".sb-xm .sb-h,.sb-xm .sb-g{z-index:1}" +
      /* New Year look: midnight navy, gold foil, fireworks bursts, falling confetti, twinkling stars */
      ".sb-ny .sb-c{background:linear-gradient(90deg,transparent,#ffe9a8 30%,#f0b63a 50%,#ffe9a8 70%,transparent) top/100% 2px no-repeat,radial-gradient(60% 130% at 90% 0,rgba(255,196,84,.22),transparent 62%),radial-gradient(50% 120% at 0 100%,rgba(140,90,255,.28),transparent 60%),linear-gradient(135deg,#0a0f2e 0%,#1a1250 55%,#2b1568 100%);box-shadow:0 22px 60px rgba(10,8,45,.55),inset 0 0 0 1px rgba(255,214,120,.22)}" +
      ".sb-ny .sb-c::before{background:radial-gradient(circle,rgba(255,196,84,.18) 0,rgba(255,196,84,.05) 62%,transparent 64%)}" +
      ".sb-ny .sb-p{background:radial-gradient(circle at 35% 28%,#fff6cf,#ffd45e 48%,#c98d14);color:#2a1700;box-shadow:0 0 0 4px #14104a,0 0 0 6px rgba(255,220,130,.8),0 0 34px rgba(255,200,80,.55),0 14px 30px rgba(0,0,0,.5);animation:nyPulse 2.6s ease-in-out infinite}" +
      ".sb-ny .sb-p span{color:#4a2b00}" +
      "@keyframes nyPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}" +
      ".sb-ny .sb-k{background:rgba(255,214,120,.12);border:1px solid rgba(255,214,120,.45);color:#ffe29a}.sb-ny .sb-k i{background:#ffd45e;box-shadow:0 0 10px #ffd45e}" +
      ".sb-ny .sb-t h3{background:linear-gradient(100deg,#fff7d6 0%,#ffd45e 30%,#fff 48%,#ffd45e 66%,#e9a420 100%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:nyShine 5s linear infinite}" +
      "@keyframes nyShine{to{background-position:-220% 0}}" +
      ".sb-ny .sb-t p{color:rgba(235,230,255,.85)}" +
      ".sb-ny .sb-i{background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(20,10,80,.35));border-color:rgba(255,214,120,.4);box-shadow:0 0 0 0 rgba(255,214,120,.0)}.sb-ny .sb-i:hover{border-color:#ffd45e;box-shadow:0 10px 30px rgba(255,200,80,.25)}" +
      ".sb-ny .sb-pr b{color:#fff4cf}.sb-ny .sb-pr small{color:#ffd45e;opacity:1;font-weight:800}.sb-ny .sb-go{color:#ffd45e}.sb-ny .sb-cd{background:rgba(0,0,0,.35);border:1px solid rgba(255,214,120,.35);color:#ffe9b0}" +
      ".sb-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:0}" +
      ".sb-bs{position:absolute;width:150px;height:150px;opacity:0;animation:nyBurst 4.8s ease-out infinite}" +
      ".sb-bs svg{width:100%;height:100%;overflow:visible}.sb-bs line{stroke:var(--c);stroke-width:2.4;stroke-linecap:round}.sb-bs circle{fill:var(--c)}" +
      ".sb-b1{right:4%;top:-14px;--c:#ffd45e}.sb-b2{right:26%;top:34px;--c:#ff7ab8;animation-delay:1.7s;width:120px;height:120px}.sb-b3{right:13%;bottom:-30px;--c:#7fe3ff;animation-delay:3.2s;width:130px;height:130px}" +
      "@keyframes nyBurst{0%{opacity:0;transform:scale(.15)}12%{opacity:1}55%{opacity:.9;transform:scale(1)}100%{opacity:0;transform:scale(1.18)}}" +
      ".sb-cf i{position:absolute;top:-14px;width:7px;height:12px;border-radius:2px;background:var(--c);opacity:0;animation:nyFall var(--d) linear infinite;animation-delay:var(--w)}" +
      "@keyframes nyFall{0%{opacity:0;transform:translate3d(0,0,0) rotate(0)}8%{opacity:.95}100%{opacity:.9;transform:translate3d(var(--x),360px,0) rotate(540deg)}}" +
      ".sb-st{display:block;position:absolute;width:10px;height:10px;background:#ffe9a8;clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%);animation:nyTw 2.2s ease-in-out infinite}" +
      "@keyframes nyTw{0%,100%{opacity:.25;transform:scale(.6)}50%{opacity:1;transform:scale(1.15)}}" +
      ".sb-ny .sb-h,.sb-ny .sb-g{position:relative;z-index:1}" +
      "@media(max-width:560px){.sb-b2{display:none}.sb-b1{right:-20px}}" +
      "@media(prefers-reduced-motion:reduce){.sb-ny .sb-p,.sb-ny .sb-t h3,.sb-bs,.sb-cf i,.sb-st{animation:none}.sb-bs{opacity:.35;transform:scale(.8)}.sb-cf{display:none}}" +
      /* New Year, premium pass: champagne gold foil, glass tile, brushed medallion, soft bokeh, one big outlined 2027 */
      ".sb-ny .sb-c{background:radial-gradient(70% 140% at 92% -10%,rgba(255,205,110,.26),transparent 60%),radial-gradient(55% 120% at -5% 110%,rgba(120,80,255,.34),transparent 62%),radial-gradient(120% 100% at 50% 120%,rgba(0,0,0,.45),transparent 60%),linear-gradient(150deg,#070b24 0%,#120d45 48%,#21125c 100%);border-radius:28px;box-shadow:0 30px 70px -20px rgba(8,6,40,.75),0 0 0 1px rgba(255,219,140,.16),inset 0 1px 0 rgba(255,240,200,.25),inset 0 -40px 80px rgba(0,0,0,.25)}" +
      ".sb-ny .sb-c::after{content:\"\";position:absolute;inset:0;border-radius:inherit;padding:1.5px;pointer-events:none;background:linear-gradient(120deg,#fff3c4 0%,#e9b949 22%,rgba(233,185,73,.15) 45%,rgba(233,185,73,.15) 62%,#ffe08a 82%,#fff3c4 100%);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;z-index:2}" +
      ".sb-ny .sb-p{width:112px;height:112px;background:conic-gradient(from 210deg,#fff4c9,#f3c44f,#b9801a,#ffe08a,#fff4c9,#f3c44f,#b9801a,#ffe08a,#fff4c9);box-shadow:0 0 0 5px #0e0a3a,0 0 0 6.5px rgba(255,224,138,.9),0 0 46px rgba(255,200,80,.5),0 18px 34px rgba(0,0,0,.55),inset 0 3px 6px rgba(255,255,255,.6),inset 0 -6px 12px rgba(120,70,0,.45);position:relative;animation:none}" +
      ".sb-ny .sb-p::before{content:\"\";position:absolute;inset:-13px;border-radius:50%;border:1.5px dashed rgba(255,224,138,.55);animation:nySpin 28s linear infinite}" +
      ".sb-ny .sb-p::after{content:\"\";position:absolute;inset:8px;border-radius:50%;border:1px solid rgba(90,50,0,.35);pointer-events:none}" +
      "@keyframes nySpin{to{transform:rotate(360deg)}}" +
      ".sb-ny .sb-p b{font-size:34px;color:#3b2200;text-shadow:0 1px 0 rgba(255,245,210,.7);letter-spacing:-1px}.sb-ny .sb-p span{font-size:11px;letter-spacing:.28em;color:#5a3600;font-weight:800}" +
      ".sb-ny .sb-k{background:linear-gradient(180deg,rgba(255,224,138,.16),rgba(255,224,138,.05));border:1px solid rgba(255,224,138,.5);color:#ffe9b0;letter-spacing:.2em;box-shadow:0 0 18px rgba(255,200,80,.15)}" +
      ".sb-ny .sb-t h3{font-family:Georgia,\"Times New Roman\",serif;font-weight:700;letter-spacing:-.015em;background:linear-gradient(100deg,#fff8dc 0%,#ffd866 28%,#fffdf3 46%,#ffd866 64%,#e8a622 100%);background-size:240% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 14px rgba(255,190,70,.28))}" +
      ".sb-ny .sb-t p{color:rgba(232,228,255,.82);letter-spacing:.01em}" +
      ".sb-ny .sb-g{margin-top:22px}" +
      ".sb-ny .sb-i{position:relative;overflow:hidden;border-radius:20px;background:linear-gradient(165deg,rgba(255,255,255,.13),rgba(255,255,255,.03) 55%,rgba(20,10,80,.4));border:1px solid rgba(255,224,138,.38);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 18px 40px -18px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.22)}" +
      ".sb-ny .sb-i::after{content:\"\";position:absolute;top:0;left:-70%;width:45%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,240,200,.28),transparent);transform:skewX(-18deg);transition:left .9s ease}.sb-ny .sb-i:hover::after{left:130%}" +
      ".sb-ny .sb-i:hover{transform:translateY(-4px);border-color:#ffe08a;box-shadow:0 26px 50px -16px rgba(255,190,70,.35),inset 0 1px 0 rgba(255,255,255,.3)}" +
      ".sb-ny .sb-n{font-size:15.5px;letter-spacing:.005em}" +
      ".sb-ny .sb-pr b{font-size:28px;background:linear-gradient(180deg,#fffbe8,#ffd866);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;letter-spacing:-.03em}.sb-ny .sb-pr s{color:rgba(255,255,255,.5)}" +
      ".sb-ny .sb-pr small{background:rgba(255,216,102,.14);border:1px solid rgba(255,216,102,.4);border-radius:999px;padding:2px 9px;font-size:11.5px;color:#ffe08a}" +
      ".sb-ny .sb-go{align-self:flex-start;margin-top:6px;padding:8px 15px;border-radius:999px;background:linear-gradient(180deg,#ffe9a0,#f0b63a);color:#3a2200;font-size:12.5px;font-weight:800;letter-spacing:.02em;box-shadow:0 8px 20px -6px rgba(255,190,60,.55),inset 0 1px 0 rgba(255,255,255,.7)}" +
      ".sb-ny .sb-cd{background:rgba(6,4,30,.55);border:1px solid rgba(255,224,138,.4);color:#ffeab8;letter-spacing:.02em;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}" +
      ".sb-yr{position:absolute;right:clamp(10px,3vw,40px);bottom:-22px;font:800 clamp(92px,15vw,190px)/1 Georgia,\"Times New Roman\",serif;letter-spacing:-.04em;color:transparent;-webkit-text-stroke:1.4px rgba(255,224,138,.32);background:linear-gradient(180deg,rgba(255,224,138,.16),transparent 70%);-webkit-background-clip:text;background-clip:text;user-select:none}" +
      ".sb-bk{position:absolute;border-radius:50%;filter:blur(2px);background:radial-gradient(circle,rgba(255,224,150,.55),rgba(255,224,150,0) 70%);animation:nyFloat 9s ease-in-out infinite}" +
      "@keyframes nyFloat{0%,100%{transform:translateY(0) scale(1);opacity:.35}50%{transform:translateY(-22px) scale(1.15);opacity:.8}}" +
      ".sb-bs line{stroke-width:1.7;opacity:.95}.sb-bs circle{r:2.2}" +
      ".sb-b1{--c:#ffdf8a}.sb-b2{--c:#f6b8a8}.sb-b3{--c:#fff1c9}" +
      ".sb-cf i{width:5px;height:9px;border-radius:1px;box-shadow:0 0 6px rgba(255,220,130,.35)}" +
      "@media(max-width:560px){.sb-ny .sb-p{width:96px;height:96px}.sb-ny .sb-p b{font-size:29px}.sb-yr{font-size:84px;right:6px;bottom:-14px}.sb-ny .sb-i{backdrop-filter:none}}" +
      "@media(prefers-reduced-motion:reduce){.sb-ny .sb-p::before,.sb-bk,.sb-ny .sb-i::after{animation:none;transition:none}}" +
      /* New Year, glass pass: site navy + brand red, frosted panels, ambient light orbs */
      ".sb-ny .sb-c{background:radial-gradient(90% 140% at 100% 0,rgba(237,49,36,.2),transparent 58%),radial-gradient(70% 130% at 0 100%,rgba(70,90,220,.34),transparent 60%),linear-gradient(160deg,#0f1432 0%,#0a0d1a 55%,#121838 100%);box-shadow:0 30px 70px -26px rgba(0,0,0,.85),0 0 0 1px rgba(255,255,255,.1),inset 0 1px 0 rgba(255,255,255,.18),inset 0 -50px 90px rgba(10,13,26,.5)}" +
      ".sb-ny .sb-c::after{background:linear-gradient(130deg,rgba(255,255,255,.5),rgba(255,255,255,.06) 32%,rgba(255,255,255,.04) 62%,rgba(255,110,90,.5))}" +
      ".sb-or{position:absolute;border-radius:50%;filter:blur(38px);pointer-events:none;animation:nyOrb 11s ease-in-out infinite}" +
      ".sb-o1{width:300px;height:300px;left:-70px;top:-90px;background:radial-gradient(circle,rgba(237,49,36,.55),rgba(237,49,36,0) 70%)}" +
      ".sb-o2{width:340px;height:340px;right:8%;bottom:-170px;background:radial-gradient(circle,rgba(92,112,255,.55),rgba(92,112,255,0) 70%);animation-delay:-4s}" +
      ".sb-o3{width:220px;height:220px;right:-50px;top:-60px;background:radial-gradient(circle,rgba(255,255,255,.34),rgba(255,255,255,0) 70%);animation-delay:-7s}" +
      "@keyframes nyOrb{0%,100%{transform:translate(0,0) scale(1);opacity:.85}50%{transform:translate(26px,16px) scale(1.12);opacity:1}}" +
      ".sb-ny .sb-p{background:linear-gradient(145deg,rgba(255,255,255,.3),rgba(255,255,255,.07) 55%,rgba(255,255,255,.14));border:1px solid rgba(255,255,255,.42);box-shadow:0 0 0 6px rgba(255,255,255,.05),0 0 54px rgba(237,49,36,.5),0 20px 40px -10px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.7),inset 0 -14px 26px rgba(237,49,36,.28);-webkit-backdrop-filter:blur(14px) saturate(1.6);backdrop-filter:blur(14px) saturate(1.6)}" +
      ".sb-ny .sb-p::before{border:1.5px dashed rgba(255,255,255,.4)}.sb-ny .sb-p::after{border:1px solid rgba(255,255,255,.22)}" +
      ".sb-ny .sb-p b{color:#fff;text-shadow:0 2px 16px rgba(237,49,36,.8),0 1px 0 rgba(0,0,0,.3)}.sb-ny .sb-p span{color:rgba(255,255,255,.85)}" +
      ".sb-ny .sb-k{background:linear-gradient(135deg,rgba(255,255,255,.16),rgba(255,255,255,.05));border:1px solid rgba(255,255,255,.28);color:#fff;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}" +
      ".sb-ny .sb-k i,.sb-ny .sb-k b{background:#ff4f3f;box-shadow:0 0 10px #ff4f3f}" +
      ".sb-ny .sb-t h3{font-family:inherit;font-weight:800;letter-spacing:-.02em;background:linear-gradient(100deg,#fff 0%,#fff 40%,#ffc9c2 62%,#ff6b5c 100%);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 18px rgba(237,49,36,.3))}" +
      ".sb-ny .sb-t p{color:rgba(235,238,255,.78)}" +
      ".sb-ny .sb-i{background:linear-gradient(145deg,rgba(255,255,255,.17),rgba(255,255,255,.05) 50%,rgba(255,255,255,.09));border:1px solid rgba(255,255,255,.22);-webkit-backdrop-filter:blur(20px) saturate(1.7);backdrop-filter:blur(20px) saturate(1.7);box-shadow:0 22px 46px -20px rgba(0,0,0,.75),inset 0 1px 0 rgba(255,255,255,.4),inset 0 -1px 0 rgba(255,255,255,.06)}" +
      ".sb-ny .sb-i::before{content:\"\";position:absolute;inset:0;border-radius:inherit;background:radial-gradient(120% 80% at 0 0,rgba(255,255,255,.2),transparent 55%);pointer-events:none}" +
      ".sb-ny .sb-i:hover{border-color:rgba(255,255,255,.5);box-shadow:0 28px 54px -18px rgba(237,49,36,.45),inset 0 1px 0 rgba(255,255,255,.5)}" +
      ".sb-ny .sb-pr b{background:none;-webkit-text-fill-color:#fff;color:#fff;text-shadow:0 0 22px rgba(255,120,100,.55)}.sb-ny .sb-pr s{color:rgba(255,255,255,.5)}" +
      ".sb-ny .sb-pr small{background:rgba(237,49,36,.22);border:1px solid rgba(255,120,100,.5);color:#ffd9d4}" +
      ".sb-ny .sb-go{background:linear-gradient(180deg,#ff5a49,#ed3124);color:#fff;box-shadow:0 10px 24px -8px rgba(237,49,36,.8),inset 0 1px 0 rgba(255,255,255,.45)}" +
      ".sb-ny .sb-cd{background:linear-gradient(135deg,rgba(255,255,255,.14),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.26);color:#fff;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}" +
      ".sb-yr{-webkit-text-stroke:1.4px rgba(255,255,255,.2);background:linear-gradient(180deg,rgba(255,255,255,.12),transparent 70%);-webkit-background-clip:text;background-clip:text}" +
      ".sb-bk{background:radial-gradient(circle,rgba(255,255,255,.4),rgba(255,255,255,0) 70%)}" +
      ".sb-b1{--c:#ffffff}.sb-b2{--c:#ff6b5c}.sb-b3{--c:#a9b6ff}" +
      ".sb-cf i{box-shadow:0 0 6px rgba(255,255,255,.3)}" +
      "@media(hover:none) and (pointer:coarse){html:not(.ios) .sb-ny .sb-i,html:not(.ios) .sb-ny .sb-p,html:not(.ios) .sb-ny .sb-k,html:not(.ios) .sb-ny .sb-cd{-webkit-backdrop-filter:none;backdrop-filter:none;background-color:rgba(24,30,64,.6)}.sb-or{filter:blur(28px)}}" +
      "@media(max-width:560px){.sb-o1{width:220px;height:220px}.sb-o2{width:240px;height:240px}}" +
      "@media(prefers-reduced-motion:reduce){.sb-or{animation:none}}" +
      /* New Year, compact + firecracker pass */
      ".sb-ny .sb-c{padding:16px clamp(16px,2.4vw,24px);border-radius:24px}" +
      ".sb-ny .sb-p{width:84px;height:84px}.sb-ny .sb-p b{font-size:27px}.sb-ny .sb-p span{font-size:9.5px}.sb-ny .sb-p::before{inset:-9px}" +
      ".sb-ny .sb-h{gap:clamp(12px,2vw,20px)}" +
      ".sb-ny .sb-t h3{margin:7px 0 3px;font-size:clamp(19px,2.3vw,26px);line-height:1.12}.sb-ny .sb-t p{font-size:12.5px;line-height:1.4}" +
      ".sb-ny .sb-k{font-size:10px;padding:4px 10px}" +
      ".sb-ny .sb-g{margin-top:14px}.sb-ny .sb-i{padding:11px 14px;gap:4px;border-radius:16px}.sb-ny .sb-n{font-size:14px}.sb-ny .sb-pr b{font-size:23px}.sb-ny .sb-go{margin-top:3px;padding:6px 13px;font-size:12px}" +
      ".sb-kr{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.sb-ny .sb-cd{font-size:11px;padding:4px 10px;align-self:auto}" +
      ".sb-yr{font-size:clamp(64px,9vw,112px);bottom:-14px;right:clamp(10px,3vw,40px)}" +
      ".sb-ny .sb-c{padding-right:clamp(16px,2.4vw,24px)}" +
      ".sb-fc{position:absolute;top:0;right:clamp(10px,2vw,26px);width:clamp(46px,5.6vw,66px);height:auto;transform-origin:50% 0;animation:nySwing 4.6s ease-in-out infinite alternate;filter:drop-shadow(0 10px 16px rgba(0,0,0,.55));pointer-events:none}" +
      "@keyframes nySwing{from{transform:rotate(-3deg)}to{transform:rotate(3deg)}}" +
      ".sb-sp{animation:nySpark .42s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}.sb-sk{stroke:#ffd9a0;stroke-width:1.2;stroke-linecap:round;animation:nySpark .42s ease-in-out infinite alternate-reverse;opacity:.9}" +
      "@keyframes nySpark{from{opacity:.35;transform:scale(.6)}to{opacity:1;transform:scale(1.25)}}" +
      "@media(min-width:861px){.sb-ny .sb-c{display:flex;align-items:center;gap:clamp(18px,2.4vw,30px);padding-right:clamp(92px,9vw,118px)}.sb-ny .sb-h{flex:1 1 auto;min-width:0}.sb-ny .sb-g{flex:0 0 280px;margin-top:0;display:block}.sb-ny .sb-yr{right:clamp(110px,10vw,140px);bottom:-18px}.sb-ny .sb-b2{display:none}}" +
      "@media(max-width:560px){.sb-ny .sb-p{width:72px;height:72px}.sb-ny .sb-p b{font-size:23px}.sb-ny .sb-c{padding:14px}.sb-fc{width:40px;right:8px}.sb-ny .sb-i{padding:10px 12px}.sb-ny .sb-g{margin-top:10px;grid-template-columns:1fr}.sb-ny .sb-t p{font-size:12px}.sb-yr{font-size:72px}}" +
      "@media(prefers-reduced-motion:reduce){.sb-fc,.sb-sp,.sb-sk{animation:none}}" +
      /* New Year, living background: aurora, drifting star dust, rising embers, light sweep */
      ".sb-au{position:absolute;inset:-40%;pointer-events:none;background:conic-gradient(from 0deg at 50% 50%,rgba(237,49,36,0) 0deg,rgba(237,49,36,.32) 55deg,rgba(237,49,36,0) 120deg,rgba(92,112,255,.36) 200deg,rgba(92,112,255,0) 270deg,rgba(255,255,255,.14) 310deg,rgba(237,49,36,0) 360deg);filter:blur(46px);opacity:.85;animation:nyAu 26s linear infinite;will-change:transform}" +
      "@keyframes nyAu{to{transform:rotate(360deg)}}" +
      ".sb-sd{position:absolute;inset:0;pointer-events:none;opacity:.7;background-image:radial-gradient(1.2px 1.2px at 12% 22%,#fff,transparent 60%),radial-gradient(1px 1px at 34% 68%,#fff,transparent 60%),radial-gradient(1.3px 1.3px at 58% 30%,#fff,transparent 60%),radial-gradient(1px 1px at 77% 74%,#fff,transparent 60%),radial-gradient(1.2px 1.2px at 90% 18%,#fff,transparent 60%),radial-gradient(1px 1px at 46% 90%,#fff,transparent 60%);background-size:260px 150px;animation:nySd 40s linear infinite}" +
      ".sb-sd.sb-sd2{opacity:.4;background-size:170px 110px;animation-duration:64s;animation-direction:reverse}" +
      "@keyframes nySd{to{background-position:-260px 0}}" +
      ".sb-bm{position:absolute;top:-20%;bottom:-20%;left:0;width:32%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.14) 45%,rgba(255,190,180,.18) 55%,transparent);transform:translateX(-140%) skewX(-18deg);animation:nyBm 8.5s ease-in-out infinite}" +
      "@keyframes nyBm{0%,55%{transform:translateX(-140%) skewX(-18deg)}100%{transform:translateX(420%) skewX(-18deg)}}" +
      ".sb-em{position:absolute;bottom:-8px;width:3px;height:3px;border-radius:50%;background:#ffb199;box-shadow:0 0 8px 2px rgba(255,120,90,.7);opacity:0;animation:nyEm var(--d,7s) ease-in infinite;animation-delay:var(--w,0s)}" +
      "@keyframes nyEm{0%{transform:translate(0,0) scale(.6);opacity:0}12%{opacity:.95}100%{transform:translate(var(--x,10px),-210px) scale(.2);opacity:0}}" +
      "@media(prefers-reduced-motion:reduce){.sb-au,.sb-sd,.sb-bm,.sb-em{animation:none}.sb-em,.sb-bm{display:none}}" +
      /* Performance: off-screen = no effects; phones and weak devices get the light version (firecrackers and a still gradient) */
      ".sb-off .sb-fx{display:none}" +
      ".sb-lite .sb-au,.sb-lite .sb-sd,.sb-lite .sb-bm,.sb-lite .sb-em,.sb-lite .sb-bk,.sb-lite .sb-or,.sb-lite .sb-cf,.sb-lite .sb-st,.sb-lite .sb-bs{display:none}" +
      ".sb-lite.sb-ny .sb-p::before,.sb-lite.sb-ny .sb-i::after{animation:none}" +
      ".sb-lite.sb-ny .sb-c{background:radial-gradient(90% 140% at 100% 0,rgba(237,49,36,.22),transparent 58%),radial-gradient(80% 130% at 0 100%,rgba(70,90,220,.3),transparent 60%),linear-gradient(160deg,#0f1432 0%,#0a0d1a 55%,#121838 100%)}" +
      "@media(prefers-reduced-motion:reduce){.sb-xm .sb-c::after,.sb-lt i::after{animation:none}}";
    document.head.appendChild(s);
  }
  function left(end) {
    var ms = end - Date.now(); if (ms <= 0) return "";
    var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return h >= 24 ? Math.floor(h / 24) + "d " + (h % 24) + "h left" : h + "h " + m + "m left";
  }
  /* New Year 2027 decoration: three firework bursts, falling confetti and twinkling stars (pure CSS animation, off when the visitor prefers reduced motion) */
  function nyFx() {
    var burst = function (cls) { var a = "", i; for (i = 0; i < 14; i++) { var r = i * 360 / 14; a += '<line x1="75" y1="75" x2="75" y2="' + (i % 2 ? 36 : 22) + '" transform="rotate(' + r + ' 75 75)"/><circle cx="75" cy="' + (i % 2 ? 26 : 12) + '" r="2.6" transform="rotate(' + r + ' 75 75)"/>'; } return '<span class="sb-bs ' + cls + '"><svg viewBox="0 0 150 150">' + a + "</svg></span>"; };
    var cols = ["#ffffff", "#ffd2cb", "#ff6b5c", "#b9c4ff", "#ffffff"], cf = "", st = "", bk = "", i;
    for (i = 0; i < 16; i++) cf += '<i style="left:' + ((i * 37 + 7) % 100) + "%;--c:" + cols[i % cols.length] + ";--d:" + (5 + (i % 5)) + "s;--w:-" + ((i * 13) % 9) + "s;--x:" + ((i % 2 ? 1 : -1) * (14 + (i % 4) * 9)) + 'px"></i>';
    for (i = 0; i < 7; i++) st += '<i class="sb-st" style="left:' + (8 + i * 13) + "%;top:" + (10 + (i * 29) % 70) + "%;animation-delay:-" + (i * 0.6).toFixed(1) + 's"></i>';
    for (i = 0; i < 16; i++) bk += '<i class="sb-em" style="left:' + (4 + i * 6) + "%;--d:" + (5 + (i * 7) % 5) + "s;--w:-" + ((i * 11) % 9) + "s;--x:" + ((i % 2 ? 1 : -1) * (8 + (i % 4) * 7)) + 'px"></i>';
    bk += '<i class="sb-bm"></i>';
    for (i = 0; i < 5; i++) bk += '<i class="sb-bk" style="left:' + (6 + i * 21) + "%;top:" + (18 + (i * 37) % 60) + "%;width:" + (26 + (i % 3) * 16) + "px;height:" + (26 + (i % 3) * 16) + "px;animation-delay:-" + i * 1.7 + 's"></i>';
    var fc = (function () {
      var c = function (y, rot, dir) {
        return '<g transform="translate(45 ' + y + ') rotate(' + rot + ')"><rect x="-8.5" y="-4" width="17" height="46" rx="3.2" fill="url(#fcg)"/><rect x="-8.5" y="6" width="17" height="3.2" fill="#f3c66a"/><rect x="-8.5" y="26" width="17" height="3.2" fill="#f3c66a"/><rect x="-8.5" y="-4" width="17" height="46" rx="3.2" fill="url(#fcs)"/><circle cx="0" cy="-4" r="2.4" fill="#f3c66a"/>' +
          '<path d="M0 -5Q' + (dir * 7) + ' -13 ' + (dir * 11) + ' -20" stroke="#e9cf9a" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
          '<g transform="translate(' + (dir * 11) + ' -21)"><circle class="sb-sp" r="3.2" fill="#fff1c9"/><circle r="6" fill="#ffb347" opacity=".35"/><path class="sb-sk" d="M0-6V-9M5-3L7-5M-5-3L-7-5M6 2L9 3M-6 2L-9 3"/></g></g>';
      };
      return '<svg class="sb-fc" viewBox="0 0 90 250" aria-hidden="true"><defs><linearGradient id="fcg" x1="0" x2="1"><stop offset="0" stop-color="#8d0f0a"/><stop offset=".45" stop-color="#ff4a36"/><stop offset="1" stop-color="#a5130c"/></linearGradient><linearGradient id="fcs" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".05"/><stop offset=".3" stop-color="#fff" stop-opacity=".38"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient></defs><path d="M45 0V244" stroke="#f3c66a" stroke-width="1.8" stroke-dasharray="1 0"/>' + c(30, -10, -1) + c(92, 9, 1) + c(154, -8, -1) + c(212, 8, 1) + '</svg>';
    })();
    return '<div class="sb-fx" aria-hidden="true"><i class="sb-au"></i><i class="sb-sd"></i><i class="sb-sd sb-sd2"></i><span class="sb-yr">2027</span><i class="sb-or sb-o1"></i><i class="sb-or sb-o2"></i><i class="sb-or sb-o3"></i>' + fc + bk + burst("sb-b1") + burst("sb-b2") + burst("sb-b3") + '<div class="sb-cf">' + cf + "</div>" + st + "</div>";
  }
  function build(S) {
    if (!S || !S.length) return;
    /* flat deals (Christmas Festival) are front-page offers: shown on the home page and the services page only, never on a single service page */
    S = S.filter(function (x) { return !x.deals || home || hub; }); if (!S.length) return;
    var s = S[0], mine = svc && s.names.some(function (n) { return sl(n) === slug; });
    if (svc && !mine) return;
    var anchor = home ? document.getElementById("flash") || document.getElementById("pricing") : hub ? document.getElementById("flash") || document.getElementById("streaming") : document.getElementById("plans");
    if (!anchor || document.getElementById("saleBar")) return;
    css();
    var o = window.__OVR || {}, fmt = function (n) { return "\u09F3" + Number(n).toLocaleString("en-US"); };
    function from(n) { var p = 0, w = 0; Object.keys(o).forEach(function (k) { if (k.indexOf(n + "|") !== 0 || k.slice(-2) === "|*") return; var x = o[k]; if (x && x.p > 0 && x.was > 0 && (!p || x.p < p)) { p = x.p; w = x.was; } }); return p ? { p: p, w: w } : null; }
    var dl = s.deals ? s.deals.filter(function (d) { return !svc || sl(d.n) === slug; }) : null;
    var el = document.createElement("section"); var xm = dl && s.theme !== "ny", ny = dl && s.theme === "ny"; el.className = "sb" + (xm ? " sb-xm" : ny ? " sb-ny" : ""); el.id = "saleBar"; el.setAttribute("aria-label", dl ? s.title : s.pct + "% off sale");
    var endTxt = new Date(s.end).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
    var tiles = dl ? dl.map(function (d) {
      var x = o[d.n + "|" + d.vr + "|" + d.pl] || {}, now = x.p > 0 ? x.p : 0, was = x.was || 0;
      return '<a class="sb-i" href="' + (svc ? "#plans" : "/services/" + sl(d.n) + "/?deal=" + encodeURIComponent(s.id)) + '"><span class="sb-n">' + esc(d.n === "Entertainment Combo" ? "Entertainment Combo Student Pack" : d.n) + '<br><small style="font-weight:600;opacity:.75">' + esc(d.vr) + ' &middot; ' + esc(d.pl) + '</small></span>' +
        (now ? '<span class="sb-pr"><b>' + fmt(now) + '</b>' + (was ? '<s>' + fmt(was) + '</s>' : '') + '<small>' + fmt(d.off) + ' off</small></span>' : '<span class="sb-pr"><b>' + fmt(d.off) + ' off</b></span>') +
        '<span class="sb-go">' + (svc ? "See plans" : "Get the deal") + ' &rarr;</span></a>';
    }).join("") : s.names.map(function (n) {
      var f = from(n); return '<a class="sb-i" href="' + (svc ? "#plans" : "/services/" + sl(n) + "/") + '"><span class="sb-n">' + esc(n) + '</span>' +
        (f ? '<span class="sb-pr"><small>from</small><b>' + fmt(f.p) + '</b><s>' + fmt(f.w) + '</s></span>' : '<span class="sb-pr"><b>' + esc(s.pct) + '% off</b></span>') + '<span class="sb-go">' + (svc ? "See plans" : "Get the deal") + ' &rarr;</span></a>';
    }).join("");
    var one = svc ? s.names.filter(function (n) { return sl(n) === slug; }) : null;
    if (one && !dl) tiles = tiles.split('</a>').filter(function (t) { return t.indexOf('>' + one[0] + '<') > -1; }).map(function (t) { return t + '</a>'; }).join("");
    var head = xm ? '<div class="sb-p"><svg viewBox="0 0 44 44" aria-hidden="true"><path fill="#55101b" d="M22 1l1.7 3.6 3.9.5-2.9 2.7.8 3.9L22 9.8l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5z"/><g fill="#55101b"><path d="M22 10L31 22H13z"/><path d="M22 17L34 31H10z"/><path d="M22 25L37 38H7z"/><rect x="20" y="37" width="4" height="6" rx="1"/></g><g fill="#f6e2a0"><circle cx="22" cy="19" r="1.5"/><circle cx="17" cy="28" r="1.6"/><circle cx="27.5" cy="27" r="1.4"/><circle cx="13" cy="35" r="1.5"/><circle cx="22" cy="33" r="1.6"/><circle cx="31" cy="35" r="1.4"/></g></svg><span>XMAS</span></div>' : (dl ? '<div class="sb-p"><b>\u09F3' + (function () { var x = (window.__OVR || {})[s.deals[0].n + "|" + s.deals[0].vr + "|" + s.deals[0].pl]; return x && x.p > 0 ? x.p : s.deals[0].off; })() + '</b><span>DEAL</span></div>' : '<div class="sb-p"><b>' + esc(s.pct) + '%</b><span>OFF</span></div>'),
      kick = dl ? (s.kick ? esc(s.kick) : "Christmas Festival \uD83C\uDF81") : "Victory Day &middot; 16 December",
      ttl = dl ? (s.head ? esc(s.head) : svc ? "Christmas deal on " + esc(one[0]) : "Christmas deals on Netflix and Prime Video") : esc(s.pct) + "% flat off on " + (svc ? esc(one[0]) : "four streaming favourites"),
      sub = dl ? (s.sub ? esc(s.sub) : "A little off on selected plans. The deal price is already applied at checkout.") : "Every plan, any duration. The sale price is already applied at checkout.";
    var cdh = '<span class="sb-cd" id="sbCd">' + esc(left(s.end)) + ' &middot; ends ' + esc(endTxt) + '</span>';
    el.innerHTML = '<div class="sb-c">' + (ny ? nyFx() : "") + (xm ? '<div class="sb-lt" aria-hidden="true">' + new Array(42).join("<i></i>") + '</div>' + '<svg class="sb-orn" viewBox="0 0 150 120" aria-hidden="true"><defs><radialGradient id="sbg1" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff3c4"/><stop offset=".55" stop-color="#e6c26a"/><stop offset="1" stop-color="#a97720"/></radialGradient><radialGradient id="sbg2" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff8a8a"/><stop offset=".5" stop-color="#c4202f"/><stop offset="1" stop-color="#6e0b17"/></radialGradient></defs><g stroke="#f2d67f" stroke-width=".8" opacity=".85"><path d="M30 0V44M78 0V76M122 0V56"/></g><g fill="#e6c26a"><rect x="26" y="42" width="8" height="5" rx="1"/><rect x="74" y="74" width="8" height="5" rx="1"/><rect x="118" y="54" width="8" height="5" rx="1"/></g><circle cx="30" cy="62" r="15" fill="url(#sbg2)"/><circle cx="78" cy="98" r="19" fill="url(#sbg1)"/><circle cx="122" cy="72" r="14" fill="url(#sbg1)"/><path d="M22 60q8-6 16 0" stroke="#f6e2a0" stroke-width="1.2" fill="none" opacity=".7"/><path d="M66 96q12-8 24 0" stroke="#7c1626" stroke-width="1.2" fill="none" opacity=".5"/></svg>' : "") + '<div class="sb-h">' + head +
      '<div class="sb-t">' + (ny ? '<div class="sb-kr">' : "") + '<span class="sb-k"><i></i>' + kick + '</span>' + (ny ? cdh + '</div>' : "") + '<h3>' + ttl + '</h3>' +
      '<p>' + sub + '</p></div>' + (ny ? "" : cdh) + '</div>' +
      '<div class="sb-g">' + tiles + '</div></div>';
    anchor.parentNode.insertBefore(el, anchor);
    if (ny) {
      var ios = document.documentElement.classList.contains("ios"), coarse = window.matchMedia && matchMedia("(hover:none) and (pointer:coarse)").matches;
      if ((coarse && !ios) || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2) el.classList.add("sb-lite");
      if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { el.classList.toggle("sb-off", !es[0].isIntersecting); }, { rootMargin: "150px" }).observe(el);
    }
    var cd = document.getElementById("sbCd");
    setInterval(function () { var t = left(s.end); if (t) cd.textContent = t + " \u00b7 ends " + endTxt; else el.remove(); }, 30000);
  }
  function go() { build(window.__SALE); }
  if (window.__OVR) return go();
  var e = document.createElement("script"); e.src = "/api/catalog?a=ovr"; e.onload = go; document.head.appendChild(e);
})();

/* New Year 2027: buy 1 get 1 free on Prime Video 1 Year. The offer (dates, plan) lives on the server (api/_sale.js BOGO) and arrives as window.__BOGO,
   so this banner and the free gift after payment always agree, and the banner disappears when the offer ends. */
(function () {
  var path = location.pathname.replace(/\/+$/, ""), slug = path.split("/").pop();
  var home = path === "" || path === "/index.html", hub = path === "/services", svc = /^\/services\/[^/]+$/.test(path) && !hub;
  if (!home && !hub && !svc) return;
  var esc = function (v) { return String(v == null ? "" : v).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var sl = function (n) { return String(n).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace(/^gemini-plus$/, "gemini"); };
  function css() {
    if (document.getElementById("nyCss")) return;
    var s = document.createElement("style"); s.id = "nyCss";
    s.textContent = ".ny{max-width:1180px;margin:18px auto;padding:0 clamp(14px,3vw,20px)}" +
      ".ny-c{position:relative;overflow:hidden;isolation:isolate;border-radius:26px;color:#f4f6fb;padding:clamp(20px,3vw,30px);border:1px solid #232a50;" +
      "background:radial-gradient(60% 140% at 92% -10%,rgba(124,140,255,.22),transparent 60%),radial-gradient(50% 120% at 0 110%,rgba(237,49,36,.2),transparent 62%),linear-gradient(145deg,#0a0d1a 0%,#10142a 60%,#151a3a 100%);box-shadow:0 26px 64px -30px rgba(0,0,0,.85),inset 0 1px 0 rgba(255,255,255,.05)}" +
      ".ny-c::after{content:\"\";position:absolute;left:0;right:0;top:0;height:2px;z-index:2;background:linear-gradient(90deg,transparent,#ed3124 25%,#7c8cff 75%,transparent)}" +
      ".ny-fx{position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none}" +
      ".ny-st{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.8;background-image:radial-gradient(1.6px 1.6px at 9% 24%,#fff,transparent),radial-gradient(1.2px 1.2px at 27% 72%,#98a1bc,transparent),radial-gradient(1.8px 1.8px at 44% 14%,#fff,transparent),radial-gradient(1.2px 1.2px at 63% 80%,#7c8cff,transparent),radial-gradient(1.6px 1.6px at 82% 22%,#fff,transparent),radial-gradient(1.2px 1.2px at 94% 66%,#fff,transparent);animation:nyTw 3.8s ease-in-out infinite alternate}" +
      "@keyframes nyTw{from{opacity:.3}to{opacity:.9}}" +
      ".ny-h,.ny-g{position:relative;z-index:1}" +
      ".ny-h{display:flex;align-items:center;gap:clamp(16px,2.4vw,26px);flex-wrap:wrap}" +
      /* seal: dark glass disc with the brand red-to-indigo ring, a turning dotted halo and a light sweep; 2027 is the one warm accent */
      ".ny-s{position:relative;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:116px;height:116px;margin:14px;border-radius:50%;line-height:1;gap:5px;color:#fff;background:radial-gradient(circle at 35% 28%,#222a5a,#10142a 62%,#0a0d1a);box-shadow:0 0 0 2px #0a0d1a,0 0 0 4px rgba(124,140,255,.55),0 0 38px rgba(124,140,255,.32),0 0 60px -10px rgba(237,49,36,.45),0 14px 30px rgba(0,0,0,.5)}" +
      ".ny-s::before{content:\"\";position:absolute;inset:-14px;border-radius:50%;border:2px dotted rgba(152,161,188,.55);animation:nySpin 22s linear infinite}" +
      ".ny-s::after{content:\"\";position:absolute;inset:0;border-radius:50%;background:linear-gradient(115deg,transparent 38%,rgba(255,255,255,.28) 50%,transparent 62%) -160% 0/220% 100% no-repeat;animation:none}" +
      "@keyframes nySpin{to{transform:rotate(360deg)}}@keyframes nySheen{0%,55%{background-position:-160% 0}100%{background-position:160% 0}}" +
      ".ny-s b{position:relative;z-index:1;font-size:33px;font-weight:800;letter-spacing:-1.2px;background:linear-gradient(180deg,#fff,#f5c451);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent}.ny-s span{position:relative;z-index:1;font-size:10px;font-weight:800;letter-spacing:.24em;color:#98a1bc}" +
      ".ny-t{flex:1 1 280px;min-width:0}.ny-k{display:inline-flex;align-items:center;gap:7px;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;padding:5px 11px;border-radius:999px;background:rgba(124,140,255,.12);border:1px solid rgba(124,140,255,.4);color:#c9d0ff}" +
      ".ny-k i{width:6px;height:6px;border-radius:50%;background:#ed3124;box-shadow:0 0 9px #ed3124;animation:nyPulse 1.6s ease-in-out infinite}@keyframes nyPulse{50%{opacity:.35;transform:scale(.7)}}" +
      ".ny-t h3{margin:10px 0 6px;font-size:clamp(26px,3.6vw,40px);line-height:1.08;font-weight:800;letter-spacing:-.025em;color:#f4f6fb}" +
      ".ny-t h3 em{font-style:normal;background:linear-gradient(100deg,#ff6a4d 0%,#ed3124 28%,#a98bff 62%,#7c8cff 100%) 0 0/220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;animation:nyFoil 6s linear infinite}" +
      "@keyframes nyFoil{0%{background-position:0 0}50%{background-position:100% 0}100%{background-position:0 0}}" +
      ".ny-t p{margin:0;font-size:14px;line-height:1.55;color:#98a1bc;max-width:560px}" +
      ".ny-cd{flex:none;align-self:flex-start;font-size:13px;font-weight:700;padding:7px 13px;border-radius:999px;background:rgba(10,13,26,.7);border:1px solid #232a50;color:#c9d0ff;white-space:nowrap}" +
      /* the two tiles: what you buy, what you get */
      ".ny-g{display:flex;flex-wrap:wrap;align-items:stretch;gap:12px;margin-top:22px}" +
      ".ny-i{display:flex;flex-direction:column;gap:6px;min-width:210px;padding:14px 16px;border-radius:18px;background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(10,13,26,.5));border:1px solid #232a50}" +
      ".ny-l{font-size:10.5px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#7c8cff}" +
      ".ny-n{font-weight:700;font-size:15px;line-height:1.25;color:#f4f6fb}.ny-n small{display:block;font-weight:600;color:#98a1bc;font-size:12px;margin-top:2px}" +
      ".ny-pr{font-size:22px;font-weight:800;letter-spacing:-.02em;color:#f4f6fb}" +
      ".ny-pl{align-self:center;flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-size:20px;font-weight:800;color:#fff;background:linear-gradient(135deg,#ed3124,#7c8cff);box-shadow:0 0 0 4px rgba(124,140,255,.14)}" +
      ".ny-f{position:relative;overflow:hidden;border-color:rgba(237,49,36,.55);background:linear-gradient(160deg,rgba(237,49,36,.16),rgba(124,140,255,.14))}" +
      ".ny-f .ny-l{color:#ff8a6d}" +
      ".ny-f::after{content:\"\";position:absolute;inset:0;background:linear-gradient(115deg,transparent 40%,rgba(255,255,255,.16) 50%,transparent 60%) -150% 0/250% 100% no-repeat;animation:none;pointer-events:none}" +
      ".ny-f .ny-pr{display:flex;align-items:center;gap:8px}.ny-fr{display:inline-block;padding:3px 11px;border-radius:999px;font-size:13px;font-weight:800;letter-spacing:.08em;color:#fff;background:linear-gradient(135deg,#ff5a45,#ed3124);box-shadow:0 6px 16px -6px rgba(237,49,36,.8)}" +
      ".ny-b{margin-left:auto;align-self:center;display:inline-flex;align-items:center;gap:10px;padding:15px 26px;border-radius:999px;font-weight:800;font-size:15px;text-decoration:none;color:#fff;background:linear-gradient(135deg,#ff4d3d,#ed3124 55%,#c9201a);box-shadow:0 14px 30px -12px rgba(237,49,36,.8),inset 0 1px 0 rgba(255,255,255,.3);transition:transform .18s,box-shadow .18s}" +
      ".ny-b:hover{transform:translateY(-2px);box-shadow:0 18px 34px -12px rgba(237,49,36,.9),inset 0 1px 0 rgba(255,255,255,.3)}" +
      "@media(max-width:700px){.ny-b{margin-left:0;width:100%;justify-content:center}.ny-i{flex:1 1 100%}.ny-pl{margin:-2px auto}}" +
      "@media(max-width:560px){.ny-s{width:96px;height:96px;margin:12px}.ny-s b{font-size:28px}.ny-cd{order:3}}" +
      "@media(prefers-reduced-motion:reduce){.ny-st,.ny-s::before,.ny-s::after,.ny-f::after,.ny-t h3 em,.ny-k i{animation:none}.ny-b{transition:none}}";
    document.head.appendChild(s);
  }
  function left(end) {
    var ms = end - Date.now(); if (ms <= 0) return "";
    var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
    return h >= 24 ? Math.floor(h / 24) + "d " + (h % 24) + "h left" : h + "h " + m + "m left";
  }
  /* fireworks and a little confetti on a canvas behind the text; paused when the banner is off screen or the tab is hidden */
  function fireworks(box, cv) {
    var ctx = cv.getContext("2d"), W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), P = [], run = false, raf = 0, last = 0, next = 0;
    var COL = ["#ed3124", "#ff6a4d", "#7c8cff", "#a98bff", "#ffffff", "#f5c451", "#c9d0ff"];
    function size() { var r = box.getBoundingClientRect(); W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function burst() {
      var x = W * (0.42 + Math.random() * 0.55), y = H * (0.12 + Math.random() * 0.42), c = COL[Math.floor(Math.random() * COL.length)], n = 36 + Math.floor(Math.random() * 14);
      for (var i = 0; i < n; i++) { var a = (i / n) * Math.PI * 2 + Math.random() * 0.2, v = 1.2 + Math.random() * 2.2; P.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, d: 0.011 + Math.random() * 0.01, c: Math.random() < 0.25 ? "#fff" : c, r: 1.2 + Math.random() * 1.2, g: 0.03 }); }
    }
    function confetti() {
      for (var i = 0; i < 3; i++) P.push({ x: Math.random() * W, y: -8, vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 0.7, life: 1, d: 0.0035, c: COL[Math.floor(Math.random() * COL.length)], r: 2.2, g: 0.002, k: 1, rot: Math.random() * 6 });
    }
    function frame(t) {
      if (!run) return;
      raf = requestAnimationFrame(frame);
      if (t - last < 33) return; last = t;
      ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = "rgba(0,0,0,.22)"; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      if (t > next) { burst(); if (Math.random() < 0.4) confetti(); next = t + 1100 + Math.random() * 900; }
      for (var i = P.length - 1; i >= 0; i--) {
        var p = P[i]; p.vy += p.g; p.vx *= p.k ? 1 : 0.985; p.vy *= p.k ? 1 : 0.985; p.x += p.vx; p.y += p.vy; p.life -= p.d;
        if (p.life <= 0 || p.y > H + 10) { P.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, p.life);
        if (p.k) { p.rot += 0.08; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); ctx.restore(); }
        else { ctx.beginPath(); ctx.fillStyle = p.c; ctx.arc(p.x, p.y, p.r, 0, 6.2832); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
    function start() { if (run || document.hidden) return; run = true; raf = requestAnimationFrame(frame); }
    function stop() { run = false; cancelAnimationFrame(raf); }
    size(); window.addEventListener("resize", size);
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { en[0].isIntersecting ? start() : stop(); }).observe(box); else start();
    document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });
  }
  function build(B) {
    if (!B || Date.now() > B.end) return;
    var mine = svc && sl(B.service) === slug;
    if (svc && !mine) return;
    var anchor = home ? document.getElementById("flash") || document.getElementById("pricing") : hub ? document.getElementById("flash") || document.getElementById("streaming") : document.getElementById("plans");
    if (!anchor || document.getElementById("nyBar")) return;
    css();
    var o = window.__OVR || {}, key = B.service + "|Standard|1 Year", x = o[key] || {}, price = x.p > 0 ? x.p : 600;
    var endTxt = new Date(B.end).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
    var el = document.createElement("section"); el.className = "ny"; el.id = "nyBar"; el.setAttribute("aria-label", B.title);
    el.innerHTML = '<div class="ny-c"><div class="ny-st" aria-hidden="true"></div><canvas class="ny-fx" aria-hidden="true"></canvas>' +
      '<div class="ny-h"><div class="ny-s" aria-hidden="true"><b>2027</b><span>NEW YEAR</span></div>' +
      '<div class="ny-t"><span class="ny-k"><i></i>New Year offer &#127878;</span><h3>Buy 1, <em>get 1 free</em></h3>' +
      '<p>Buy ' + esc(B.service) + ' for 1 year and get a second one free. We send it to you as a gift link: keep it, or share it with anyone.</p></div>' +
      '<span class="ny-cd" id="nyCd">' + esc(left(B.end)) + ' &middot; ends ' + esc(endTxt) + '</span></div>' +
      '<div class="ny-g"><div class="ny-i"><span class="ny-l">You buy</span><span class="ny-n">' + esc(B.service) + '<small>Standard &middot; 1 Year</small></span><span class="ny-pr">\u09F3' + Number(price).toLocaleString("en-US") + '</span></div>' +
      '<span class="ny-pl" aria-hidden="true">+</span>' +
      '<div class="ny-i ny-f"><span class="ny-l">You get</span><span class="ny-n">A second one, as a gift link<small>Send it to anyone to claim</small></span><span class="ny-pr"><span class="ny-fr">FREE</span></span></div>' +
      '<a class="ny-b" href="' + (svc ? "#plans" : "/services/" + sl(B.service) + "/") + '">' + (svc ? "See the plan" : "Get the offer") + ' &rarr;</a></div></div>';
    anchor.parentNode.insertBefore(el, anchor);
    var cd = document.getElementById("nyCd");
    setInterval(function () { var t = left(B.end); if (t) cd.textContent = t + " \u00b7 ends " + endTxt; else el.remove(); }, 30000);
    if (!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) fireworks(el.querySelector(".ny-c"), el.querySelector(".ny-fx"));
  }
  function go() { build(window.__BOGO); }
  if (window.__OVR) return go();
  var e = document.createElement("script"); e.src = "/api/catalog?a=ovr"; e.onload = go; document.head.appendChild(e);
})();
