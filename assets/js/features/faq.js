/* FAQ accordion. */
// ===== FAQ (animated accordion) =====
$("#faqList").innerHTML=FAQS.map((f,k)=>`<div class="fq${k===0?" on":""}" style="--k:${k}"><button class="fqb" aria-expanded="${k===0}"><span class="fn">${String(k+1).padStart(2,"0")}</span><span class="fqq"${/[\u0980-\u09FF]/.test(f[0])?' lang="bn"':""}>${f[0]}</span><span class="fpl">+</span></button><div class="fqa"><div><p${/[\u0980-\u09FF]/.test(f[1])?' lang="bn"':""}>${f[1]}</p></div></div></div>`).join("");
$("#faqList").onclick=e=>{
  const b=e.target.closest(".fqb");if(!b)return;const r=b.parentNode,open=r.classList.contains("on");
  document.querySelectorAll(".fq").forEach(x=>{x.classList.remove("on");x.firstChild.setAttribute("aria-expanded","false")});
  if(!open){r.classList.add("on");b.setAttribute("aria-expanded","true")}
};

// Show the first 6 questions; "See all questions" opens the full FAQ page (/faq/).
(function(){
  const L=$("#faqList"),rows=[...L.children],N=6,EN=rows.filter(r=>!/[\u0980-\u09FF]/.test(r.textContent.slice(0,60))).length;if(rows.length<=N+1)return;
  rows.slice(N).forEach(r=>r.hidden=true);
  const b=document.createElement("a");b.href="/faq/";b.className="fq-more";b.textContent="See all "+EN+" questions";
  L.append(b);
})();
