/* Phone bottom tab bar: Home / Services / Cart / Account. Phones only (<=640px). */
(function(){
  if(window.__sxTabs)return;window.__sxTabs=1;
  var mq=window.matchMedia("(max-width:640px)");
  var path=location.pathname.replace(/index\.html$/,"");
  var ic={
   home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
   svc:'<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
   search:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
   help:'<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z"/><path d="m12 7.3.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z" fill="currentColor" stroke-width="1"/>',
   me:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>'};
  var svg=function(k){return'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ic[k]+'</svg>'};
  var act=path==="/"?0:path.indexOf("/services")===0?1:path.indexOf("/account")===0?4:-1;
  var nav=document.createElement("div");nav.className="sx-tb";nav.setAttribute("role","navigation");nav.setAttribute("aria-label","Quick navigation");
  nav.innerHTML='<i class="sx-tb-pill"></i>'+
   '<a class="sx-tb-i" href="/">'+svg("home")+'<span>Home</span></a>'+
   '<a class="sx-tb-i" href="/services/">'+svg("svc")+'<span>Services</span></a>'+
   '<button type="button" class="sx-tb-i" id="sxTbSearch">'+svg("search")+'<span>Search</span></button>'+
   '<a class="sx-tb-i" id="sxTbHelp" href="#" target="_blank" rel="noopener" aria-label="Chat with the StreamX assistant">'+svg("help")+'<span>Chat</span></a>'+
   '<a class="sx-tb-i" href="/account/">'+svg("me")+'<span>Account</span></a>';
  var st=document.createElement("style");st.textContent=
   ".sx-tb{display:none}"+
   "@media(max-width:640px){"+
   "html.sx-tb-on{--tbh:calc(70px + env(safe-area-inset-bottom,0px))}"+
   "html.sx-tb-on body{padding-bottom:var(--tbh)}"+
   "html.sx-tb-on .sx-tb{display:grid;grid-template-columns:repeat(5,1fr);position:fixed;left:50%;transform:translateX(-50%);bottom:calc(8px + env(safe-area-inset-bottom,0px));width:min(420px,100% - 24px);height:60px;padding:6px;border-radius:30px;z-index:45;background:linear-gradient(180deg,rgba(30,37,76,.52),rgba(11,14,30,.5));-webkit-backdrop-filter:blur(22px) saturate(1.7);backdrop-filter:blur(22px) saturate(1.7);box-shadow:0 18px 44px -20px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.12),inset 0 0 0 1px rgba(255,255,255,.1);transition:opacity .25s,transform .35s cubic-bezier(.2,.9,.3,1.1)}"+
   "html.sx-tb-on .sx-tb.hide,html.mn-lock .sx-tb{opacity:0;pointer-events:none;transform:translate(-50%,16px)}"+
   ".sx-tb-pill{position:absolute;top:6px;bottom:6px;left:6px;width:calc((100% - 12px)/5);border-radius:24px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);box-shadow:0 8px 20px -10px rgba(237,49,36,.5),inset 0 1px 0 rgba(255,255,255,.1);transition:transform .45s cubic-bezier(.3,1.3,.5,1),opacity .25s;opacity:0}"+
   ".sx-tb-i{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;border:0;background:none;color:#a3acd0;font-weight:600;font-size:10.5px;line-height:1;font-family:inherit;text-decoration:none;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:color .25s}"+
   ".sx-tb-i.on{color:#fff}.sx-tb-i.on svg{color:#ff6a5c;filter:drop-shadow(0 0 8px rgba(237,49,36,.5))}"+
   ".sx-tb-i:active svg,.sx-tb-i:active .sx-tb-av{transform:scale(.88)}.sx-tb-i svg,.sx-tb-av{transition:transform .2s,box-shadow .25s}"+
   ".sx-tb-av{display:block;width:24px;height:24px;border-radius:50%;object-fit:cover;background:#1b2142;box-shadow:0 0 0 1.5px rgba(255,255,255,.3)}"+
   ".sx-tb-i.on .sx-tb-av{box-shadow:0 0 0 2px #ff6a5c,0 0 12px rgba(237,49,36,.55)}"+
   ".sx-tb-i em{position:absolute;top:3px;left:calc(50% + 4px);min-width:16px;height:16px;padding:0 4px;border-radius:9px;background:#ed3124;color:#fff;font:700 10px/16px inherit;font-family:inherit;text-align:center;font-style:normal}"+
   "html.sx-tb-on #cwBtn,html.sx-tb-on #cwBubble{display:none!important}"+
   /* Phone top bar: one full-width bar on the front page, All services and every service page: logo (and name) on the left; Install, cart, profile and menu on the right */
   "html.sx-tb-on .nav .navbar,html.sx-tb-on .nav.pill .navbar{width:calc(100% - 24px)!important;max-width:none!important;margin:0 auto!important;padding:8px 8px 8px 10px!important;gap:8px!important}"+
   "html.sx-tb-on .sp-nav .sp-navin,html.sx-tb-on .sp-nav.sp-compact .sp-navin{width:calc(100% - 24px)!important;max-width:none!important;margin:0 auto!important;padding:8px 8px 8px 10px!important;gap:8px!important;border-radius:26px!important}"+
   "html.sx-tb-on .nav .navbar nav,html.sx-tb-on .nav.pill .navbar nav{left:0!important;right:0!important;width:auto!important}"+
   "html.sx-tb-on .nav .nr,html.sx-tb-on .sp-nr{display:flex!important;align-items:center;gap:8px;margin-left:auto!important;flex:none}"+
   "html.sx-tb-on .nav .logo,html.sx-tb-on .sp-brand{display:flex;align-items:center;gap:10px;flex:none;min-width:0;text-decoration:none;color:#fff}"+
   "html.sx-tb-on .nav .logo img,html.sx-tb-on .sp-brand img{width:40px;height:40px;border-radius:12px;flex:none}"+
   "@media(min-width:430px){html.sx-tb-on .nav .logo::after,html.sx-tb-on .sp-brand::after{content:'StreamX';font:800 17px/1 Manrope,system-ui,sans-serif;letter-spacing:-.2px;color:#fff}}"+
   "html.sx-tb-on #acctBtn,html.sx-tb-on .sp-nr .sp-acct[href='/account/']{display:grid!important;place-items:center;width:40px;height:40px;padding:0;border-radius:99px;position:relative}"+
   "html.sx-tb-on #acctBtn img,html.sx-tb-on .sp-nr .sp-acct[href='/account/'] img{width:28px;height:28px;border-radius:50%;object-fit:cover}"+
   "html.sx-tb-on .nav .nr .cartbtn,html.sx-tb-on .sp-nr .sp-cartb{width:40px;height:40px;padding:0;display:grid;place-items:center;position:relative}"+
   "html.sx-tb-on .sp-nav nav{display:none!important}"+
   "html.sx-tb-on .sp-nav .sp-navin{flex-wrap:nowrap}"+
   "html.sx-tb-on .nav .navbar,html.sx-tb-on .nav.pill .navbar,html.sx-tb-on .sp-nav .sp-navin,html.sx-tb-on .sp-nav.sp-compact .sp-navin{background:linear-gradient(180deg,rgba(26,32,68,.96),rgba(10,13,28,.97))!important;-webkit-backdrop-filter:blur(22px) saturate(1.7)!important;backdrop-filter:blur(22px) saturate(1.7)!important;box-shadow:0 18px 44px -20px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.12),inset 0 0 0 1px rgba(255,255,255,.04)!important}"+
   "html.sx-tb-on .nav.scrolled .navbar,html.sx-tb-on .sp-nav.sp-scrolled .sp-navin{background:linear-gradient(180deg,rgba(22,28,60,.97),rgba(8,11,24,.98))!important}"+
   "html.sx-tb-on #burger{order:9}"+
   ".sx-mb{display:none}"+
   "html.sx-tb-on .sx-mb{display:grid;place-items:center;width:40px;height:40px;padding:0;margin:0;border-radius:99px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#fff;cursor:pointer}"+
   ".sx-mo{position:fixed;inset:0;z-index:48;background:rgba(5,7,16,.38);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;pointer-events:none;transition:opacity .3s}"+
   ".sx-mo.on{opacity:1;pointer-events:auto}"+
   ".sx-mp{position:fixed;left:12px;right:12px;top:calc(72px + env(safe-area-inset-top,0px));z-index:49;display:none;flex-direction:column;gap:3px;padding:12px 10px 10px;border-radius:30px;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:none;max-height:calc(100dvh - 72px - var(--tbh,70px) - 22px - env(safe-area-inset-top,0px));background:radial-gradient(300px circle at 100% 0,rgba(79,107,255,.3),transparent 62%),radial-gradient(280px circle at 0 100%,rgba(237,49,36,.22),transparent 62%),linear-gradient(180deg,rgba(24,30,64,.6),rgba(9,12,26,.58));-webkit-backdrop-filter:blur(28px) saturate(1.6);backdrop-filter:blur(28px) saturate(1.6);border:1px solid rgba(255,255,255,.13);box-shadow:0 34px 80px -22px rgba(0,0,0,.85),inset 0 1px 0 rgba(255,255,255,.16)}"+
   ".sx-mp::-webkit-scrollbar{display:none}"+
   ".sx-mp.on{display:flex;transform-origin:100% 0;animation:sxMp .38s cubic-bezier(.2,.9,.3,1.1)}"+
   "@keyframes sxMp{from{opacity:0;transform:translateY(-10px) scale(.96)}to{opacity:1;transform:none}}"+
   ".sx-mp h6{margin:2px 10px 6px;font:800 10.5px/1 Manrope,system-ui,sans-serif;letter-spacing:1.6px;text-transform:uppercase;color:rgba(201,208,240,.55)}"+
   ".sx-mp a{position:relative;display:flex;align-items:center;gap:14px;padding:8px 12px 8px 8px;border-radius:20px;color:#e4e8f7;text-decoration:none;font-weight:700;font-size:16px;-webkit-tap-highlight-color:transparent;transition:background .25s,transform .2s}"+
   ".sx-mp.on a{animation:sxMi .5s cubic-bezier(.2,.9,.3,1) both;animation-delay:calc(var(--k,0)*32ms + 70ms)}"+
   "@keyframes sxMi{from{opacity:0;transform:translate3d(-14px,0,0)}to{opacity:1;transform:none}}"+
   ".sx-mp a:active{transform:scale(.97);background:rgba(255,255,255,.06)}"+
   ".sx-mp a::after{content:\"\";width:7px;height:7px;margin-left:auto;border-top:2px solid currentColor;border-right:2px solid currentColor;transform:rotate(45deg);opacity:.3;flex:none}"+
   ".sx-mp .mi{flex:none;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;color:#c9d0f0;background:linear-gradient(160deg,rgba(255,255,255,.12),rgba(255,255,255,.03));border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 1px 0 rgba(255,255,255,.16)}"+
   ".sx-mp .mi svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;overflow:visible}"+
   ".sx-mp a[aria-current]{color:#fff;background:linear-gradient(135deg,rgba(237,49,36,.24),rgba(237,49,36,.05));box-shadow:inset 0 0 0 1px rgba(237,49,36,.4)}"+
   ".sx-mp a[aria-current] .mi{color:#fff;background:linear-gradient(135deg,#ed3124,#ff6a3d);border-color:transparent;box-shadow:0 8px 20px -6px rgba(237,49,36,.7),inset 0 1px 0 rgba(255,255,255,.35)}"+
   ".sx-mp a[aria-current]::after{opacity:.8}"+

   ".sx-mp .sx-pf{gap:13px;padding:11px 14px 11px 11px;border-radius:24px;background:linear-gradient(135deg,rgba(237,49,36,.26),rgba(237,49,36,.05));box-shadow:inset 0 0 0 1px rgba(237,49,36,.38)}"+
   ".sx-pa{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;overflow:hidden;background:linear-gradient(135deg,#ed3124,#ff6a3d);color:#fff;box-shadow:0 8px 20px -8px rgba(237,49,36,.8)}.sx-pa svg{width:22px;height:22px}.sx-pa img{width:100%;height:100%;object-fit:cover}"+
   ".sx-pt{min-width:0}.sx-pt b{display:block;font-size:16px;line-height:1.2;color:#fff}.sx-pt small{display:block;margin-top:3px;font-size:12.5px;font-weight:600;line-height:1.35;color:#b4bcd6}"+
   ".sx-qa{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:6px 0 4px}"+
   ".sx-mp .sx-q{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;padding:13px 4px 11px;border-radius:20px;border:1px solid rgba(255,255,255,.1);background:linear-gradient(160deg,rgba(255,255,255,.09),rgba(255,255,255,.025));color:#e4e8f7;font:700 12.5px/1 Manrope,system-ui,sans-serif;cursor:pointer;text-align:center;-webkit-tap-highlight-color:transparent}"+
   ".sx-mp .sx-q::after{display:none}.sx-q svg{width:23px;height:23px}.sx-q:active{transform:scale(.95)}"+
   ".sx-q em{position:absolute;top:7px;left:calc(50% + 8px);min-width:17px;height:17px;padding:0 5px;border-radius:9px;background:#ed3124;color:#fff;font:800 10.5px/17px Manrope,system-ui,sans-serif;font-style:normal}"+
   ".sx-mp .sx-ic{position:relative;overflow:hidden;display:flex;flex-wrap:wrap;align-items:center;gap:12px 13px;width:100%;margin:6px 0 4px;padding:13px 13px 13px 12px;border:1px solid rgba(255,255,255,.14);border-radius:26px;text-align:left;color:#fff;cursor:pointer;font-family:Manrope,system-ui,sans-serif;-webkit-tap-highlight-color:transparent;background:radial-gradient(220px circle at 0 0,rgba(237,49,36,.5),transparent 65%),radial-gradient(200px circle at 100% 100%,rgba(79,107,255,.32),transparent 62%),linear-gradient(160deg,#1d2350,#0c1022);box-shadow:0 22px 44px -20px rgba(237,49,36,.55),inset 0 1px 0 rgba(255,255,255,.22)}"+
   ".sx-ic::before{content:'';position:absolute;top:0;bottom:0;left:-60%;width:40%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16),transparent);transform:skewX(-18deg);animation:sxShine 4.5s ease-in-out 1.2s infinite}"+
   "@keyframes sxShine{0%,55%{left:-60%}100%{left:130%}}@media(prefers-reduced-motion:reduce){.sx-ic::before{animation:none}}"+
   ".sx-ic:active{transform:scale(.98)}"+
   ".sx-ig{position:relative;flex:none;width:54px;height:54px;border-radius:16px;display:grid;place-items:center;background:rgba(255,255,255,.07);box-shadow:0 0 0 1px rgba(255,255,255,.18),0 10px 24px -8px rgba(237,49,36,.8)}.sx-ig img{width:46px;height:46px;border-radius:12px;display:block}"+
   ".sx-it{position:relative;flex:1;min-width:0;display:block}.sx-it small{display:block;font-size:10.5px;font-weight:800;letter-spacing:1.3px;text-transform:uppercase;color:#ff8f84}.sx-it b{display:block;margin-top:3px;font-size:16.5px;line-height:1.15}.sx-it span{display:block;margin-top:3px;font-size:12px;font-weight:600;line-height:1.3;color:#b4bcd6}"+
   ".sx-ib2{position:relative;flex:1 1 100%;justify-content:center;display:inline-flex;align-items:center;gap:7px;height:42px;padding:0 14px;border-radius:99px;background:linear-gradient(135deg,#ed3124,#ff5a4a);font-weight:800;font-size:13.5px;box-shadow:0 8px 18px -8px rgba(237,49,36,.9),inset 0 1px 0 rgba(255,255,255,.35)}.sx-ib2 svg{width:16px;height:16px}"+
   ".sx-mp .mi{box-sizing:border-box;padding:0!important;margin:0!important}"+
   ".sx-mp .rf{stroke:currentColor!important;stroke-dasharray:none!important;stroke-dashoffset:0!important}"+
   ".sx-ml{display:grid;grid-template-columns:1fr 1fr;gap:8px}"+
   ".sx-mp .sx-ml a{gap:10px;min-width:0;padding:8px 8px 8px 8px;border-radius:18px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);font-size:14.5px;line-height:1.2}"+
   ".sx-mp .sx-ml a::after{display:none}.sx-mp .sx-ml .mi{width:36px;height:36px;border-radius:12px}.sx-mp .sx-ml .mi svg{width:19px;height:19px}"+
   ".sx-mp .sx-ml a span{min-width:0;overflow-wrap:anywhere}.sx-ml a:nth-child(odd):last-child{grid-column:1/-1}"+
   "html.sx-tb-on .sp-buybar{bottom:var(--tbh);padding-bottom:10px}"+
   "html.sx-tb-on .hs-fab{display:none!important}"+
   "html.sx-tb-on .sp-toast{bottom:calc(var(--tbh) + 14px)}"+
   "}";
  document.head.appendChild(st);
  document.body.appendChild(nav);
  var items=nav.querySelectorAll(".sx-tb-i"),pill=nav.querySelector(".sx-tb-pill");
  function setActive(i){items.forEach(function(e,k){e.classList.toggle("on",k===i)});if(i<0){pill.style.opacity=0}else{pill.style.opacity=1;pill.style.transform="translateX("+(i*100)+"%)"}}
  setActive(act);
  window.sxMenuInstall=true;   /* the install card lives in the menu sheet (features/install-app.js skips its own bottom card) */
  /* service pages (phone): a menu button replaces the account icon in the top bar and lists the page sections */
  var spNr=document.querySelector(".sp-nr"),spNav=document.querySelector(".sp-nav nav"),hm=document.getElementById("menu"),hb=document.getElementById("burger"),isSp=!!(spNr&&spNav);
  if(isSp||(hm&&hb)){
    var mb;
    if(isSp){
      mb=document.createElement("button");mb.type="button";mb.className="sx-mb";mb.setAttribute("aria-label","Menu");mb.setAttribute("aria-expanded","false");
      mb.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg>';
      spNr.appendChild(mb);
    }else mb=hb;
    var srcNav=isSp?spNav:hm;
    var mp=document.createElement("div");mp.className="sx-mp";mp.setAttribute("role","dialog");mp.setAttribute("aria-label","Menu");document.body.appendChild(mp);
    var mo=document.createElement("div");mo.className="sx-mo";document.body.appendChild(mo);
    var shut=function(){mp.classList.remove("on");mo.classList.remove("on");mb.setAttribute("aria-expanded","false");if(!isSp)mb.classList.remove("mn-on")};
    var I={
      home:['i-home','<path class="rf" d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h5v-6h4v6h5V10"/>'],
      play:['i-play','<rect x="3" y="5" width="18" height="14" rx="3.5"/><path class="pl" d="M10.4 9.4v5.2l4.3-2.6z" fill="currentColor" stroke="none"/>'],
      music:['i-music','<path class="b1" d="M6 18V10"/><path class="b2" d="M12 18V5"/><path class="b3" d="M18 18v-6"/>'],
      ai:['i-ai','<path class="sp" d="M11 3.5l1.9 5.4 5.4 1.9-5.4 1.9L11 18.1l-1.9-5.4-5.4-1.9 5.4-1.9z"/><path class="sm" d="M19 15v4M17 17h4"/>'],
      check:['i-check','<rect x="4" y="4" width="16" height="16" rx="4.5"/><path class="ck" d="M8.2 12.4l2.6 2.6 5-5.2"/>'],
      gift:['i-gift','<rect x="3.5" y="10" width="17" height="10" rx="2"/><path d="M12 10v10M3.5 14h17"/><path class="bow" d="M12 10c-2.4-4.4-6-3-5 0 .4 1.4 3 1 5 0zm0 0c2.4-4.4 6-3 5 0-.4 1.4-3 1-5 0z"/>'],
      book:['i-book','<path class="pg" d="M4 5.5c3-1 5.5-.5 8 1 2.5-1.5 5-2 8-1V18c-3-1-5.5-.5-8 1-2.5-1.5-5-2-8-1z"/><path d="M12 6.5V19"/>'],
      card:['i-card','<g class="cd"><rect x="3" y="6" width="18" height="12" rx="2.8"/><path d="M3 10.5h18M7 15h3"/></g>'],
      shield:['i-shield','<path class="sh" d="M12 3 5 6v5.5c0 4.4 3 7.4 7 9 4-1.6 7-4.6 7-9V6z"/><path d="m9.2 12 2 2 3.6-3.8"/>'],
      heart:['i-heart','<path class="ht" d="M12 20s-7.2-4.4-7.2-10A4.1 4.1 0 0 1 12 7.6 4.1 4.1 0 0 1 19.2 10c0 5.6-7.2 10-7.2 10z"/>'],
      thumb:['i-thumb','<path d="M7 11v9H4v-9z"/><path class="th" d="M7 11l4-7a2 2 0 0 1 2 2v3h5.4a2 2 0 0 1 2 2.3l-1 6A2 2 0 0 1 17.4 19H7"/>'],
      layers:['i-layers','<path class="l0" d="M12 3 3 8l9 5 9-5z"/><path d="m3 13 9 5 9-5"/>'],
      help:['i-help','<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/>'],
      tag:['i-tag','<g class="tg"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/></g>'],
      star:['i-star','<path class="st" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'],
      trend:['i-trend','<path class="tr" d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'],
      info:['i-q','<circle cx="12" cy="12" r="9"/><path class="qq" d="M12 11v5M12 7.8h.01" stroke-width="2.2"/>'],
      faq:['i-q','<circle cx="12" cy="12" r="9"/><path class="qq" d="M9.5 9.6a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1 1-1.1 1.8M12 17h.01" stroke-width="2"/>'],
      dot:['i-q','<circle cx="12" cy="12" r="3"/>']
    };
    var KEY={"/":"home","#streaming":"play","#music-audio":"music","#ai-tools":"ai","#productivity":"check","#gift-cards":"gift","#learning":"book","#virtual-cards":"card","#vpn":"shield","#dating":"heart","#facebook":"thumb","#bundle":"layers","#contact":"help","#plans":"tag","#combo":"layers","#trending":"trend","#about":"info","#reviews":"star","#faq":"faq","#why":"shield","#home":"home","#pricing":"tag","#how":"layers","#notices":"info","/gift/":"gift"};
    var G={
      me:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
      cart:'<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>',
      gift:'<rect x="3.5" y="10" width="17" height="10" rx="2"/><path d="M12 10v10M3.5 14h17"/><path d="M12 10c-2.4-4.4-6-3-5 0 .4 1.4 3 1 5 0zm0 0c2.4-4.4 6-3 5 0-.4 1.4-3 1-5 0z"/>',
      dl:'<path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/>',
      chat:'<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5V17A2.5 2.5 0 0 1 4 14.5z"/>'
    };
    var gs=function(k){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+G[k]+'</svg>'};
    function build(){
      var head=document.querySelector(".hb-hero")?"Browse categories":isSp?"On this page":"Explore",k=0,signed=false,av="",n=0;
      try{signed=!!localStorage.getItem("sx_session");if(signed){var v=JSON.parse(localStorage.getItem("sx_av")||"null");av=v&&v.p||""}}catch(e){}
      var cn=document.getElementById("spCartN")||document.getElementById("cartCount");n=cn&&!cn.hidden?(parseInt(cn.textContent,10)||0):0;
      mp.innerHTML=
        '<a class="sx-pf" href="/account/"><span class="sx-pa">'+gs("me")+'</span><span class="sx-pt"><b>'+(signed?"My account":"Sign in to My account")+'</b><small>Subscriptions, renewals and logins</small></span></a>'+
        '<div class="sx-qa">'+
          '<a class="sx-q" href="/gift/">'+gs("gift")+'<span>Gift</span></a>'+
          '<button type="button" class="sx-q" data-a="help">'+gs("chat")+'<span>Support</span></button>'+
        '</div>'+
        (window.sxCanInstall?'<button type="button" class="sx-ic" data-install data-a="inst"><span class="sx-ig"><img src="/assets/img/pwa/icon-192.png" alt="" width="52" height="52"></span><span class="sx-it"><small>Free · no app store</small><b>Install StreamX</b><span>Opens full screen, like a real app</span></span><span class="sx-ib2">'+gs("dl")+'Install</span></button>':'')+
        '<h6>'+head+'</h6><div class="sx-ml"></div>';
      if(av){var im=new Image();im.alt="";im.referrerPolicy="no-referrer";im.onload=function(){var pa=mp.querySelector(".sx-pa");if(pa){pa.textContent="";pa.appendChild(im)}};im.src=av}
      var list=mp.querySelector(".sx-ml");
      srcNav.querySelectorAll(":scope>a").forEach(function(a){
        if(a.hidden)return;
        var sp=a.querySelector("span"),label=(sp?sp.textContent:a.textContent).trim(),h=a.getAttribute("href")||"",ic=I[KEY[h]]||I.dot;
        if(!isSp&&h==="/gift/")return;   /* the Gift tile above already goes there */
        var c=document.createElement("a");c.href=h;c.style.setProperty("--k",k++);if(a.hasAttribute("aria-current")||a.classList.contains("on"))c.setAttribute("aria-current","true");
        c.innerHTML='<i class="mi"><svg class="'+ic[0]+'" viewBox="0 0 24 24" aria-hidden="true">'+ic[1]+'</svg></i><span></span>';c.lastChild.textContent=label;list.appendChild(c);
      });
    }
    function toggle(e){e.stopPropagation();if(mp.classList.contains("on"))return shut();
      build();mp.scrollTop=0;mp.classList.add("on");mo.classList.add("on");mb.setAttribute("aria-expanded","true");if(!isSp)mb.classList.add("mn-on");var f1=mp.querySelector("a,button");if(f1)try{f1.focus({preventScroll:true})}catch(e){}}
    if(isSp)mb.addEventListener("click",toggle);
    else mb.addEventListener("click",function(e){if(!mq.matches)return;e.preventDefault();e.stopImmediatePropagation();toggle(e)},true);   /* phones: the home menu button opens this sheet instead of the old list */
    mp.addEventListener("click",function(e){
      var q=e.target.closest("[data-a]");
      if(q){var t=q.getAttribute("data-a");shut();
        if(t==="help"){var hp=document.getElementById("sxTbHelp");if(hp)hp.click()}
        return}
      if(e.target.closest("a"))shut()});
    document.addEventListener("click",function(e){if(!mp.contains(e.target))shut()});
    addEventListener("scroll",shut,{passive:true});
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&mp.classList.contains("on")){shut();try{mb.focus({preventScroll:true})}catch(x){}}});   /* Escape closes the sheet and returns focus to the menu button */
  }
  /* signed-in customers see their profile photo in place of the account icon (photo cached by My account in localStorage "sx_av") */
  function avatar(){
    var a=nav.querySelector('a[href="/account/"]'),old=a&&a.querySelector(".sx-tb-av"),p="";
    try{if(localStorage.getItem("sx_session")){var v=JSON.parse(localStorage.getItem("sx_av")||"null");p=v&&v.p||""}}catch(e){}
    if(!a)return;
    if(!p){if(old){old.remove();var sv=a.querySelector("svg");if(sv)sv.style.display=""}return}
    if(old&&old.dataset.src===p)return;
    var im=new Image();im.className="sx-tb-av";im.alt="";im.width=24;im.height=24;im.referrerPolicy="no-referrer";im.dataset.src=p;
    im.onload=function(){var o=a.querySelector(".sx-tb-av");if(o)o.remove();var sv=a.querySelector("svg");if(sv)sv.style.display="none";a.insertBefore(im,a.firstChild)};
    im.src=p;
  }
  avatar();addEventListener("load",avatar);addEventListener("storage",avatar);addEventListener("pageshow",avatar);
  var H=nav.querySelector("#sxTbHelp");
  function wa(){var w=(typeof WA_NUMBER!=="undefined"&&WA_NUMBER)||"";if(w)H.href="https://wa.me/"+String(w).replace(/\D/g,"")+"?text="+encodeURIComponent("Hi StreamX, I need help")}
  wa();document.addEventListener("DOMContentLoaded",wa);window.addEventListener("load",wa);
  /* Chat opens the assistant (the hidden bubble button loads and opens it); where the chat is not available it stays a WhatsApp link */
  H.addEventListener("click",function(e){var b=document.getElementById("cwBtn");if(!b)return;e.preventDefault();if(window.sxBot&&window.sxBot.open)window.sxBot.open();else b.click()});
  nav.querySelector("#sxTbSearch").addEventListener("click",function(){var b=document.getElementById("sxSrchBtn");if(b)b.click()});
  function sync(){document.documentElement.classList.toggle("sx-tb-on",mq.matches)}
  sync();(mq.addEventListener?mq.addEventListener("change",sync):mq.addListener(sync));
  /* hide while typing (on-screen keyboard) */
  document.addEventListener("focusin",function(e){if(/^(input|textarea|select)$/i.test(e.target.tagName)&&!nav.contains(e.target))nav.classList.add("hide")});
  document.addEventListener("focusout",function(){setTimeout(function(){var a=document.activeElement;if(!a||!/^(input|textarea|select)$/i.test(a.tagName))nav.classList.remove("hide")},120)});
})();
