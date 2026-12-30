/* Home: the latest announcements (pinned first). The section and its menu link stay hidden until there is something to show.
   (No pop-up in the nav pill any more: announcements live in this section, the profile card and /notices/.) */
(function(){
  const sec=document.getElementById("notices");if(!sec)return;
  const esc=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const KIND={info:"Update",price:"Price change",offer:"Offer",maintenance:"Maintenance",important:"Important"};
  const fmt=d=>new Date(d).toLocaleDateString("en-GB",{timeZone:"Asia/Dhaka",day:"numeric",month:"short",year:"numeric"});
  const run=()=>fetch("/api/catalog?a=notices").then(r=>r.ok?r.json():null).then(d=>{
    const full=((d&&d.list)||[]).sort((a,b)=>(b.pin-a.pin)||(Date.parse(b.at)-Date.parse(a.at))),hero=full.find(n=>n.pin&&n.k==="offer"),all=full.filter(n=>n!==hero),l=full.slice(0,3);
    if(!l.length)return;
    /* A row you scroll sideways: the first few updates appear with a soft stagger, and more load in (with a shimmer placeholder) as you reach the end */
    const row=document.getElementById("ntRow"),STEP=4;let shown=0,busy=false;
    const card=(n,i)=>{const k=KIND[n.k]?n.k:"info";return `<a class="nt-card k-${k} nt-in" style="--i:${i}" href="/notices/#${k}"><span class="nt-kind">${n.pin?"\u{1F4CC} ":""}${KIND[k]}</span><h3>${esc(n.t)}</h3>${n.m?`<p>${esc(n.m)}</p>`:""}<small>${fmt(n.at)}</small></a>`};
    const skel=()=>{const s=document.createElement("div");s.className="nt-card nt-sk";s.setAttribute("aria-hidden","true");s.innerHTML="<i></i><i></i><i></i><i></i>";return s};
    const add=()=>{const part=all.slice(shown,shown+STEP);row.insertAdjacentHTML("beforeend",part.map((n,i)=>card(n,i)).join(""));shown+=part.length};
    const more=()=>{if(busy||shown>=all.length)return;busy=true;const s1=skel(),s2=skel();row.append(s1,s2);
      setTimeout(()=>{s1.remove();s2.remove();add();busy=false;if(row.scrollWidth-row.clientWidth-row.scrollLeft<80)more()},650)};
    row.addEventListener("scroll",()=>{if(row.scrollWidth-row.clientWidth-row.scrollLeft<140)more()},{passive:true});
    /* A pinned offer gets a full-width banner: the coupon code as a copy chip, how long it lasts, and a button. Other notices stay as the scrolling cards below. */
    if(hero){
      const paras=String(hero.m||"").split(/\n\s*\n/),code=((/\b(?:code|coupon)\s+([A-Z][A-Z0-9_-]{3,23})\b/.exec(hero.t+" "+hero.m))||[])[1]||"";
      const end=hero.x?Date.parse(hero.x):0,left=end?Math.ceil((end-Date.now())/864e5):0,endTxt=end?new Date(end).toLocaleDateString("en-GB",{timeZone:"Asia/Dhaka",day:"numeric",month:"short"}):"";
      const u=/^(https?:\/\/|\/)/i.test(hero.l||"")&&!/^\/\//.test(hero.l)?hero.l:"";
      const b=document.createElement("article");b.className="nt-hero nt-in";
      b.innerHTML=`<span class="nt-hi" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 12v8H4v-8"/><path d="M2 7h20v5H2z"/><path d="M12 20V7"/><path d="M12 7H8a2.5 2.5 0 1 1 0-5c3 0 4 5 4 5zm0 0h4a2.5 2.5 0 1 0 0-5c-3 0-4 5-4 5z"/></svg></span><div class="nt-hb"><div class="nt-hk"><span class="nt-kind">\u{1F4CC} Offer</span>${end&&left>0?`<span class="nt-hx">${left<=1?"Last day":left+" days left"} \u00b7 ends ${esc(endTxt)}</span>`:""}</div><h3>${esc(hero.t)}</h3>${paras[0]?`<p>${esc(paras[0])}</p>`:""}<div class="nt-ha">${code?`<button type="button" class="nt-code" data-c="${esc(code)}" aria-label="Copy code ${esc(code)}"><span>Code</span><b>${esc(code)}</b><i>Copy</i></button>`:""}${u?`<a class="nt-go" href="${esc(u)}">${esc(hero.ll||"Learn more")} \u2192</a>`:""}</div>${paras[1]?`<small>${esc(paras.slice(1).join(" "))}</small>`:""}</div>`;
      row.parentNode.insertBefore(b,row);
      /* a slim line under the hero so everyone sees the offer without scrolling to the section; it goes away with the offer */
      const st=document.getElementById("ntStrip");
      if(st&&(!end||left>0)){st.innerHTML=`<span class="nt-sd" aria-hidden="true"></span><span class="nt-st">${esc(hero.t)}</span>${end?`<em>ends ${esc(endTxt)}</em>`:""}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;st.hidden=false}
      b.addEventListener("click",e=>{const c=e.target.closest(".nt-code");if(!c)return;const v=c.dataset.c,done=()=>{const t=c.querySelector("i");t.textContent="Copied";c.classList.add("ok");setTimeout(()=>{t.textContent="Copy";c.classList.remove("ok")},1800)};
        const fb=()=>{const t=document.createElement("textarea");t.value=v;t.style.cssText="position:fixed;opacity:0";document.body.appendChild(t);t.select();try{document.execCommand("copy");done()}catch(x){}t.remove()};
        try{navigator.clipboard.writeText(v).then(done,fb)}catch(x){fb()}});
    }
    row.innerHTML="";add();
    if(!all.length)row.hidden=true;
    if(row.scrollWidth<=row.clientWidth+4&&shown<all.length)more();
    sec.hidden=false;const nl=document.getElementById("ntNav");if(nl)nl.hidden=false;
  }).catch(()=>{});
  setTimeout(run,900);
})();
