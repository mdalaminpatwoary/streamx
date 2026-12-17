/* Floating support avatar: faces swap every few seconds and each one pops up a short, helpful message. */
// ===== Chat avatar =====
(function(){
  const root=$("#cw");if(!root)return;
  const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;

  // One real person: the founder. Each popup asks a different question.
  const NAME="Muhammad Al-Amin";
  const QUESTIONS=[
    "Which subscription are you looking for today?",
    "Want Netflix + Prime together and save more?",
    "Watching on TV, phone or both? I'll pick the right plan.",
    "Tell me your budget and I'll suggest the best plan.",
    "Prefer bKash, Nagad or card? I'll guide you.",
    "First time buying here? Ask me anything.",
    "Looking for Spotify, ChatGPT or Canva?",
    "Need a longer plan? It costs less per month.",
    "Want YouTube Premium without ads? Ask me about plans.",
    "Looking for ChatGPT, Claude or Gemini?",
    "Need an App Store or iTunes gift card?",
    "Not sure which plan fits? Tell me what you watch.",
    "Want Disney+, Hoichoi or Chorki? I have them.",
    "Need a VPN like NordVPN or Surfshark?",
    "Learning something? Ask me about Udemy and Skillshare.",
    "Want to renew your subscription? I'll help.",
    "Payment question? bKash, Nagad, Rocket and Upay all work.",
    "Prefer Messenger? You can message me there too.",
    "Sign in to My account anytime to see your login details.",
    "Renew in one tap from My account, or ask me to help.",
    "Need a login code for an OTP-based service? Ask me here.",
    "If your login details change, you get a notice in My account.",
    "See how many days are left on every subscription in My account.",
    "Tip: a 6 month or 1 year plan costs less per month than renewing monthly.",
    "Tip: never share your account password or PIN with anyone outside your household.",
    "Tip: keep your profile name and PIN private so nobody else uses your profile.",
    "Tip: renew a few days early so your service never pauses.",
    "Tip: if a service asks for a VPN, connect to the country shown in My account first.",
    "Tip: pay with bKash or Nagad and keep the Transaction ID handy for faster help.",
    "Tip: for a login code, tell us the service name and your account email.",
    "Tip: on a shared profile, avoid changing the name, PIN or email so it keeps working.",
    "Tip: check your order status any time in My account.",
    "Tip: buying a few services? Ask about bundles, they cost less together.",
    "Advice: use the same email you ordered with so My account finds your plans.",
    "Advice: tell me which device you watch on, and I will suggest the right plan.",
    "Advice: if something stops working, send a screenshot with your message to get faster help.",
    "Advice: gift cards are valid for 6 months, so redeem yours early.",
    "New: you can place an order right here in the chat. Tap me and ask for any service.",
    "New: ask me 'Netflix vs Prime' and I'll compare them side by side.",
    "New: type 'help me choose' and I'll suggest a service for your budget.",
    "New: pay online straight from the chat. Pick a plan, tap Pay online, done.",
    "Tip: tell me your budget, like 'under 300', and I'll list what fits.",
    "Tip: ask me for the price of any service, I answer instantly.",
    "Update: Announcements in My account now show our offers and updates.",
    "Update: My account now lists the devices signed in to your streaming plans.",
    "Tip: stuck? Type your problem in the Need help box in My account and send it on WhatsApp.",
    "Trick: tap a service name in my answers to open its plans straight away."
  ];
  // Start at a random question, then go through the rest without repeating.
  const order=QUESTIONS.map((q,i)=>i).sort(()=>Math.random()-.5);

  const av=$("#cwAv"),bubble=$("#cwBubble"),nameEl=$("#cwName"),msgEl=$("#cwMsg");
  av.innerHTML=`<img src="/assets/img/brand/al-amin.webp" alt="${NAME}" width="160" height="160" decoding="async">`;
  // The small logo on the photo rotates WhatsApp, Messenger and Instagram; tapping the photo opens the one shown.
  const PL=[["wa","WhatsApp",()=>wa("Hi StreamX!")],["ms","Messenger",()=>"https://m.me/streamx.com.bd"],["ig","Instagram",()=>"https://instagram.com/streamx.com.bd"]];
  const badge=$("#cwBadge"),btn=$("#cwBtn");let pi=0;
  function plat(i){pi=i;const p=PL[i];badge.dataset.p=p[0];btn.href=p[2]();btn.setAttribute("aria-label",`Chat with ${NAME} on ${p[1]}`)}
  plat(0);if(!calm)setInterval(()=>{if(!document.hidden)plat((pi+1)%PL.length)},3200);
  // Tapping the photo opens the assistant (the platform links live inside it).
  btn.addEventListener("click",e=>{if(window.sxBot){e.preventDefault();window.sxBot.toggle()}});
  let mi=0,paused=false,closed=false;
  try{closed=sessionStorage.getItem("sx_cw_x")==="1"}catch(e){}

  // setTimeout that waits while the visitor is hovering the widget
  const later=(fn,ms)=>setTimeout(function w(){paused?setTimeout(w,700):fn()},ms);
  function say(){
    nameEl.textContent=NAME;msgEl.classList.remove("cw-in");
    bubble.classList.add("cw-typing","show");
    later(()=>{msgEl.textContent=QUESTIONS[order[mi%order.length]];void msgEl.offsetWidth;msgEl.classList.add("cw-in");bubble.classList.remove("cw-typing")},calm?0:1100);
  }
  // After a handful of messages the avatar stays quiet, so the bubble does not keep covering the page.
  const MAX_POPUPS=5;
  function run(first){
    if(mi>=MAX_POPUPS)return;
    if(closed){later(()=>run(false),9000);return}
    const t0=first?3500:1200;
    later(say,t0);
    later(()=>bubble.classList.remove("show"),t0+1100+6500);
    later(()=>{mi++;run(false)},t0+1100+6500+3500);
  }
  run(true);
  addEventListener("pointerover",e=>{if(e.target.closest&&e.target.closest("#cw"))paused=true});
  addEventListener("pointerout",e=>{if(e.target.closest&&e.target.closest("#cw"))paused=false});
  bubble.addEventListener("click",e=>{if(e.target.closest("#cwX"))return;if(window.sxBot)window.sxBot.open()});
  $("#cwX").onclick=e=>{e.preventDefault();bubble.classList.remove("show");closed=true;try{sessionStorage.setItem("sx_cw_x","1")}catch(x){}};
})();
