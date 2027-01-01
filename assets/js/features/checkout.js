/* Online checkout: collects name, phone and email, then sends the cart to /api/checkout.
   The server prices the cart from the catalog and returns the EPS payment page link.
   No keys or secrets exist in this file. */
(function () {
  const m = $("#paymodal"), f = $("#payForm"), err = $("#payErr"), go = $("#payGo");
  const DIAL = [["BD","Bangladesh","880"],["CA","Canada","1"],["CN","China","86"],["CY","Cyprus","357"],["DK","Denmark","45"],["FI","Finland","358"],["FR","France","33"],["DE","Germany","49"],["HU","Hungary","36"],["IN","India","91"],["IT","Italy","39"],["KW","Kuwait","965"],["MY","Malaysia","60"],["MV","Maldives","960"],["NP","Nepal","977"],["OM","Oman","968"],["PK","Pakistan","92"],["QA","Qatar","974"],["SA","Saudi Arabia","966"],["SG","Singapore","65"],["KR","South Korea","82"],["ES","Spain","34"],["SE","Sweden","46"],["CH","Switzerland","41"],["TH","Thailand","66"],["AE","United Arab Emirates","971"],["GB","United Kingdom","44"],["US","United States","1"]];
  const ccSel = $("#payCc");
  ccSel.innerHTML = DIAL.map((d) => `<option value="${d[0]}">${d[1]} (+${d[2]})</option>`).join("");
  const dialOf = (c) => (DIAL.find((d) => d[0] === c) || DIAL[0])[2];
  const setCc = (c) => { ccSel.value = c; $("#payCcF").src = "https://flagcdn.com/w40/" + c.toLowerCase() + ".png"; $("#payCcT").textContent = "+" + dialOf(c); $("#payPhone").placeholder = c === "BD" ? "01XXXXXXXXX" : "Phone number"; };
  ccSel.addEventListener("change", () => setCc(ccSel.value));
  // Full number the server expects: Bangladesh as 01XXXXXXXXX, others as +<code><digits>.
  const fullPhone = () => {
    const raw = $("#payPhone").value.trim(), d = raw.replace(/\D/g, ""), c = ccSel.value;
    if (raw.startsWith("+")) { return "+" + d; }
    if (c === "BD") { const n = d.replace(/^880/, "").replace(/^0+/, ""); return n ? "0" + n : ""; }
    const n = d.replace(/^0+/, ""); return n ? "+" + dialOf(c) + n : "";
  };
  const splitPhone = (v) => {
    v = String(v || "");
    if (v.startsWith("+")) { const d = v.slice(1); const m = DIAL.filter((x) => d.startsWith(x[2])).sort((a, b) => b[2].length - a[2].length)[0]; if (m) { setCc(m[0]); return d.slice(m[2].length); } setCc("BD"); return v; }
    setCc("BD"); return v;
  };
  const LOCK = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const lab = (t) => { go.innerHTML = LOCK + "<span>" + t + "</span>"; };
  const cpToggle = (on) => { $("#payCpBox").hidden = !on; $("#payCpT").hidden = on; $("#payCpT").setAttribute("aria-expanded", on ? "true" : "false"); };
  $("#payCpT").onclick = () => { cpToggle(true); setTimeout(() => $("#payCp").focus(), 50); };
  const KEY = "sx_buyer";
  const PHONE = /^(?:(?:\+?88)?01[3-9]\d{8}|\+[1-9]\d{7,14})$/, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  try { const q = new URLSearchParams(location.search).get("coupon"); if (q) sessionStorage.setItem("sx_cp", q.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24)); } catch (e) {}
  let cp = null; // applied coupon {code, discount, label}; the server re-checks it when you pay
  const total = () => Math.max(1, cart.reduce((s, c) => s + c.q * c.p, 0) - (cp ? cp.discount : 0)) + tip;
  const itemsOf = () => cart.map((c) => ({ name: c.name, vr: c.vr, v: c.v, q: c.q }));
  const hdrs = (se) => se ? { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("sx_session") } : { "Content-Type": "application/json" };
  /* Signed in and we already know their name (saved from My account): no name box */
  const knownName = () => { try { const n = sessEmail() ? (localStorage.getItem("sx_nm") || "").trim() : ""; return n.length >= 2 ? n : ""; } catch (e) { return ""; } };
  const nameBox = () => { const kn = knownName(), el = $("#payName"); if (kn) el.value = kn; el.closest("label").style.display = kn ? "none" : ""; };
  /* Private profile plans: the customer chooses the profile name and a 4-digit PIN here (features/profile-req.js, loaded only when needed) */
  let PQ = null;
  const maybeProf = () => cart.some((c) => /private|signature|crunchyroll|sonyliv|prime video|chorki|entertainment combo/i.test(c.name + " " + (c.vr || "")));
  const ensureProf = (cb) => { if (window.ProfReq) return cb(); let s = document.querySelector('script[src*="profile-req.js"]'); if (!s) { s = document.createElement("script"); s.src = "/assets/js/features/profile-req.js?v=20261217d"; document.head.appendChild(s); } s.addEventListener("load", cb); };
  const paintProf = () => { if (!maybeProf()) { if (PQ) PQ.show([]); return; } ensureProf(() => { if (!PQ) PQ = ProfReq.mount($("#payProf")); PQ.show(cart); }); };
  const profErr = () => (!maybeProf() ? null : !PQ ? "One moment, the form is still loading. Please try again." : PQ.check());
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function sessEmail(){try{var t=localStorage.getItem("sx_session");if(!t)return "";var o=JSON.parse(atob(t.split(".")[0].replace(/-/g,"+").replace(/_/g,"/")));return o&&o.t==="sess"&&o.exp>Date.now()&&o.e?String(o.e):""}catch(e){return ""}}
  /* Signed in: the account email is fixed for the order (the server enforces it too). */
  function lockEmail() {
    const el = $("#payEmail"), se = sessEmail(); let h = $("#payLock");
    if (se) { el.value = se; el.readOnly = true; el.classList.add("is-lock"); if (!h) { h = document.createElement("small"); h.id = "payLock"; h.className = "pay-lock"; el.parentNode.appendChild(h); } h.textContent = "You are signed in, so your order uses your account email."; }
    else { el.readOnly = false; el.classList.remove("is-lock"); if (h) h.remove(); }
    return se;
  }
  function paintSum() {
    $("#paySum").innerHTML = cart.map((c) => `<div><span>${dn(c.name)}${c.vr ? " · " + c.vr : ""} · ${pn(c.v)} <em>×${c.q}</em></span><b>${taka(c.p * c.q)}</b></div>`).join("") + (()=>{ const B = window.__BOGO; if (!B || Date.now() > B.end) return ""; const n = cart.reduce((t, c) => t + (c.name === B.service && /1 Year/i.test(String(c.v)) && c.p > 0 ? c.q : 0), 0); return n ? `<div class="pay-disc"><span>🎁 New Year offer: ${n} free gift${n > 1 ? "s" : ""} <em>sent to you as a share link</em></span><b>Free</b></div>` : ""; })() + (cp ? `<div class="pay-disc"><span>Coupon ${esc(cp.code)} <em>${esc(cp.label)}</em></span><b>${cp.cashback ? "+" + taka(cp.cashback) + " back" : "−" + taka(cp.discount)}</b></div>` : "") + (tip ? `<div><span>Tip</span><b>${taka(tip)}</b></div>` : "") + `<div class="pay-tot"><span>Total</span><b>${taka(total())}</b></div>`;
    lab("Pay " + taka(total()) + " securely");
    if (typeof PM !== "undefined" && PM) PM.refresh();
    const g = $("#payCp"), b = $("#payCpGo"); g.readOnly = !!cp; b.textContent = cp ? "Remove" : "Apply"; b.classList.toggle("on", !!cp);
  }
  async function applyCp() {
    const msg = $("#payCpM"), g = $("#payCp"), b = $("#payCpGo");
    if (cp) { cp = null; g.value = ""; msg.textContent = ""; msg.className = "pay-cpm"; paintSum(); return; }
    const code = g.value.trim();
    if (!code) { msg.className = "pay-cpm bad"; msg.textContent = "Enter a coupon code."; return; }
    b.disabled = true; msg.className = "pay-cpm"; msg.textContent = "Checking…";
    try {
      const se = sessEmail(), em = se || $("#payEmail").value.trim();
      const r = await fetch("/api/checkout", { method: "POST", headers: hdrs(se), body: JSON.stringify({ check: true, coupon: code, email: EMAIL.test(em) ? em : "", deal: (function () { try { return sessionStorage.getItem("sx_deal") || undefined; } catch (e) { return undefined; } })(), items: itemsOf() }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !(j.discount || j.cashback)) throw new Error(j.error || "Couldn't check the coupon. Please try again.");
      cp = { code: j.coupon, discount: j.discount || 0, label: j.label, cashback: j.cashback || 0 }; g.value = j.coupon; msg.className = "pay-cpm ok"; msg.textContent = j.cashback ? "Coupon applied. You get " + taka(j.cashback) + " cashback on your StreamX balance after payment." : "Coupon applied. You save " + taka(j.discount) + "."; paintSum();
    } catch (x) { msg.className = "pay-cpm bad"; msg.textContent = x.message; }
    b.disabled = false;
  }
  $("#payCpGo").onclick = applyCp;
  $("#payCp").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); applyCp(); } });
  function open() {
    if (!cart.length) return;
    try { const b = JSON.parse(localStorage.getItem(KEY) || "{}"); $("#payName").value = b.n || ""; $("#payPhone").value = splitPhone(b.p); $("#payEmail").value = b.e || ""; } catch (e) {}
    lockEmail(); nameBox();
    cp = null; paintSum(); paintProf();
    
    $("#payCpM").textContent = ""; $("#payCpM").className = "pay-cpm"; $("#payCp").value = (function () { try { return (new URLSearchParams(location.search).get("coupon") || sessionStorage.getItem("sx_cp") || "").toUpperCase().slice(0, 24); } catch (e) { return ""; } })();
    cpToggle(!!$("#payCp").value);
    err.textContent = ""; go.disabled = false;
    m.classList.add("show"); openCart(false); setTimeout(() => { if (!knownName()) $("#payName").focus(); }, 300);
  }
  const close = () => m.classList.remove("show");

  m.addEventListener("click", (e) => { if (e.target === m || e.target.closest(".mdlx")) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const note = "", name = $("#payName").value.trim(), phone = fullPhone(), se = sessEmail(), email = se || $("#payEmail").value.trim();
    if (name.length < 2) return (err.textContent = "Please enter your name.");
    if (!PHONE.test(phone)) return (err.textContent = "Enter a valid mobile number for the selected country.");
    if (!EMAIL.test(email)) return (err.textContent = "Enter a valid email address.");
    const pe = profErr(); if (pe) return (err.textContent = pe);
    err.textContent = ""; go.disabled = true; go.classList.add("busy"); lab("Opening secure payment…");
    try { localStorage.setItem(KEY, JSON.stringify({ n: name, p: phone, e: se ? "" : email })); } catch (x) {}
    try {
      const r = await fetch("/api/checkout", {
        method: "POST", headers: se ? { "Content-Type": "application/json", Authorization: "Bearer " + localStorage.getItem("sx_session") } : { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, tip, coupon: cp ? cp.code : "", comment: note.slice(0, 300), deal: (function () { try { return sessionStorage.getItem("sx_deal") || undefined; } catch (e) { return undefined; } })(), items: itemsOf(), profile: PQ ? PQ.read() : undefined }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.redirectUrl) throw new Error(j.error || "Online payment is unavailable right now. Please order on WhatsApp.");
      location.href = j.redirectUrl;
    } catch (x) {
      err.textContent = x.message || "Online payment is unavailable right now. Please order on WhatsApp.";
      if (/coupon/i.test(x.message || "")) { cp = null; paintSum(); }
      go.disabled = false; go.classList.remove("busy"); lab("Pay " + taka(total()) + " securely");
    }
  });

  /* Pay online / Pay manually (manual opens /pay with the total) */
  let PM=null;
  const ensurePM=function(cb) {
  if (window.PayMethods) return cb();
  if (!document.querySelector('link[href*="pay-methods.css"]')) { var l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/css/components/pay-methods.css?v=15"; document.head.appendChild(l); }
  var s = document.querySelector('script[src*="pay-methods.js"]'); if (!s) { s = document.createElement("script"); s.src = "/assets/js/features/pay-methods.js?v=20261230t"; document.head.appendChild(s); }
  s.addEventListener("load", cb);
  };
  const mountPM=()=>ensurePM(()=>{
    if(!PM){PM=PayMethods.mount($("#payPmm"),{
      getTotal:()=>total(),
      getLines:()=>cart.map((c,i)=>(i+1)+". "+dn(c.name)+(c.vr?" · "+c.vr:"")+" · "+pn(c.v)+" ×"+c.q+" = "+taka(c.p*c.q)).concat(cp?["Coupon: "+cp.code+(cp.cashback?" (cashback "+taka(cp.cashback)+")":" (−"+taka(cp.discount)+")")]:[]).concat(PQ?PQ.lines():[]),
      validate:()=>{const nm=$("#payName").value.trim(),ph=fullPhone(),em=sessEmail()||$("#payEmail").value.trim();if(nm.length<2)return "Fill in your name at the top first.";if(!PHONE.test(ph))return "Enter a valid mobile number at the top first.";if(!EMAIL.test(em))return "Enter a valid email address at the top first.";return profErr()},
      submit:async(m)=>{
        const name=$("#payName").value.trim(),phone=fullPhone(),se=sessEmail(),email=se||$("#payEmail").value.trim();
        try{localStorage.setItem(KEY,JSON.stringify({n:name,p:phone,e:se?"":email}))}catch(x){}
        const r=await fetch("/api/checkout",{method:"POST",headers:se?{"Content-Type":"application/json",Authorization:"Bearer "+localStorage.getItem("sx_session")}:{"Content-Type":"application/json"},
          body:JSON.stringify({name,phone,email,tip,coupon:cp?cp.code:"",items:itemsOf(),profile:PQ?PQ.read():undefined,manual:{method:m.method,tx:m.tx,amt:m.amt,name:m.name}})});
        const j=await r.json().catch(()=>({}));
        if(!r.ok||!j.manual)throw new Error(j.error||"Could not submit. Please use WhatsApp instead.");
        return j;
      },
      onDone:()=>{try{localStorage.removeItem("sx_cart");window.dispatchEvent(new StorageEvent("storage",{key:"sx_cart",newValue:"[]"}))}catch(x){}},
      knownName,
      onName:n=>{try{const b=JSON.parse(localStorage.getItem(KEY)||"{}");b.n=n;localStorage.setItem(KEY,JSON.stringify(b))}catch(x){}}
    });try{PM.setName($("#payName").value||JSON.parse(localStorage.getItem(KEY)||"{}").n)}catch(e){}}
    PM.refresh();
  });
  const pmSet=(mode)=>{f.dataset.pm=mode;if(mode==="manual")mountPM();$("#payT").textContent=mode==="manual"?"Pay manually":"Pay online";const sw=$("#payPm");sw.dataset.m=mode;sw.querySelectorAll("button").forEach(b=>b.setAttribute("aria-selected",b.dataset.m===mode))};
  const pmSaved=()=>{try{return localStorage.getItem("sx_pm")==="manual"?"manual":"online"}catch(e){return "online"}};
  $("#payPm").addEventListener("click",e=>{const b=e.target.closest("button[data-m]");if(!b)return;pmSet(b.dataset.m);try{localStorage.setItem("sx_pm",b.dataset.m)}catch(x){}});
  $("#payBtn").onclick=()=>{open();pmSet(pmSaved())};
})();
