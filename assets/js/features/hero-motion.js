/* Home hero: word reveal, rolling brand ticker, a spotlight card with a logo switcher. */
// ===== Home hero motion =====
(function(){
  const hero=$("#home"),title=$(".hx-title"),SEL=document.documentElement.classList; /* 'selecting' is set while text is selected: the hero then stands still so the selection does not blink */
  if(!hero||!title)return;
  const calm=matchMedia("(prefers-reduced-motion: reduce)").matches,eco=calm; /* calm = the person asked for no motion */
  const fine=matchMedia("(pointer:fine)").matches;
  if(!calm)splitWords(title);
  /* When the word-by-word intro has finished, drop its per-word animation layers: the heading is then plain static text (same look, nothing left to flicker under a selection). */
  if(!calm){let left=title.querySelectorAll(".w").length;title.addEventListener("animationend",e=>{if(e.animationName==="hx-word"&&--left<=0)title.classList.add("hx-done")})}

  // Services in the spotlight, in rail order. Every card opens its own service page.
  const PICK=["Netflix","Amazon Prime Video","Spotify","YouTube Premium","Disney+"];
  const SV=PICK.map(n=>(typeof PRODUCTS!=="undefined"?PRODUCTS:[]).find(p=>p.name===n)).filter(p=>p&&LOGOS[LOGO_OF[p.name]]).map(p=>{
    const k=LOGO_OF[p.name],L=LOGOS[k];
    const from=Math.min(...p.variants.flatMap(v=>v.plans.map(x=>x.p)));
    return{k,n:p.name,L,from,href:"/services/"+slug(p.name)+"/"};
  });
  const N=SV.length;
  const lg=s=>s.L.txt?`<i class="hx-ini">${s.L.txt}</i>`:`<svg viewBox="${s.L.vb}"><path d="${s.L.p}"/></svg>`;
  const col=s=>s.L.bg==="#1E2545"||s.L.bg==="#000000"||s.L.bg==="#000"?"#fff":s.L.bg;
  const price=s=>s.from?taka(s.from):"";

  // ---------- Pause the hero's looping animations while it is off screen ----------
  const heroEl=$("#home");let heroOff=false;
  if(heroEl&&"IntersectionObserver" in window)new IntersectionObserver(e=>{heroOff=!e[e.length-1].isIntersecting;heroEl.classList.toggle("hx-off",heroOff)},{rootMargin:"120px 0px"}).observe(heroEl);

  // ---------- Spotlight: one service in a big card, a logo switcher next to it ----------
  const spot=$("#hxSpot"),stage=$("#hxStage");
  if(spot&&N){
    const SP=SV.slice(0,5).map(s=>{
      const p=PRODUCTS.find(x=>x.name===s.n),vs=p.variants.map(v=>(v.n||"").split(" · ")[0].replace(/ Edition$/,"")).filter(Boolean);
      const chips=[...new Set(vs.length>1?vs:p.variants.flatMap(v=>v.plans.map(x=>x.v)))].slice(0,4);
      return Object.assign({},s,{cat:p.cat,desc:p.desc||"",chips,types:p.variants.length});
    });
    const DAYS=[23,28,19,26,21,30],fmtD=d=>new Date(Date.now()+d*864e5).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
    spot.innerHTML=`<div class="sp-phone" id="spPhone" aria-hidden="true"><div class="sp-ph-in"><small data-bn="আমার অ্যাকাউন্ট">My account</small><b data-bn="আপনার সাবস্ক্রিপশন">Your subscriptions</b><div class="sp-ph-card"><div class="sp-ph-top"><span class="sp-ph-logo" id="phLogo"></span><div><b id="phName"></b><small id="phPlan"></small></div></div><span class="sp-ph-days"><b id="phDays"></b> <span data-bn="দিন বাকি">days left</span></span><div class="sp-ph-row"><span data-bn="মেয়াদ শেষ">Active until</span><b id="phDate"></b></div><div class="sp-ph-row"><span data-bn="পাসওয়ার্ড">Password</span><b>\u2022 \u2022 \u2022 \u2022 \u2022</b></div><span class="sp-ph-pay"><span data-bn="অনলাইনে পেমেন্ট">Pay online</span> \u2192</span></div></div></div>`
      +`<div class="sp-card" id="spCard">`
      +`<div class="sp-body" id="spBody" aria-live="polite"><div class="sp-top"><span class="sp-logo" id="spLogo"></span><div><b class="sp-name" id="spName"></b><small class="sp-meta" id="spMeta"></small></div></div><p class="sp-desc" id="spDesc"></p><div class="sp-feat" id="spChips"></div><div class="sp-bot"><div><small data-bn="শুরু">Starting from</small><b class="sp-price"><span id="spPrice"></span> <em data-bn="/ মাস">/ month</em></b></div><a class="btn grad-bg sp-go" id="spGo" href="#"><span data-bn="প্ল্যান দেখুন">View plans</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div></div><span class="sp-sheen" aria-hidden="true"></span></div>`
      +`<div class="sp-rail" role="group" aria-label="Choose a service to preview">${SP.map((s,i)=>`<button type="button" data-i="${i}" title="${s.n}" aria-label="${s.n}" aria-pressed="false"><span class="sp-bar"></span></button>`).join("")}<a class="sp-all" href="/services/"><span data-bn="সব ${PRODUCTS.filter(p=>p.cat!=="Bundle").length}টি সার্ভিস দেখুন">Browse all ${PRODUCTS.filter(p=>p.cat!=="Bundle").length} services</span> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>`;
    const el=id=>spot.querySelector("#"+id),btns=[...spot.querySelectorAll(".sp-rail button")],card=el("spCard"),body=el("spBody"),phone=el("spPhone");
    let cur=-1,touched=false,raf=0;
    /* the price counts up to its value (about half a second); with reduced motion it just shows */
    const countTo=(n,txt)=>{
      cancelAnimationFrame(raf);const t=el("spPrice");
      if(calm||!n){t.textContent=txt;return}
      const t0=performance.now(),D=520;
      const tick=now=>{const k=Math.min(1,(now-t0)/D),e=1-Math.pow(1-k,3);t.textContent=k<1?taka(Math.round(n*e)):txt;if(k<1)raf=requestAnimationFrame(tick)};
      raf=requestAnimationFrame(tick);
    };
    const play=()=>{
      if(calm)return;
      body.classList.remove("in");phone.classList.remove("in");card.classList.remove("shine");void body.offsetWidth;body.classList.add("in");phone.classList.add("in");card.classList.add("shine");
    };
    const show=i=>{
      const first=cur===-1;cur=i;const s=SP[i];
      el("spLogo").style.setProperty("--bg",s.L.bg);el("spLogo").style.setProperty("--fg",s.L.fg);el("spLogo").innerHTML=lg(s);
      el("spName").textContent=s.n;el("spMeta").textContent=s.cat+(s.types>1?" \u00b7 "+s.types+" plan types":"");
      el("spDesc").textContent=s.desc;
      const top=s.chips.slice(0,2).map(c=>`<span>${c.replace(/</g,"&lt;")}</span>`).join(""),more=s.chips.length>2?`<span class="sp-more">+${s.chips.length-2} more</span>`:"";
      el("spChips").innerHTML=top+more;
      if(first)el("spPrice").textContent=price(s);else countTo(s.from,price(s));el("spGo").href=s.href;el("spGo").setAttribute("aria-label","View "+s.n+" plans");
      el("phLogo").style.setProperty("--bg",s.L.bg);el("phLogo").style.setProperty("--fg",s.L.fg);el("phLogo").innerHTML=lg(s);
      el("phName").textContent=s.n;el("phPlan").textContent=s.chips[0]||s.cat;
      el("phDays").textContent=DAYS[i%DAYS.length];el("phDate").textContent=fmtD(DAYS[i%DAYS.length]);
      stage.style.setProperty("--sc",col(s));btns.forEach((b,k)=>b.setAttribute("aria-pressed",k===i?"true":"false"));
      if(first){body.classList.add("in");phone.classList.add("in")}else{spot.classList.remove("first");play()}
    };
    const go=(i,instant)=>{
      if(i===cur)return;
      if(instant||calm){show(i);return}
      body.classList.add("out");setTimeout(()=>{body.classList.remove("out");show(i)},170);
    };
    /* A visitor's own pick ends the automatic rotation for good: the progress bar then stays full and the hint goes away. */
    const stop=()=>{touched=true;spot.classList.remove("auto")};
    btns.forEach((b,k)=>b.addEventListener("click",()=>{stop();go(k)}));
    /* Swipe left or right on the card (phones and tablets) to move to the next or previous service. */
    let sx=0,sy=0,tr=false;
    spot.addEventListener("touchstart",e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;tr=e.touches.length===1},{passive:true});
    spot.addEventListener("touchend",e=>{if(!tr)return;tr=false;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.4){stop();go((cur+(dx<0?1:-1)+SP.length)%SP.length)}},{passive:true});
    spot.classList.add("first"); /* the first card is simply there: no count-up, no rise-in */
    show(0);
    /* Automatic rotation is driven by the active tile's progress bar (6 s, CSS only): when it finishes, the next service shows.
       The bar pauses while the pointer is over the card, while text is selected and while the hero is off screen. */
    if(!calm&&!eco){
      spot.classList.add("auto");
      spot.addEventListener("animationend",e=>{if(e.animationName==="sp-fill"&&!touched)go((cur+1)%SP.length)});
    }
  }

  // ---------- Parallax fade of copy on scroll ----------
  if(!eco)addEventListener("scroll",()=>{const f=Math.min(1,Math.max(0,scrollY/(hero.offsetHeight*.7)));hero.style.setProperty("--hs",f.toFixed(3))},{passive:true});
})();
