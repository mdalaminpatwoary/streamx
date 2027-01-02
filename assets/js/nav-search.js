/* Navbar search: icon opens a box that jumps straight to a service page. Works on home + service pages. */
(function(){
  if(window.__sxSearch)return;window.__sxSearch=1;
  var home=document.querySelector(".nr"),svc=document.querySelector(".sp-nr");
  var host=home||svc;if(!host)return;
  var before=home?document.getElementById("cartBtn"):document.getElementById("spCart");
  var SVG='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
  var b=document.createElement("button");b.type="button";b.id="sxSrchBtn";b.setAttribute("aria-label","Search services");b.title="Search";
  b.className=home?"cartbtn sx-sb":"sp-acct sx-sb";b.innerHTML=SVG;
  host.insertBefore(b,before||host.firstChild);
  var st=document.createElement("style");st.textContent=
   ".sx-sb{cursor:pointer;display:grid;place-items:center;padding:0}"+
   "@media(max-width:640px){.sx-sb{display:none!important}}"+   /* phones use the bottom bar's Search tab; hidden from the first paint so the top pill never flashes wide */
   ".sxs-ov{position:fixed;inset:0;z-index:2147483000;display:none;align-items:flex-start;justify-content:center;padding:max(72px,env(safe-area-inset-top,0px)) 14px 14px;background:rgba(5,7,16,.45);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px)}"+
   ".sxs-ov.on{display:flex}"+
   ".sxs{width:min(560px,100%);max-height:min(560px,calc(100dvh - 100px));display:flex;flex-direction:column;position:relative;isolation:isolate;border-radius:22px;background:rgba(10,13,28,.6);-webkit-backdrop-filter:blur(26px) saturate(1.5);backdrop-filter:blur(26px) saturate(1.5);border:1px solid rgba(255,255,255,.1);box-shadow:0 30px 80px rgba(0,0,0,.5);overflow:hidden;animation:sxsIn .28s cubic-bezier(.2,.9,.3,1.1)}"+
   ".sxs::before{content:\"\";position:absolute;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(420px circle at 100% 0%,rgba(79,107,255,.28),transparent 60%),radial-gradient(380px circle at 0% 100%,rgba(237,49,36,.2),transparent 60%)}"+
   "@keyframes sxsIn{from{opacity:0;transform:translateY(-10px) scale(.98)}to{opacity:1;transform:none}}"+
   ".sxs-h{display:flex;align-items:center;gap:10px;margin:14px 14px 6px;padding:12px 14px;border:1px solid rgba(255,255,255,.1);border-radius:18px;background:rgba(255,255,255,.05);color:#aab4da}"+
   ".sxs-h input{flex:1;min-width:0;background:none;border:0;outline:0;color:#fff;font-weight:600;font-size:16px;line-height:1.2;font-family:inherit}"+
   ".sxs-h input::placeholder{color:#7f89ab}.sxs-h input::-webkit-search-cancel-button{-webkit-appearance:none;display:none}"+
   ".sxs-x{flex:none;border:0;background:rgba(255,255,255,.07);color:#cfd6ee;border-radius:99px;padding:6px 11px;font-weight:600;font-size:12px;font-family:inherit;cursor:pointer}"+
   ".sxs-l{overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:2px}"+
   ".sxs-i{display:flex;align-items:center;gap:12px;padding:9px 10px;border-radius:14px;color:#e4e8f7;text-decoration:none}"+
   ".sxs-i.on,.sxs-i:hover{background:linear-gradient(90deg,rgba(79,107,255,.24),rgba(237,49,36,.18));box-shadow:inset 0 0 0 1px rgba(237,49,36,.3)}"+
   ".sxs-t{flex:none;position:relative;width:38px;height:38px;border-radius:11px;display:grid;place-items:center;color:#fff;font-weight:800;overflow:hidden}"+
   ".sxs-t img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:inherit}"+
   ".sxs-n{font-weight:700;font-size:15px;line-height:1.2}.sxs-c{font-size:12px;color:#8f99bb;margin-top:2px}"+
   ".sxs-e{padding:26px 16px;text-align:center;color:#8f99bb;font-size:14px;line-height:1.7}"+
   ".sxs-ask{display:inline-block;margin-top:6px;color:#fff;font-weight:700;text-decoration:none;padding:8px 16px;border-radius:99px;background:rgba(37,211,102,.16);border:1px solid rgba(37,211,102,.45)}"+
   ".sxs-m{flex:1;min-width:0}.sxs-p{flex:none;margin-left:auto;font-weight:800;font-size:14px;color:#fff;text-align:right;white-space:nowrap}.sxs-p small{display:block;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8f99bb;margin-bottom:1px}"+
   ".sxs-n mark{background:none;color:#ff8a7c}"+
   ".sxs-s{padding:10px 10px 4px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#7f89ab}"+
   ".sxs-ch{display:flex;flex-wrap:wrap;gap:8px;padding:4px 10px 6px}.sxs-cb{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#dfe5fb;border-radius:99px;padding:7px 13px;font:700 13px inherit;font-family:inherit;cursor:pointer;transition:background .2s,border-color .2s}.sxs-cb:hover{background:rgba(237,49,36,.18);border-color:rgba(237,49,36,.5)}"+
   ".sxs-k{display:none;padding:9px 16px 12px;border-top:1px solid rgba(255,255,255,.07);color:#7f89ab;font-size:12px}@media(hover:hover) and (min-width:700px){.sxs-k{display:block}}.sxs-k kbd{font:700 11px inherit;font-family:inherit;padding:2px 6px;border-radius:6px;background:rgba(255,255,255,.09);color:#cfd6ee}";
  document.head.appendChild(st);
  var ov=document.createElement("div");ov.className="sxs-ov";ov.setAttribute("role","dialog");ov.setAttribute("aria-label","Search services");
  ov.innerHTML='<div class="sxs"><div class="sxs-h">'+SVG+'<input type="search" id="sxsQ" placeholder="Search Netflix, Spotify, ChatGPT…" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><button type="button" class="sxs-x">Close</button></div><div class="sxs-l" id="sxsL"></div><div class="sxs-k"><kbd>↑</kbd> <kbd>↓</kbd> to move &nbsp; <kbd>Enter</kbd> to open &nbsp; <kbd>Esc</kbd> to close</div></div>';
  document.body.appendChild(ov);
  var q=ov.querySelector("#sxsQ"),L=ov.querySelector("#sxsL"),cur=0,rows=[];
  var sl=function(n){return typeof slug==="function"?slug(n):n.toLowerCase().replace(/\+/g,"plus").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")};
  var norm=function(s){return String(s).toLowerCase().replace(/[^a-z0-9]+/g," ").trim()};
  var esc=function(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
  function list(){return(typeof PRODUCTS!=="undefined"?PRODUCTS:[]).filter(function(p){return p.cat!=="18+"})}
  /* Words people type that are not in a service's name. Matching is on whole words, so "ai" does not hit "mail". */
  var ALIAS={movie:"streaming",movies:"streaming",film:"streaming",films:"streaming",series:"streaming",tv:"streaming",watch:"streaming",anime:"streaming",cricket:"streaming",sports:"streaming",song:"music",songs:"music",audio:"music",podcast:"music",audiobook:"audiobooks",ai:"ai tools",chatbot:"ai tools",gpt:"chatgpt",openai:"chatgpt",gemini:"ai tools",design:"productivity",edit:"productivity",editing:"productivity",video:"productivity",meeting:"productivity",course:"learning",courses:"learning",study:"learning",class:"learning",classes:"learning",card:"cards",visa:"virtual cards",crypto:"virtual cards",gift:"gift cards",vpn:"vpn",privacy:"vpn",proxy:"vpn",insta:"social media",instagram:"social media",tiktok:"social media",facebook:"facebook",likes:"social media",followers:"social media"};
  function lev(a,b){if(a===b)return 0;if(Math.abs(a.length-b.length)>2)return 9;var m=[],i,j;for(i=0;i<=a.length;i++)m[i]=[i];for(j=0;j<=b.length;j++)m[0][j]=j;for(i=1;i<=a.length;i++)for(j=1;j<=b.length;j++)m[i][j]=Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return m[a.length][b.length]}
  function fromPrice(p){var m=0;(p.variants||[]).forEach(function(v){(v.plans||[]).forEach(function(x){if(x.p>0&&(!m||x.p<m))m=x.p})});return m}
  /* Lower score = better. -1 = no match. */
  function score(p,t,words){
    var n=norm(p.name),c=norm(p.cat||""),d=norm(p.desc||""),nw=n.split(" "),best=-1,set=function(v){if(best<0||v<best)best=v};
    if(n===t)return 0;
    if(n.indexOf(t)===0)set(1);else if(n.indexOf(" "+t)>-1)set(2);else if(n.indexOf(t)>-1)set(3);
    var al=words.map(function(w){return ALIAS[w]||""}).join(" ").trim();
    if(al&&(c.indexOf(al)>-1||n.indexOf(al)>-1))set(4);
    if(c.indexOf(t)>-1)set(5);
    var all=words.every(function(w){return n.indexOf(w)>-1||c.indexOf(w)>-1||(w.length>2&&(" "+d+" ").indexOf(" "+w)>-1)});
    if(words.length>1&&all)set(6);
    if(t.length>=4&&d.indexOf(t)>-1)set(7);
    if(t.length>=3&&best<0){for(var i=0;i<nw.length;i++){var w=nw[i];if(w.length>=4&&(lev(t.slice(0,w.length+1),w)<=(t.length>5?2:1)||lev(t,w)<=(t.length>5?2:1))){set(8);break}}}
    return best;
  }
  function hl(txt,t){var x=String(txt),i=x.toLowerCase().indexOf(t);if(!t||i<0)return esc(x);return esc(x.slice(0,i))+"<mark>"+esc(x.slice(i,i+t.length))+"</mark>"+esc(x.slice(i+t.length))}
  function chips(){var C=["Streaming","Music & Audio","AI Tools","VPN","Learning","Productivity"];return'<div class="sxs-ch">'+C.map(function(c){return'<button type="button" class="sxs-cb" data-q="'+esc(c)+'">'+esc(c)+'</button>'}).join("")+'</div>'}
  function row(p,i,t){
    var s=sl(p.name),g=typeof LOGOS!=="undefined"&&typeof LOGO_OF!=="undefined"?LOGOS[LOGO_OF[p.name]]:null,fp=fromPrice(p),pr=fp?'<span class="sxs-p"><small>from</small>৳'+fp.toLocaleString("en-US")+'</span>':"",
      tile=g&&g.p?'<span class="sxs-t" style="background:'+esc(g.bg||p.color||"#333")+';color:'+esc(g.fg||"#fff")+'"><svg viewBox="'+esc(g.vb)+'" style="width:62%;height:62%" aria-hidden="true"><path fill="currentColor" d="'+g.p+'"/></svg></span>'
      :'<span class="sxs-t" style="background:'+esc(p.color||"#333")+'">'+esc(p.icon||p.name[0])+'<img src="/assets/img/logos/'+s+(s==='entertainment-combo'?'.png':'.svg')+'" alt="" loading="lazy" onerror="if(!this.dataset.t){this.dataset.t=1;this.src=this.src.replace(/\\.svg$/,\'.png\')}else this.remove()"></span>';
    return'<a class="sxs-i'+(i?'':' on')+'" href="/services/'+s+'/">'+tile+'<span class="sxs-m"><div class="sxs-n">'+hl(p.name==="Gemini Plus"?"Gemini":p.name==="Entertainment Combo"?"Entertainment Combo Student Pack":p.name,t)+'</div><div class="sxs-c">'+esc(p.cat||"")+'</div></span>'+pr+'</a>';
  }
  function render(){
    var raw=q.value,t=norm(raw),words=t?t.split(" "):[],all=list(),out,head="";
    if(!t){out=all.slice(0,8);head='<div class="sxs-s">Popular</div>'}
    else out=all.map(function(p){return{p:p,s:score(p,t,words)}}).filter(function(x){return x.s>=0}).sort(function(a,b){return a.s-b.s}).map(function(x){return x.p}).slice(0,10);
    rows=out;cur=0;
    L.innerHTML=head+(out.length?out.map(function(p,i){return row(p,i,t)}).join("")
      :'<div class="sxs-e">No service found for “'+esc(raw)+'”<br><a class="sxs-ask" href="https://wa.me/'+(typeof WA_NUMBER!=="undefined"?String(WA_NUMBER).replace(/\D/g,""):"")+'?text='+encodeURIComponent("Hi StreamX! Do you have "+raw+"?")+'" target="_blank" rel="noopener">Ask us on WhatsApp if we can add it ↗</a></div>');
  }
  function mark(){var a=L.querySelectorAll(".sxs-i");a.forEach(function(e,i){e.classList.toggle("on",i===cur)});if(a[cur])a[cur].scrollIntoView({block:"nearest"})}
  function open(){ov.classList.add("on");q.value="";render();if(typeof LOGOS==="undefined"&&!window.__sxl){window.__sxl=1;var sc=document.createElement("script");sc.src="/assets/js/data/logos.js?v=20270102b1";sc.onload=function(){if(ov.classList.contains("on"))render()};document.head.appendChild(sc)}if(window.spData&&typeof PRODUCTS==="undefined")window.spData().then(function(){if(ov.classList.contains("on"))render()});setTimeout(function(){q.focus()},30)}
  function close(){ov.classList.remove("on");q.blur()}
  b.addEventListener("click",open);
  var hf=document.getElementById("hxFind");if(hf)hf.addEventListener("click",open);   /* home hero search field */
  ov.addEventListener("click",function(e){if(e.target===ov||e.target.closest(".sxs-x"))close()});
  q.addEventListener("input",render);
  L.addEventListener("click",function(e){var c=e.target.closest(".sxs-cb");if(c){q.value=c.dataset.q;render();q.focus()}});
  q.addEventListener("keydown",function(e){
    if(e.key==="ArrowDown"){e.preventDefault();cur=Math.min(cur+1,rows.length-1);mark()}
    else if(e.key==="ArrowUp"){e.preventDefault();cur=Math.max(cur-1,0);mark()}
    else if(e.key==="Enter"&&rows[cur]){e.preventDefault();location.href="/services/"+sl(rows[cur].name)+"/"}
  });
  document.addEventListener("keydown",function(e){
    if(e.key==="Escape"&&ov.classList.contains("on"))close();
    else if(e.key==="/"&&!ov.classList.contains("on")&&!/input|textarea|select/i.test((document.activeElement||{}).tagName||"")){e.preventDefault();open()}
  });
})();
