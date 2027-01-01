/* Pricing: pick a product, plan type and duration. */
// Pricing: choose a product, then the plan type, then how long
$("#pickProduct").innerHTML=[...CATS,"Bundle"].map(c=>`<optgroup label="${c==="Bundle"?"Premium Bundles":c==="18+"?"18+ (adults only)":c}">`+PRODUCTS.map((p,i)=>p.cat===c?`<option value="${i}">${dn(p.name)}</option>`:"").join("")+"</optgroup>").join("");
$("#pickProduct").onchange=e=>showPlans(+e.target.value);
/* #pricing is far below the first screen and the browser skips drawing it until it is near. Anything that measures it (scroll widths, offsets) or animates inside it waits until it has been seen, so it no longer forces that section to be laid out while the page loads. */
let prSeen=false;const prQ=[];
(function(){const el=$("#pricing");if(!el||!("IntersectionObserver" in window)){prSeen=true;return}
  const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){prSeen=true;io.disconnect();prQ.splice(0).forEach(f=>f())}},{rootMargin:"300px 0px"});io.observe(el)})();
const whenSeen=f=>prSeen?f():prQ.push(f);
// Service picker: category tabs + one row of services. The chosen service's plans show below.
(function(){
  const grid=$("#prSc"),tabs=$("#pkTabs"),row=$("#pkRow"),box=$("#prail");
  const logo=p=>p.packs?`<span class="stk">${PARTS[p.name].map(s=>tile(s,"")).join("")}</span>`:ptile(p);
  const MORE=["Gift Cards","Virtual Cards","Facebook","Dating","Bundle"];
  const groups=[...CATS.filter(c=>!MORE.includes(c)).map(c=>({id:c,label:c,cats:[c]})),{id:"More",label:"More",cats:MORE}].filter(g=>PRODUCTS.some(p=>g.cats.includes(p.cat)));
  const gOf=p=>(groups.find(g=>g.cats.includes(p.cat))||groups[0]).id;
  let act=groups[0].id,sel=-1;
  tabs.innerHTML=groups.map(g=>`<button type="button" role="tab" class="pk-tab" data-c="${g.id}">${g.label}<em>${PRODUCTS.filter(p=>g.cats.includes(p.cat)).length}</em></button>`).join("");
  const edge=(el,host)=>{const m=el.scrollWidth-el.clientWidth;host.classList.toggle("fl",el.scrollLeft>6);host.classList.toggle("fr",el.scrollLeft<m-6)};
  const edges=()=>{edge(grid,row);edge(tabs,tabs.parentNode)};
  grid.addEventListener("scroll",()=>edge(grid,row),{passive:true});tabs.addEventListener("scroll",()=>edge(tabs,tabs.parentNode),{passive:true});addEventListener("resize",edges);
  const paint=anim=>{
    tabs.querySelectorAll(".pk-tab").forEach(t=>{const on=t.dataset.c===act;t.classList.toggle("on",on);t.setAttribute("aria-selected",on)});
    if(typeof syncCat==="function")syncCat();
    grid.classList.remove("in");const g=groups.find(x=>x.id===act);
    grid.innerHTML=PRODUCTS.map((p,i)=>[p,i]).filter(x=>g.cats.includes(x[0].cat)).map(([p,i])=>`<button type="button" role="tab" class="pkchip${i===sel?" on":""}" data-i="${i}" aria-selected="${i===sel}"><i>${logo(p)}</i><span>${dn(p.name)}</span></button>`).join("");
    grid.scrollLeft=0;if(anim){void grid.offsetWidth;grid.classList.add("in")}
    requestAnimationFrame(edges);
  };
  /* Phones: one "Category" button that opens a bottom sheet, instead of a row of tabs that scrolls sideways. */
  const GI={Streaming:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 20h6M12 17v3"/>',"Music & Audio":'<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',"AI Tools":'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 17v4M17 19h4"/>',Productivity:'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2h9"/>',Learning:'<path d="M3 8l9-4 9 4-9 4z"/><path d="M7 10.5V16c0 1.5 2.2 3 5 3s5-1.5 5-3v-5.5"/>',"Social Media":'<path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/>',VPN:'<path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',More:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>'};
  const gi=id=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GI[id]||'<rect x="4" y="4" width="16" height="16" rx="3"/>'}</svg>`;
  const cnt=g=>PRODUCTS.filter(p=>g.cats.includes(p.cat)).length;
  const trig=document.createElement("button");trig.type="button";trig.className="pk-cat";trig.setAttribute("aria-haspopup","dialog");trig.setAttribute("aria-expanded","false");
  tabs.parentNode.parentNode.insertBefore(trig,tabs.parentNode);
  const sheet=document.createElement("div");sheet.className="pk-sheet";sheet.hidden=true;sheet.setAttribute("role","dialog");sheet.setAttribute("aria-modal","true");sheet.setAttribute("aria-label","Choose a category");
  sheet.innerHTML=`<div class="pk-bd"></div><div class="pk-pn"><i class="pk-hd"></i><p>Category</p><div class="pk-ls">${groups.map(g=>`<button type="button" class="pk-it" data-c="${g.id}"><span class="ic">${gi(g.id)}</span><b>${g.label}</b><em>${cnt(g)}</em><svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></button>`).join("")}</div></div>`;
  document.body.appendChild(sheet);
  const syncCat=()=>{const g=groups.find(x=>x.id===act);trig.innerHTML=`<span class="ic">${gi(g.id)}</span><span class="tx"><small>Category</small><b>${g.label}</b></span><em>${cnt(g)}</em><svg class="cv" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;sheet.querySelectorAll(".pk-it").forEach(b=>b.classList.toggle("on",b.dataset.c===act))};
  let lastF=null;
  const openS=()=>{lastF=document.activeElement;sheet.hidden=false;void sheet.offsetWidth;sheet.classList.add("open");document.documentElement.classList.add("pk-lock");trig.setAttribute("aria-expanded","true");const o=sheet.querySelector(".pk-it.on");o&&o.focus({preventScroll:true})};
  const closeS=()=>{sheet.classList.remove("open");document.documentElement.classList.remove("pk-lock");trig.setAttribute("aria-expanded","false");setTimeout(()=>{if(!sheet.classList.contains("open"))sheet.hidden=true},260);lastF&&lastF.focus&&lastF.focus({preventScroll:true})};
  trig.addEventListener("click",openS);
  sheet.addEventListener("click",e=>{if(e.target.classList.contains("pk-bd")){closeS();return}const b=e.target.closest(".pk-it");if(!b)return;if(b.dataset.c!==act){act=b.dataset.c;paint(true)}closeS()});
  addEventListener("keydown",e=>{
    if(!sheet.classList.contains("open"))return;
    if(e.key==="Escape"){closeS();return}
    if(e.key==="Tab"){const f=[...sheet.querySelectorAll(".pk-it")];if(!f.length)return;const a=document.activeElement,i=f.indexOf(a);e.preventDefault();f[e.shiftKey?(i<=0?f.length-1:i-1):(i<0||i>=f.length-1?0:i+1)].focus()}
  });
  /* leaving phone width with the sheet open (rotate, resize) must not leave the page locked */
  matchMedia("(min-width:701px)").addEventListener("change",m=>{if(m.matches&&sheet.classList.contains("open")){sheet.classList.remove("open");sheet.hidden=true;document.documentElement.classList.remove("pk-lock");trig.setAttribute("aria-expanded","false")}});
  /* iOS ignores overflow:hidden on the page, so stop touch-scroll on the backdrop and on the sheet when its list is not scrollable */
  sheet.addEventListener("touchmove",e=>{const pn=sheet.querySelector(".pk-pn");if(!pn.contains(e.target)||pn.scrollHeight<=pn.clientHeight)e.preventDefault()},{passive:false});
  tabs.addEventListener("click",e=>{const t=e.target.closest(".pk-tab");if(!t||t.dataset.c===act)return;act=t.dataset.c;paint(true);t.scrollIntoView({inline:"center",block:"nearest",behavior:"smooth"})});
  grid.addEventListener("click",e=>{const b=e.target.closest(".pkchip");if(b)showPlans(+b.dataset.i)});
  const by=d=>grid.scrollBy({left:d*Math.max(240,grid.clientWidth*.7),behavior:"smooth"});
  $("#pkL").onclick=()=>by(-1);$("#pkR").onclick=()=>by(1);
  window.markRail=i=>{sel=i;const c=gOf(PRODUCTS[i]),sw=c!==act;act=c;paint(sw);if(!sw){const b=grid.querySelector(".pkchip.on");b&&whenSeen(()=>grid.scrollTo({left:b.offsetLeft-grid.clientWidth/2+b.offsetWidth/2,behavior:"smooth"}))}};
  paint(false);whenSeen(()=>requestAnimationFrame(edges));
})();
let cur={i:0,v:0};
function showPlans(i,scroll,v=0){
  const p=PRODUCTS[i];
  if(p.cat==="18+"&&!ageOK){$("#pickProduct").value=cur.i;askAge(()=>showPlans(i,scroll,v));return}
  const pk=!!p.packs,multi=p.variants.length>1,vr=p.variants[v]||p.variants[0];cur={i,v};typeof warmShareImg==="function"&&warmShareImg(i);$("#pickProduct").value=i;if(window.markRail)markRail(i);
  $("#pLogo").innerHTML=pk?`<span class="stk">${PARTS[p.name].map(s=>tile(s,"")).join("")}</span>`:ptile(p);$("#pName").textContent=dn(p.name);
  $("#pDesc").textContent=pk?"Netflix and Amazon Prime Video. Choose the pack that fits how you watch.":p.desc;{const L=(p.cat!=="18+"||ADULT_PAGES.includes(p.name))?"/services/"+slug(p.name)+"/":"";if(L){const na=document.createElement("a");na.className="pdet";na.href=L;na.textContent=dn(p.name);$("#pName").textContent="";$("#pName").appendChild(na);const lg=$("#pLogo");lg.innerHTML=`<a class="pdet" href="${L}" tabindex="-1" aria-hidden="true">${lg.innerHTML}</a>`}}
  document.querySelector("#pricing .note").textContent=pk?"* Every price is fixed in BDT, per month. Profile type and device access differ by pack.":"* Every price is fixed in BDT. What you see here is exactly what you pay, with no hidden charges.";
  const T=$("#planTable");T.className=pk?"packs":"vlay";
  if(pk){
    T.innerHTML=p.packs.map((k,n)=>`<div class="pcard${k.hot?" best":""}" style="animation-delay:${n*90}ms"><button class="pshare" onclick="sharePlan(${i},0,${n})" aria-label="Share ${dn(p.name)} ${pn(k.n)}" title="Share this plan">${SHARE}</button>${k.tag?`<span class="tag">${k.tag}</span>`:""}
    <span class="dur">${pn(k.n)}</span><small class="sub">${k.sub}</small><div class="amt"><span class="cur">৳</span><b data-to="${k.p}">0</b></div>
    <small class="pm">per month · regular <s>${taka(k.old)}</s></small><span class="save">Save ${taka(k.old-k.p)}</span>
    <ul>${k.f.map(f=>`<li>${f}</li>`).join("")}</ul>
    <div class="actions"><button class="btn ghost" aria-label="Add to cart" onclick="addToCart(${i},0,${n})">${BAG} Add to Cart</button>
    <button type="button" class="btn grad-bg" onclick="buyNow(${i},0,${n})">Buy Now</button></div></div>`).join("");
  }else{
    const base=vr.plans.find(x=>x.m===1),many=vr.plans.length>1,label=dn(p.name)+(multi?" – "+vr.n:"");
    const smmP=p.variants[0]&&p.variants[0].smm,smmCats=smmP?[...new Set(p.variants.map(x=>x.cat))]:[];
    const tabs=smmP?`<div class="vcat"><select aria-label="Category" onchange="showPlans(${i},false,+this.value)">${smmCats.map(c=>`<option value="${p.variants.findIndex(x=>x.cat===c)}"${c===vr.cat?" selected":""}>${c} (${p.variants.filter(x=>x.cat===c).length})</option>`).join("")}</select></div><div class="vtabs" role="tablist">${p.variants.map((x,n)=>[x,n]).filter(a=>a[0].cat===vr.cat).map(a=>`<button class="vtab${a[1]===v?" on":""}" role="tab" aria-selected="${a[1]===v}" onclick="showPlans(${i},false,${a[1]})">${a[0].n}</button>`).join("")}</div>`:multi?`<div class="vtabs" role="tablist">${p.variants.map((x,n)=>`<button class="vtab${n===v?" on":""}" role="tab" aria-selected="${n===v}" onclick="showPlans(${i},false,${n})">${x.n}</button>`).join("")}</div>`:"";
    const info=`<div class="vinfo">${vr.tag?`<span class="vtag">${vr.tag}</span>`:""}<h3>${multi?vr.n:"Plan details"}</h3><p>${vr.line}</p><ul class="vf">${vr.f.map(x=>`<li>${x}</li>`).join("")}</ul>${vr.notes.length?`<ul class="vn">${vr.notes.map(x=>`<li>${x}</li>`).join("")}</ul>`:""}</div>`;
    const cards=vr.plans.map((pl,k)=>{
      const pct=base&&pl.m>1?Math.round((1-pl.p/(base.p*pl.m))*100):0,best=many&&!pl.u&&!pl.pk&&k===vr.plans.length-1;
      return `<div class="pcard${best?" best":""}" style="animation-delay:${k*90}ms"><button class="pshare" onclick="sharePlan(${i},${v},${k})" aria-label="Share ${label} ${pl.v}" title="Share this plan">${SHARE}</button>${best?'<span class="tag">Best value</span>':""}
      <span class="dur">${pl.v}</span>${pl.ask?`<div class="amt ask"><b>Ask for price</b></div>`:`<div class="amt"><span class="cur">৳</span><b data-to="${pl.p}">0</b></div>`}
      <small class="pm">${(pl.ask?"Quoted on WhatsApp":pl.sm?pl.sm:pl.pk?"one-time pack":pl.once?"one-time · lifetime validity":pl.u?"US region · redeem code":pl.m<1?(pl.m===.5?"14 days":"one week"):pl.m>1?taka(Math.round(pl.p/pl.m))+" / month":"per month")+((typeof RENEW!=="undefined"&&RENEW[[p.name,vr.n,pl.v].join("|")]<pl.p)?" · renews at "+taka(RENEW[[p.name,vr.n,pl.v].join("|")]):"")}</small>
      <span class="save${pct>0||pl.u||pl.sv?"":" mute"}">${pl.ask?"We reply within minutes":pl.sv?pl.sv:pl.pk?"Send your link after paying":pl.once?"No 15% VAT":pl.u?`${taka(GIFT.rate(pl.gc))} per $1`:pct>0?`Save ${pct}%`:(pl.m===1?"Monthly plan":"Fixed-term plan")}</span>
      ${pl.ask?`<div class="actions"><a class="btn grad-bg" target="_blank" rel="noopener" href="https://wa.me/${WA_NUMBER}?text=${encodeURIComponent("Hi StreamX! I want a price for Facebook: "+vr.n)}">Get price on WhatsApp</a></div></div>`:`<div class="actions"><button class="btn ghost" onclick="addToCart(${i},${v},${k})">${BAG} Add to Cart</button>
      <button type="button" class="btn grad-bg" onclick="buyNow(${i},${v},${k})">Buy Now</button></div>`}</div>`}).join("");
    const custom=p.gift?`<div class="pcard gcc"><span class="dur">Any amount</span><div class="gc-step"><button type="button" id="gcMinus" aria-label="Decrease by $5">−</button><div class="gc-val"><span>$</span><b id="gcVal">25</b></div><button type="button" id="gcPlus" aria-label="Increase by $5">+</button></div><input id="gcAmt" class="gc-range" type="range" min="${GIFT.min}" max="${GIFT.max}" step="${GIFT.step}" value="25" aria-label="Gift card amount in US dollars"><div class="gc-ends"><span>$${GIFT.min}</span><span>$${GIFT.max}</span></div><div class="amt"><span class="cur">৳</span><b id="gcPrice">0</b></div><small class="pm" id="gcNote"></small><div class="actions"><button class="btn ghost" id="gcAdd" onclick="gcGo(false)">${BAG} Add to Cart</button><button type="button" class="btn grad-bg" id="gcBuy" onclick="gcGo(true)">Buy Now</button></div></div>`:"";
    T.innerHTML=tabs+`<div class="vbody">${info}<div class="vplans">${cards}${custom}</div></div>`;
    if(p.gift)gcInit();
  }
  whenSeen(()=>document.querySelectorAll("#planTable .amt b[data-to]").forEach((b,k)=>setTimeout(()=>tween(b,0,+b.dataset.to,900),k*110)));
  if(scroll)$("#pricing").scrollIntoView();
}
showPlans(0);

// Apple Gift Card: custom amount (price is re-checked on the server)
function gcInit(){
  const inp=$("#gcAmt");if(!inp)return;
  const val=$("#gcVal"),note=$("#gcNote"),price=$("#gcPrice");
  const set=a=>{a=Math.min(GIFT.max,Math.max(GIFT.min,Math.round(a/GIFT.step)*GIFT.step));inp.value=a;val.textContent=a;price.textContent=(a*GIFT.rate(a)).toLocaleString("en-US");note.textContent=`${taka(GIFT.rate(a))} per $1 · US region`;inp.style.setProperty("--f",((a-GIFT.min)/(GIFT.max-GIFT.min)*100)+"%")};
  inp.oninput=()=>set(+inp.value);
  $("#gcMinus").onclick=()=>set(+inp.value-GIFT.step);$("#gcPlus").onclick=()=>set(+inp.value+GIFT.step);
  set(25);
}
function gcGo(now){
  const a=Math.floor(+$("#gcAmt").value);if(!GIFT.ok(a))return;
  const vr=PRODUCTS[cur.i].variants[cur.v];let k=vr.plans.findIndex(x=>x.gc===a),tmp=false;
  if(k<0){vr.plans.push(GC(a));k=vr.plans.length-1;tmp=true}
  now?buyNow(cur.i,cur.v,k):addToCart(cur.i,cur.v,k);
  if(tmp)vr.plans.pop();
}
