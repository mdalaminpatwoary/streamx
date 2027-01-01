/* Small shared helpers: WhatsApp link, selectors, price format, count tween, slug. */
const wa = t => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(t)}`;
const $ = s => document.querySelector(s);
const taka = n => "৳" + n.toLocaleString("en-US");
function tween(el,from,to,ms=700,pre=""){const t0=performance.now();(function f(t){const k=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-k,3);el.textContent=pre+Math.round(from+(to-from)*e).toLocaleString("en-US");if(k<1)requestAnimationFrame(f)})(t0)}
const dn=n=>n==="Gemini Plus"?"Gemini":n==="Entertainment Combo"?"Entertainment Combo Student Pack":n;   // display name only; the product keys stay "Gemini Plus" and "Entertainment Combo"
const pn=s=>String(s==null?"":s).replace(/(Student )?\bPack ([1-4])\b/g,(m,a,n)=>a?m:"Student Pack "+n);   // display only; the plan keys stay "Pack 1".."Pack 4"
const slug=n=>n.toLowerCase().replace(/\+/g,"plus").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").replace(/^gemini-plus$/,"gemini");
