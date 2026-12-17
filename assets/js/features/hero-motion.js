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

  // Services in the spotlight, in rail order. Every card opens its own service page.
  const PICK=["Netflix","Spotify","YouTube Premium","Amazon Prime Video","ChatGPT","Disney+"];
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
    const SP=SV.slice(0,6).map(s=>{
      const p=PRODUCTS.find(x=>x.name===s.n),vs=p.variants.map(v=>(v.n||"").split(" · ")[0].replace(/ Edition$/,"")).filter(Boolean);
      const chips=[...new Set(vs.length>1?vs:p.variants.flatMap(v=>v.plans.map(x=>x.v)))].slice(0,4);
      return Object.assign({},s,{cat:p.cat,desc:p.desc||"",chips,types:p.variants.length});
    });
    const SHORT={"YouTube Premium":"YouTube","Amazon Prime Video":"Prime","Disney+":"Disney+"};
    const tileHtml=(s,cls)=>`<span class="${cls}" style="--bg:${s.L.bg};--fg:${s.L.fg}">${lg(s)}</span>`;
    const pad=n=>String(n).padStart(2,"0");
    spot.innerHTML=`<div class="sp-eye"><b data-bn="এখন জনপ্রিয়">Popular right now</b><i id="spNum"></i></div>`
      +`<div class="sp-card" aria-live="polite"><div class="sp-top"><span class="sp-logo" id="spLogo"></span><div><b class="sp-name" id="spName"></b><small class="sp-meta" id="spMeta"></small></div></div><p class="sp-desc" id="spDesc"></p><div class="sp-lbl" id="spLbl" data-bn="যে ধরনে পাবেন">Available as</div><div class="sp-feat" id="spChips"></div><div class="sp-bot"><div><small data-bn="শুরু">Starting from</small><b class="sp-price"><span id="spPrice"></span> <em data-bn="/ মাস">/ month</em></b></div><a class="btn grad-bg sp-go" id="spGo" href="#"><span data-bn="প্ল্যান দেখুন">View plans</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div></div>`
      +`<div class="sp-rail" role="group" aria-label="Choose a service to preview">${SP.map((s,i)=>`<button type="button" data-i="${i}" aria-label="${s.n}" aria-pressed="false">${tileHtml(s,"sp-t")}<span class="sp-nm">${SHORT[s.n]||s.n}</span><span class="sp-bar"></span></button>`).join("")}</div>`
      +`<p class="sp-hint"><span id="spHint" data-bn="প্রিভিউ দেখতে একটি সার্ভিস বাছুন">Pick a service to preview</span><a class="sp-all" href="/services/"><span data-bn="সব সার্ভিস দেখুন">View all services</span> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></p>`;
    const el=id=>spot.querySelector("#"+id),btns=[...spot.querySelectorAll(".sp-rail button")];
    let cur=-1,touched=false;
    const show=i=>{
      cur=i;const s=SP[i];
      el("spLogo").style.setProperty("--bg",s.L.bg);el("spLogo").style.setProperty("--fg",s.L.fg);el("spLogo").innerHTML=lg(s);
      el("spName").textContent=s.n;el("spMeta").textContent=s.cat+(s.types>1?" \u00b7 "+s.types+" plan types":"");
      el("spDesc").textContent=s.desc;el("spChips").innerHTML=s.chips.map(c=>`<span>${c.replace(/</g,"&lt;")}</span>`).join("");el("spLbl").hidden=!s.chips.length;
      el("spPrice").textContent=price(s);el("spGo").href=s.href;el("spGo").setAttribute("aria-label","View "+s.n+" plans");
      el("spNum").textContent=pad(i+1)+" / "+pad(SP.length);
      stage.style.setProperty("--sc",col(s));btns.forEach((b,k)=>b.setAttribute("aria-pressed",k===i?"true":"false"));
    };
    const go=(i,instant)=>{
      if(i===cur)return;
      if(instant||calm){show(i);return}
      spot.classList.add("swap");setTimeout(()=>{show(i);spot.classList.remove("swap")},200);
    };
    /* A visitor's own pick ends the automatic rotation for good: the progress bar then stays full and the hint goes away. */
    const stop=()=>{touched=true;spot.classList.remove("auto");el("spHint").hidden=true};
    btns.forEach((b,k)=>b.addEventListener("click",()=>{stop();go(k)}));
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
