/* Home hero: word reveal, rolling brand ticker, a spotlight card with a logo switcher. */
// ===== Home hero motion =====
(function(){
  const hero=$("#home"),title=$(".hx-title"),SEL=document.documentElement.classList; /* 'selecting' is set while text is selected: the hero then stands still so the selection does not blink */
  if(!hero||!title)return;
  const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,eco=calm||SEL.contains("lite"); /* calm = the person asked for no motion; eco = weak phone (lite mode keeps the animations, just lighter) */
  const fine=matchMedia("(pointer:fine)").matches;
  if(!calm)splitWords(title);
  /* When the word-by-word intro has finished, drop its per-word animation layers: the heading is then plain static text (same look, nothing left to flicker under a selection). */
  if(!calm){let left=title.querySelectorAll(".w").length;title.addEventListener("animationend",e=>{if(e.animationName==="hx-word"&&--left<=0)title.classList.add("hx-done")})}

  // Services shown in the carousel / ticker (key in LOGOS, label, regex to find the shop product for its price)
  // The original premium 12, plus six more popular services. Every tile opens its own service page.
  const PICK=["Netflix","Spotify","YouTube Premium","Amazon Prime Video","ChatGPT","Disney+","Apple Music","Canva","Claude","HBO Max","Udemy","Adobe Express","Gemini Plus","Crunchyroll"];
  const SV=PICK.map(n=>(typeof PRODUCTS!=="undefined"?PRODUCTS:[]).find(p=>p.name===n)).filter(p=>p&&LOGOS[LOGO_OF[p.name]]).map(p=>{
    const k=LOGO_OF[p.name],L=LOGOS[k];
    const from=Math.min(...p.variants.flatMap(v=>v.plans.map(x=>x.p)));
    return{k,n:p.name,L,from,href:"/services/"+slug(p.name)+"/"};
  });
  const N=SV.length,STEP=360/N;
  const lg=s=>s.L.txt?`<i class="hx-ini">${s.L.txt}</i>`:`<svg viewBox="${s.L.vb}"><path d="${s.L.p}"/></svg>`;
  const col=s=>s.L.bg==="#1E2545"||s.L.bg==="#000000"||s.L.bg==="#000"?"#fff":s.L.bg;
  const price=s=>s.from?taka(s.from):"";

  // ---------- Pause the hero's looping animations while it is off screen ----------
  const heroEl=$("#home");let heroOff=false;
  if(heroEl&&"IntersectionObserver" in window)new IntersectionObserver(e=>{heroOff=!e[e.length-1].isIntersecting;heroEl.classList.toggle("hx-off",heroOff)},{rootMargin:"120px 0px"}).observe(heroEl);

  // ---------- Rolling ticker ----------
  const list=$("#rlList"),pr=$("#rlPrice"),win=list&&list.parentElement;
  if(list){
    let i=0;const h=()=>win.clientHeight-4||30;
    // Only short names fit the ticker cleanly: every streaming, music, AI, learning, productivity and VPN service up to 9 letters
    const OKC=["Streaming","Music & Audio","AI Tools","Productivity","Learning","VPN"];
    const TK=(typeof PRODUCTS!=="undefined"?PRODUCTS:[]).filter(p=>OKC.includes(p.cat)&&p.name.length<=9&&!["HBO Max","Grammarly","Gamma AI","Apple TV+","Zoom Pro"].includes(p.name)&&LOGO_OF[p.name]&&LOGOS[LOGO_OF[p.name]]).map(p=>{
      const L=LOGOS[LOGO_OF[p.name]];return{n:p.name,L,from:Math.min(...p.variants.flatMap(v=>v.plans.map(x=>x.p)))};
    }),TN=TK.length;
    list.innerHTML=TK.concat(TK[0]).map(s=>`<b style="--c:${col(s)}">${lg(s)}${s.n}</b>`).join("");
    const setP=()=>{pr.textContent=price(TK[i%TN])||"৳"};setP();
    const tick=()=>{
      if(document.hidden||heroOff)return;
      i++;list.style.transition="transform .7s cubic-bezier(.77,0,.18,1)";list.style.transform=`translateY(${-i*(list.firstElementChild.offsetHeight)}px)`;setP();
      if(i===TN)setTimeout(()=>{list.style.transition="none";list.style.transform="translateY(0)";i=0},750);
    };
    if(!calm)setInterval(tick,2400);
  }

  // ---------- Spotlight: one service in a big card, a logo switcher next to it ----------
  const spot=$("#hxSpot"),stage=$("#hxStage");
  if(spot&&N){
    const SP=SV.slice(0,6).map(s=>{
      const p=PRODUCTS.find(x=>x.name===s.n),vs=p.variants.map(v=>(v.n||"").split(" · ")[0].replace(/ Edition$/,"")).filter(Boolean);
      const chips=[...new Set(vs.length>1?vs:p.variants.flatMap(v=>v.plans.map(x=>x.v)))].slice(0,4);
      return Object.assign({},s,{cat:p.cat,desc:p.desc||"",chips,types:p.variants.length});
    });
    const tileHtml=(s,cls)=>`<span class="${cls}" style="--bg:${s.L.bg};--fg:${s.L.fg}">${lg(s)}</span>`;
    spot.innerHTML=`<div class="sp-card" aria-live="polite"><div class="sp-top"><span class="sp-logo" id="spLogo"></span><div><b class="sp-name" id="spName"></b><small class="sp-meta" id="spMeta"></small></div></div><p class="sp-desc" id="spDesc"></p><div class="sp-chips" id="spChips"></div><div class="sp-bot"><div><small data-bn="শুরু">From</small><b class="sp-price"><span id="spPrice"></span> <em data-bn="/ মাস">/ month</em></b></div><a class="btn grad-bg sp-go" id="spGo" href="#"><span data-bn="প্ল্যান দেখুন">View plans</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div></div><div class="sp-rail" role="group" aria-label="Choose a service">${SP.map((s,i)=>`<button type="button" data-i="${i}" aria-label="${s.n}" aria-pressed="false">${tileHtml(s,"sp-t")}</button>`).join("")}</div>`;
    const el=id=>spot.querySelector("#"+id),btns=[...spot.querySelectorAll(".sp-rail button")];
    let cur=-1,timer=0,touched=false;
    const show=i=>{
      cur=i;const s=SP[i];
      el("spLogo").style.setProperty("--bg",s.L.bg);el("spLogo").style.setProperty("--fg",s.L.fg);el("spLogo").innerHTML=lg(s);
      el("spName").textContent=s.n;el("spMeta").textContent=s.cat+(s.types>1?" \u00b7 "+s.types+" plan types":"");
      el("spDesc").textContent=s.desc;el("spChips").innerHTML=s.chips.map(c=>`<span>${c.replace(/</g,"&lt;")}</span>`).join("");
      el("spPrice").textContent=price(s);el("spGo").href=s.href;el("spGo").setAttribute("aria-label","View "+s.n+" plans");
      stage.style.setProperty("--sc",col(s));btns.forEach((b,k)=>b.setAttribute("aria-pressed",k===i?"true":"false"));
    };
    const go=(i,instant)=>{
      if(i===cur)return;
      if(instant||calm){show(i);return}
      spot.classList.add("swap");setTimeout(()=>{show(i);spot.classList.remove("swap")},200);
    };
    btns.forEach((b,k)=>{
      b.addEventListener("click",()=>{touched=true;clearInterval(timer);go(k)});
      b.addEventListener("pointerenter",()=>{if(fine&&!touched){touched=true;clearInterval(timer)}});
    });
    show(0);
    /* Cycles every 5 s while the hero is on screen; stops for good as soon as the visitor picks one. */
    if(!calm&&!eco)timer=setInterval(()=>{if(document.hidden||heroOff||touched||SEL.contains("selecting"))return;go((cur+1)%SP.length)},5000);
  }

  // ---------- Parallax fade of copy on scroll ----------
  if(!eco)addEventListener("scroll",()=>{const f=Math.min(1,Math.max(0,scrollY/(hero.offsetHeight*.7)));hero.style.setProperty("--hs",f.toFixed(3))},{passive:true});
})();
