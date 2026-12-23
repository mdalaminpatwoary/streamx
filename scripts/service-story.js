/* The scroll story on a service page ("From tap to <service>, step by step"). Pure markup: assets/js/service-story.js drives it, assets/css/service-story.css styles it.
   Used by scripts/build-services.js for the services listed in STORY. */
const fs = require("fs"), path = require("path");
/* Streaming pages keep the profile / PIN / "watch" story; every other category gets neutral wording. */
const kind = p => (p.cat === "Streaming" || p.cat === "Bundle" ? "watch" : "use");
const hasTV = v => /\bTV\b/.test(v.f.join(" ")) && !/no TV/i.test(v.f.join(" "));
const END = { "Music & Audio": ["Start listening", "Listen"], "Learning": ["Start learning", "Learn"], "Gift Cards": ["Redeem your code", "Redeem"], "Virtual Cards": ["Start spending", "Spend"] };
module.exports = function story({ p, qp, esc, taka, logo, ic }) {
  const name = esc(p.name), tile = logo(p), watch = kind(p) === "watch", e6 = END[p.cat] || ["Start using it", "Use"];
  const steps = [
    ["Pick your plan", `Choose the plan type and how long you want ${name}. Every price is fixed in BDT.`],
    ["Pay the way you like", "bKash, Nagad, Rocket, Upay or a card on a secure payment page. Or just order on WhatsApp."],
    ["We confirm it", "Your payment is checked and your order is locked in, usually within moments."],
    watch ? ["Your profile is prepared", "A profile on the plan you picked is set up for you, with a PIN where the plan includes one."] : ["Your order is prepared", "We set up the plan you picked and check it before it reaches you."],
    ["Delivered to you", p.gift ? "Your redeem code reaches you on WhatsApp or email. Many orders are delivered within minutes." : "Your details reach you on WhatsApp or email. Many plans are delivered within minutes."],
    watch ? ["Start watching", "Sign in on your phone, tablet or web. Replacement warranty and live WhatsApp support if anything goes wrong."] : [e6[0], "Replacement warranty and live WhatsApp support are there if anything goes wrong."]
  ];
  const labels = ["Choose", "Pay", "Confirm", "Prepare", "Deliver", watch ? "Watch" : e6[1]];
  const tiles = (qp || []).slice(0, 4);
  const first = tiles[0] || [p.name, 0];
  const price = first[1] > 0 ? taka(first[1]) : "";
  const S = [
    /* 1 choose */
    `<div class="hd"><i>1</i>Choose</div><div class="pl">${tiles.map((t, i) => `<div class="tl${i ? "" : " sel"}"><span>${esc(t[0])}</span><b>${t[1] > 0 ? taka(t[1]) : ""}</b></div>`).join("")}</div>
     <div class="dr"><span class="du on">1 Month</span><span class="du">6 Months</span><span class="du">1 Year</span><b class="pp">${price}</b></div>`,
    /* 2 pay */
    `<div class="hd"><i>2</i>Pay</div><div class="am"><small>Total</small><b>${price}</b></div>
     <div class="mt"><span class="m1"><u></u>bKash</span><span class="m2"><u></u>Nagad</span><span class="m3"><u></u>Rocket</span><span class="m4"><u></u>Upay</span></div>
     <div class="pw"><span class="pay">Pay ${price}</span><span class="dn"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Payment sent</span></div>`,
    /* 3 confirm */
    `<div class="hd"><i>3</i>Confirm</div><div class="cf"><div class="rg"><span>${ic("shield")}</span></div>
     <ul><li style="--k:0"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Payment received</li><li style="--k:1"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Order verified</li><li style="--k:2"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Plan reserved</li></ul></div>`,
    /* 4 prepare */
    !watch ? `<div class="hd"><i>4</i>Prepare</div><ul class="ck"><li style="--k:0"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Plan matched to your order</li><li style="--k:1"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Everything checked</li><li style="--k:2"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Ready to deliver</li></ul>` :
    `<div class="hd"><i>4</i>Prepare</div><div class="pf2"><div class="av2"><i class="al a1"></i><i class="al a2"></i><i class="al a3"></i><i class="al a4"></i><span class="fc"></span><u class="pe"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17z"/></svg></u></div>
     <div class="tx2"><small>Profile name</small><div class="nm"><span class="ty">StreamX</span><i class="cr"></i></div><span class="pl">${esc(first[0])} · ${name}</span></div></div>
     <div class="cl"><small>Avatar</small><i class="c c1"></i><i class="c c2"></i><i class="c c3"></i><i class="c c4"></i></div>
     <div class="pn"><span>PIN</span><i style="--k:0"></i><i style="--k:1"></i><i style="--k:2"></i><i style="--k:3"></i><em>Ready</em></div>`,
    /* 5 deliver */
    `<div class="hd"><i>5</i>Deliver</div><div class="em"><div class="emm"><img src="/assets/img/brand/logo-128.png" alt="" width="64" height="64"><span><b>StreamX</b><small>no-reply@streamx.bd</small></span><time>Just now</time></div>
     <div class="emc"><i class="emg"></i><div class="emi"><span class="eme">Order delivered</span><b class="emh">Your ${name} is ready</b>
      <div class="emr">${p.gift ? `<div><small>Redeem code</small><b>XXXX-XXXX-XXXX</b></div>` : `<div><small>Login email</small><b>name@example.com</b></div><div><small>Password</small><b>••••••••••</b></div>`}<div><small>Plan</small><b>${esc(first[0])}</b></div></div>
      <span class="emb">View my subscriptions</span></div></div></div>`,
    /* 6 watch */
    `<div class="hd"><i>6</i>${esc(labels[5])}</div><div class="tv"><div class="sp1">${tile}</div><div class="ps"><i></i><i></i><i></i><i></i></div></div>
     <div class="bd"><span><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Replacement warranty</span><span><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9"/></svg>Live WhatsApp support</span></div>`
  ];
  return `<section class="nj${watch ? "" : " nj-plain"}" id="journey" aria-labelledby="njT"><div class="nj-pin"><div class="sp-wrap nj-in">
 <div class="nj-hd"><span class="sp-eyebrow">How it works</span><h2 id="njT">From tap to ${name}, step by step</h2></div>
 <div class="nj-grid"><ol class="nj-copy">${steps.map((s, i) => `<li data-i="${i}"><b>${i + 1}</b><div><h3>${s[0]}</h3><p>${s[1]}</p></div></li>`).join("")}</ol>
 <div class="nj-stage" aria-hidden="true"><div class="nj-track">${S.map((h, i) => `<div class="ns s${i + 1}" style="--i:${i}"><div class="sc">${h}</div><i class="nd"></i><span class="lb">${labels[i]}</span></div>`).join("")}</div><i class="nj-orb"></i></div></div>
 </div></div></section>`;
};

module.exports.kind = kind;
/* Hero card tiles: one per plan type (or per amount, pack or duration), each with its starting price. */
const tilesOf = p => {
  if (p.gift) return [5, 10, 25, 50].map(a => ({ n: "$" + a + " card", p: a * 130, f: "per card", tv: 0 }));
  if (p.packs) return p.packs.slice(0, 4).map(k => ({ n: k.n, p: k.p, f: "per month", tv: /\bTV\b/.test([k.sub, k.tag].concat(k.f).join(" ")) && !/no TV/i.test(k.f.join(" ")) ? 1 : 0 }));
  if (p.ask) return [{ n: "Price on request", p: 0, f: "", tv: 0 }];
  const one = p.variants.length === 1 ? p.variants[0].plans.filter(x => !x.u) : [];
  if (one.length > 1) return one.slice(0, 5).map(x => ({ n: x.v, p: x.p, f: "", tv: hasTV(p.variants[0]) ? 1 : 0 }));
  const pv = p.variants.some(v => v.pop) ? p.variants.filter(v => v.pop) : p.variants;
  return pv.slice(0, 5).map(v => { const pl = v.plans.filter(x => x.p > 0).sort((a, b) => a.p - b.p)[0] || v.plans[0] || { p: 0, v: "" }; return { n: v.n, p: pl.p, f: pl.v ? "for " + (/^\d/.test(pl.v) ? pl.v.toLowerCase() : pl.v) : "", tv: hasTV(v) ? 1 : 0 }; });
};
module.exports.card = function card({ p, esc, taka, logo, ic, mark, why }) {
  const w0 = why && why[0], one = x => { const m = String(x || "").match(/^.*?[.!?](\s|$)/); const r = (m ? m[0] : String(x || "")).trim(); return r.length > 96 ? r.slice(0, 93).replace(/\s+\S*$/, "") + "..." : r; };
  const tiles = tilesOf(p), first = tiles[0] || { n: p.name, p: 0, f: "", tv: 0 }, watch = kind(p) === "watch";
  const pr = v => (v > 0 ? taka(v) : p.ask ? "On request" : "Ask");
  return `<aside class="sp-hcard nf-card sp-rv" aria-label="${esc(p.name)} pricing summary">
   <div class="nfc-art nfc-ban" role="group" aria-label="${esc(p.name)} highlights"><div class="nfa-slides">
     <div class="nfa-s on"><small>Payment</small><h3 lang="bn">সহজ পেমেন্ট, সহজেই ${esc(p.name)}</h3><p>Pay with bKash, Nagad, Rocket or Upay.</p></div>
     <div class="nfa-s"><small>Made for Bangladesh</small><h3 lang="bn">${esc(p.name)} এখন হাতের মুঠোয়</h3><p>Local prices and a simple setup, one order away.</p></div>
     <div class="nfa-s"><small>Peace of mind</small><h3 lang="bn">রিপ্লেসমেন্ট ওয়ারেন্টি সহ</h3><p>Replacement warranty and real human support.</p></div>
     ${w0 ? `<div class="nfa-s"><small>What you get</small><h3>${esc(w0[0])}</h3><p>${esc(one(w0[1]))}</p></div>` : ""}
   </div><div class="nfa-art" aria-hidden="true">
     <div class="nfa-a on"><i class="nfa-chip c1"><img src="/assets/img/pay/bkash.png" alt="" height="20"></i><i class="nfa-chip c2"><img src="/assets/img/pay/nagad.png" alt="" height="20"></i><i class="nfa-chip c3"><img src="/assets/img/pay/rocket.png" alt="" height="20"></i></div>
     <div class="nfa-a"><svg viewBox="0 0 260 260"><defs><linearGradient id="nfo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient></defs><g class="nfa-w" fill="none" stroke="url(#nfo)" stroke-width="1.1"><path d="M-10 168C40 118 82 214 132 160S214 104 272 146"/><path d="M-10 190C42 140 84 236 134 182S216 126 272 168"/><path d="M-10 146C38 96 80 192 130 138S212 82 272 124"/><path d="M-10 212C44 162 86 258 136 204S218 148 272 190" stroke-opacity=".55"/><path d="M-10 124C36 74 78 170 128 116S210 60 272 102" stroke-opacity=".55"/></g><g class="nfa-dot"><circle cx="86" cy="150" r="3"/><circle cx="206" cy="112" r="4"/><circle cx="168" cy="196" r="2.5"/></g></svg></div>
     <div class="nfa-a"><svg viewBox="0 0 260 260"><defs><linearGradient id="nfs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity=".03"/></linearGradient></defs><path d="M130 20l84 30v68c0 54-36 94-84 112-48-18-84-58-84-112V50z" fill="rgba(255,255,255,.03)" stroke="url(#nfs)" stroke-width="1.2"/><path d="M130 44l62 22v52c0 40-27 70-62 84-35-14-62-44-62-84V66z" fill="none" stroke="url(#nfs)" stroke-width="1" stroke-dasharray="2 5"/><g class="nfa-dot"><circle cx="44" cy="60" r="3"/><circle cx="226" cy="150" r="4"/><circle cx="196" cy="236" r="2.5"/></g></svg></div>
     ${w0 ? `<div class="nfa-a"><svg viewBox="0 0 260 260"><defs><linearGradient id="nfg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity=".02"/></linearGradient></defs><g class="nfa-sq"><rect x="40" y="52" width="104" height="104" rx="26" transform="rotate(-14 92 104)" fill="url(#nfg)" stroke="rgba(255,255,255,.28)"/><rect x="64" y="100" width="104" height="104" rx="26" transform="rotate(9 116 152)" fill="url(#nfg)" stroke="rgba(255,255,255,.2)"/></g><g class="nfa-sp"><path d="M58 40l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/><path d="M214 188l2.4 7 7 2.4-7 2.4-2.4 7-2.4-7-7-2.4 7-2.4z"/><path d="M206 52l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z"/></g></svg></div>` : ""}
   </div><span class="nfc-logo">${logo(p)}</span><div class="nfa-dots" role="tablist" aria-label="Highlights"><button type="button" class="on" aria-label="Highlight 1"></button><button type="button" aria-label="Highlight 2"></button><button type="button" aria-label="Highlight 3"></button>${w0 ? '<button type="button" aria-label="Highlight 4"></button>' : ""}</div></div>
   <div class="nfc-brand" aria-hidden="true"><i class="nfb-dots"></i><i class="nfb-dots nfb-lit"></i><i class="nfb-glow"></i>${mark || ""}<span class="nfb-beam"></span><small class="nfb-eye">${esc(String(p.cat || "Subscription"))}</small><div class="nfb-name${String(p.name).length > 11 ? " long" : ""}"><span>${esc(p.name)}</span></div><p class="nfb-live"><i></i>Fast activation after payment</p></div>
   <a class="sp-btn nfc-go" href="#plans"><b class="nfc-gt">${p.ask ? "See what we offer" : "See plans &amp; prices"}</b> <span aria-hidden="true">→</span></a></aside>`;
};


/* The pricing section of a story page: one duration switch drives every plan card; each card keeps real buy links. */
/* "All features" opens a popup that service-story.js builds from this template. */
const shareBtn = (esc, label, text, img, hash) => `<button type="button" class="sp-share nfp-sh" aria-label="Share ${esc(label)}" title="Share" data-name="${esc(label)}" data-text="${esc(text)}" data-url="${hash}" data-img="${img}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg></button>`;
const moreBtn = (all, notes, chk, esc) => `<button type="button" class="nfp-all" aria-haspopup="dialog">All features<i aria-hidden="true">+</i></button><template class="nfp-full"><ul class="nfp-ft">${all.map(x => `<li>${chk}${esc(x)}</li>`).join("")}</ul>${notes.length ? `<ul class="nfp-nt">${notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</template>`;
/* device lines are already shown by the Phone / Web / TV strip, so cards skip them (the popup keeps them) */
const notDev = x => !/^(watch on )?mobile, tablet/i.test(x);
const devStrip = tv => `<div class="nfc-dev" data-tv="${tv ? 1 : 0}" aria-label="Where you can watch"><span class="dv"><i><svg viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg></i>Phone</span><span class="dv"><i><svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9h18M6.6 6.8h.01M9.2 6.8h.01"/></svg></i>Web</span><span class="dv dv-tv"><i><svg viewBox="0 0 24 24"><rect x="2.5" y="7.5" width="19" height="12" rx="2.5"/><path d="m8.5 3 3.5 4.5L15.5 3M7.5 19.5v1.5M16.5 19.5v1.5"/></svg></i>TV</span></div>`;
/* Feature check mark and the card for a combo/pack, shared by the pack pages and the combo section. */
const CHK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
const packCard = ({ k, i, p, s, buy, esc, taka, unit, dev }) => {
  const top = (dev ? k.f.filter(notDev) : k.f).slice(0, 4), txt = [k.sub, k.tag].concat(k.f).join(" ");
  return `<article class="nfp-card nfc2-card sp-rv"><header><h3>${esc(k.n)}</h3><span class="nfp-tag">${esc(k.tag)}</span></header>
     <div class="nfp-price nfc2-price"><small class="nfc2-unit">${esc(unit)}</small><div class="nfp-pr nfc2-line" data-k="0"><b>${taka(k.p)}</b>${k.old ? `<s>${taka(k.old)}</s><u>Save ${taka(k.old - k.p)}</u>` : ""}</div></div>
     ${dev ? devStrip(!/no TV/i.test(txt) && /\bTV\b/.test(txt)) : ""}
     <ul class="nfp-ft">${top.map(x => `<li>${CHK}${esc(x)}</li>`).join("")}</ul>
     ${moreBtn(k.f, [], CHK, esc)}
     <div class="nfp-acts"><div class="nfp-act" data-k="0"><a class="sp-row" href="/#plan=${s}&v=0&k=${i}"${buy(p.name, "", k.n, p.variants[0].n, k.p)}><span>Buy now</span><i aria-hidden="true">→</i></a></div></div></article>`;
};
module.exports.plans = function plans({ p, esc, taka, slug, buy, wa }) {
  const s = slug(p.name), watch = kind(p) === "watch", chk = CHK;
  const shell = (sub, dur, grid, n, after) => `<div class="sp-wrap"><div class="nfp-head"><div class="nfp-hl"><span class="sp-eyebrow sp-rv">Pricing</span><h2 class="sp-rv">${esc(p.name)} plans and prices</h2></div><div class="nfp-hr">${sub ? `<p class="sp-sub sp-rv">${sub}</p>` : ""}${dur || ""}</div></div><div class="nfp-grid" data-d="0" data-n="${n}">${grid}</div>${after || ""}</div>`;
  /* gift cards: one card, pick an amount */
  if (p.gift) {
    const ft = ["US region", p.name === "iTunes Gift Card" ? "For iTunes Store, App Store, Apple Music and more" : "For the App Store, iCloud+, Apple Music and more", "Redeem code provided"];
    const rows = [5, 10, 25, 50, 100].map(a => `<div class="nfp-act" data-k="0"><a class="sp-row" href="/#plan=${s}"${buy(p.name, "", "$" + a, p.variants[0].n, a * 130)}><span>$${a}</span><i>${taka(a * 130)}</i></a></div>`).join("");
    return shell("Choose an amount, then pay. Any value from $5 to $500 works, in steps of $5.", "", `<article class="nfp-card nfg-card sp-rv"><header><h3>US ${esc(p.name)}</h3><span class="nfp-tag">$5 to $500</span></header>
     <div class="nfp-price"><div class="nfp-pr"><b>${taka(650)}</b><span>for a $5 card</span></div></div>
     <ul class="nfp-ft">${ft.map(x => `<li>${chk}${esc(x)}</li>`).join("")}</ul>
     <div class="nfp-acts nfg-rows">${rows}</div><p class="nfg-note">Price = dollars × ৳130. Need another amount? Message us on WhatsApp.</p></article>`, "g");
  }
  /* growth services (followers, likes, views...): one card per service, a row per quantity pack, filtered by category */
  if (p.variants.every(v => v.smm)) {
    const key = /^(start|speed|quality|drop|refill|guarantee|warranty|complete|details|spread|delivery)/i;
    const cats = [...new Set(p.variants.map(v => v.cat))], npop = p.variants.filter(v => v.pop).length, nall = p.variants.length;
    const cards = p.variants.map((v, vi) => {
      const hi = v.f.filter(x => key.test(x)), top = (hi.length >= 2 ? hi : v.f.filter(x => !/^(no password|after you pay)/i.test(x))).slice(0, 4);
      const rows = v.plans.map((pl, k) => `<div class="nfp-act" data-k="0"><a class="sp-row" href="/#plan=${s}&v=${vi}&k=${k}"${buy(p.name, v.n, pl.v, v.n, pl.p)}><span>${esc(pl.v)}</span><i>${taka(pl.p)}</i></a></div>`).join("");
      return `<article class="nfp-card nfs-card sp-rv" data-c="${cats.indexOf(v.cat)}" data-pop="${v.pop ? 1 : 0}" data-q="${esc((v.n + " " + v.cat).toLowerCase())}"><header><h3>${esc(v.n)}</h3>${v.tag ? `<span class="nfp-tag">${esc(v.tag)}</span>` : ""}</header><p class="nfs-line">${esc(v.line)}</p>
       <div class="nfp-price"><div class="nfp-pr"><b>${taka(v.plans[0].p)}</b><span>for ${esc(v.plans[0].v)}</span></div></div>
       <ul class="nfp-ft">${top.map(x => `<li>${chk}${esc(x)}</li>`).join("")}</ul>${moreBtn(v.f, v.notes, chk, esc)}
       <div class="nfp-acts nfs-rows">${rows}</div></article>`;
    }).join("");
    const first = npop ? "pop" : nall <= 24 ? "all" : "0";
    const opt = (val, label, n) => `<option value="${val}"${val === first ? " selected" : ""}>${esc(label)} (${n})</option>`;
    const filter = nall > 6 ? `<div class="nfs-filter"><label class="sr" for="nfsCat">Category</label><select id="nfsCat">${npop ? opt("pop", "Popular picks", npop) : ""}${opt("all", "All services", nall)}${cats.map((c, i) => opt(String(i), c, p.variants.filter(v => v.cat === c).length)).join("")}</select><input id="nfsQ" type="search" placeholder="Search services" aria-label="Search services" autocomplete="off"><span class="nfs-n" id="nfsN" aria-live="polite"></span></div>` : "";
    const js = filter ? `<script>(function(){var g=document.querySelector('.nfp-grid[data-n="s"]'),s=document.getElementById("nfsCat"),q=document.getElementById("nfsQ"),n=document.getElementById("nfsN");if(!g||!s)return;var cs=[].slice.call(g.children);function f(){var v=s.value,t=q.value.trim().toLowerCase(),k=0;cs.forEach(function(e){var ok=t?e.getAttribute("data-q").indexOf(t)>-1:v==="all"||(v==="pop"?e.getAttribute("data-pop")==="1":e.getAttribute("data-c")===v);e.hidden=!ok;if(ok)k++});n.textContent=k+(k===1?" service":" services")}s.addEventListener("change",f);q.addEventListener("input",f);f()})()</script>` : "";
    return shell("Pick a service and a pack, then pay. After payment, send your link on WhatsApp and we start. Every price is fixed in BDT.", filter, cards, "s", js);
  }
  /* bundles: one card per pack */
  if (p.packs) return shell("Each pack is one monthly price. Cheaper than buying the services separately.", "", p.packs.map((k, i) => packCard({ k, i, p, s, buy, esc, taka, unit: "Per month", dev: true })).join(""), p.packs.length);
  const vs = p.variants;
  /* durations: the longest list of plans is the switch; a plan that exists only for another period stays visible in every state */
  const lab = v => v.plans.map(x => x.v);
  const main = vs.reduce((a, v) => (v.plans.length > a.length ? lab(v) : a), lab(vs[0]));
  const multi = main.length > 1;
  const planAt = (v, k) => v.plans.find(x => x.v === main[k]) || (v.plans.length === 1 ? v.plans[0] : null);
  const save = k => Math.max(0, ...vs.map(v => { const a = planAt(v, 0), b = planAt(v, k); return a && b && a.p > 0 && b.m > 1 && v.plans.length > 1 ? Math.round((1 - b.p / (a.p * b.m)) * 100) : 0; }));
  const dur = multi ? `<div class="nfp-dur" data-n="${main.length}" role="group" aria-label="Choose duration">${main.map((m, k) => `<button type="button" class="${k ? "" : "on"}" data-k="${k}" aria-pressed="${k ? "false" : "true"}">${esc(m)}${save(k) ? `<em title="Save up to ${save(k)}%">Save ${save(k)}%</em>` : ""}</button>`).join("")}</div>` : "";
  const per = pl => pl.ask ? "Price on WhatsApp" : pl.m > 1 ? `${taka(Math.round(pl.p / pl.m))} / month` : pl.once ? "one-time" : /^\d/.test(pl.v) ? "for " + pl.v.toLowerCase() : esc(pl.v);
  const card = (v, vi) => {
    const top = (p.name === "Netflix" ? v.f.filter(notDev) : v.f).slice(0, 4), ks = main.map((_, k) => k).filter(k => planAt(v, k));
    return `<article class="nfp-card sp-rv" id="plan-${vi}"><header><h3>${esc(v.n)}</h3>${v.tag ? `<span class="nfp-tag">${esc(v.tag)}</span>` : ""}</header>
     <div class="nfp-price">${ks.map(k => { const pl = planAt(v, k); return `<div class="nfp-pr${pl.ask ? " nfp-ask" : ""}" data-k="${k}"><b>${pl.ask ? "On request" : taka(pl.p)}</b><span>${per(pl)}</span></div>`; }).join("")}</div>
     ${p.name === "Netflix" ? devStrip(hasTV(v)) : ""}
     <ul class="nfp-ft">${top.map(x => `<li>${chk}${esc(x)}</li>`).join("")}</ul>
     ${moreBtn(v.f, v.notes, chk, esc)}
     <div class="nfp-acts">${ks.map(k => { const pl = planAt(v, k); return pl.ask
       ? `<div class="nfp-act" data-k="${k}"><a class="sp-row" target="_blank" rel="noopener" href="${wa("Hi StreamX! I want a price for " + p.name + ": " + v.n)}"><span>Ask on WhatsApp</span><i aria-hidden="true">→</i></a></div>`
       : `<div class="nfp-act" data-k="${k}"><a class="sp-row" href="/#plan=${s}&v=${vi}&k=${v.plans.indexOf(pl)}"${buy(p.name, vs.length > 1 ? v.n : "", pl.v, v.n, pl.p)}><span>Buy now</span><i aria-hidden="true">→</i></a></div>`; }).join("")}</div></article>`;
  };
  /* Side-by-side comparison for streaming plans, derived from each plan's own feature list */
  let cmp = "";
  if (watch && vs.length > 1) {
    const feat = v => v.f.concat(v.notes || []).join(" | ");
    const yes = '<svg class="y" viewBox="0 0 24 24" aria-label="Included"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>', no = '<span class="n" aria-label="Not included">\u2013</span>';
    const rows = [
      ["Phone, tablet and web", v => /mobile/i.test(feat(v))],
      ["TV", v => /\bTV\b/.test(feat(v)) && !/no TV/i.test(feat(v))],
      ["PIN-protected profile", v => /PIN protected/i.test(feat(v))],
      ["Customizable profile", v => /customizable/i.test(feat(v)) && !/no customization/i.test(feat(v))],
      ["Multi-device access", v => /multi-device/i.test(feat(v))],
      ["4K Ultra HD streaming", v => /4K/i.test(feat(v))],
      ["Instant delivery", v => /instant delivery/i.test(feat(v)), v => /when a slot is in stock/i.test(feat(v)) ? "Instant if in stock" : null],
      ["Priority service", v => /priority/i.test(feat(v))],
      ["Renewable", v => /\brenewable\b/i.test(feat(v)) && !/non-renewable/i.test(feat(v))],
      ["No monthly invite to accept", v => /no need to accept/i.test(feat(v))]
    ].filter(r => vs.some(r[1]));
    if (rows.length) cmp = `<details class="nfp-cmp sp-rv"><summary><h3>Compare plans</h3><span class="nfp-cmpx" aria-hidden="true"></span></summary><div class="nfp-cmpw"><table><thead><tr><th scope="col"><span class="sr">Feature</span></th>${vs.map(v => `<th scope="col">${esc(v.n)}<small>from ${taka(v.plans[0].p)}</small></th>`).join("")}</tr></thead><tbody>${rows.map(r => `<tr><th scope="row">${esc(r[0])}</th>${vs.map(v => { const t = r[2] && r[2](v); return `<td>${t ? `<span class="t">${esc(t)}</span>` : r[1](v) ? yes : no}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div></details>`;
  }
  const sub = p.ask ? "Tell us what you need and we reply on WhatsApp with a price." : multi ? "Pick a duration, then add to cart or pay. Longer plans cost less." : "Add to cart or pay. Every price is fixed in BDT.";
  return shell(sub, dur, vs.map(card).join(""), vs.length, cmp);
};


/* The combo packs section of a story page, in the same glass-card style as the plans. */
module.exports.combo = function combo({ p, combo, others, cs, esc, taka, buy, slug }) {
  const names = [p.name].concat(others);
  const lg = n => { const f = slug(n), svg = path.join(__dirname, "..", "assets/img/logos", f + ".svg"); return "/assets/img/logos/" + f + (fs.existsSync(svg) ? ".svg" : ".png"); };
  const logos = `<span class="nfc2-logos" aria-hidden="true">${names.map(n => `<img src="${lg(n)}" alt="" width="40" height="40" loading="lazy">`).join("")}</span>`;
  const unit = names.length > 2 ? "Per month · all apps" : "Per month · both apps";
  return `<section class="sp-sec nfp nfc2" id="combo"><div class="sp-wrap"><div class="nfc2-head"><div class="nfc2-hl">${logos}<span class="sp-eyebrow sp-rv">Save more, together</span><h2 class="sp-rv">${esc(names.join(" + "))} combo packs</h2></div><div class="nfc2-hr"><p class="sp-sub sp-rv">${esc(names.join(" and "))} in one monthly price. Cheaper than buying them separately.</p></div></div>
   <div class="nfp-grid nfc2-grid">${combo.packs.map((k, i) => packCard({ k, i, p: combo, s: cs, buy, esc, taka, unit, dev: p.name === "Netflix" })).join("")}</div><p class="nfc2-more sp-rv"><a href="/services/${cs}/">About the combo <span aria-hidden="true">→</span></a></p></div></section>`;
};

/* "Why buy from StreamX": four glass cards, each with a small picture of what it promises. */
module.exports.why = function why({ p, esc, ic, taka }) {
  const prices = Array.from(new Set(p.variants.map(v => v.plans[0] && v.plans[0].p).filter(Boolean))).sort((a, b) => a - b);
  const i = k => `<i class="nfw-i">${ic(k)}</i>`;
  return `<div class="sp-wrap"><span class="sp-eyebrow sp-rv">Why StreamX</span><h2 class="sp-rv">Why buy ${esc(p.name)} from StreamX</h2>
  <div class="nfw-grid">
   <article class="nfw-c nfw-a sp-rv">${i("card")}<h3>Fixed prices in BDT</h3><p>The price you see is the price you pay, with no hidden charges and no foreign card needed.</p>
    <div class="nfw-chips" aria-hidden="true">${(prices.length > 5 ? [0, 1, 2, 3, 4].map(k => prices[Math.round(k * (prices.length - 1) / 4)]) : prices).map(x => `<span>${taka(x)}</span>`).join("")}${prices.length > 5 ? `<span>+${prices.length - 5} more</span>` : ""}<em>No hidden charges</em></div></article>
   <article class="nfw-c nfw-b sp-rv">${i("bolt")}<h3>Fast delivery</h3><p>Many plans are delivered within minutes after payment is confirmed.</p>
    <ol class="nfw-flow" aria-hidden="true"><li>Pay</li><li>Confirmed</li><li class="on">Delivered</li></ol></article>
   <article class="nfw-c nfw-c3 sp-rv">${i("shield")}<h3>Replacement warranty</h3><p>If an eligible subscription has a problem during its stated period, we sort it out.</p>
    <div class="nfw-seal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.1 7.5 9.5 4.4-1.4 7.5-4.9 7.5-9.5V6L12 3Z"/><path d="m8.8 12.2 2.4 2.4 4.2-4.6"/></svg><span>Covered for the stated period</span></div></article>
   <article class="nfw-c nfw-d sp-rv">${i("chat")}<h3>Real people on WhatsApp</h3><p>Questions about a plan, payment or delivery? A real person replies live, in real time.</p>
    <div class="nfw-chat" aria-hidden="true"><span class="me">Hi StreamX! I have a question about ${esc(p.name)}.</span><span class="them">Hi! Happy to help \u{1F44B}</span></div></article>
  </div></div>`;
};

/* "You may also like": glass cards with a brand-coloured glow. */
module.exports.related = function related({ related, esc, taka, lo, logo, slug, GLOW }) {
  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  return `<div class="sp-wrap"><span class="sp-eyebrow sp-rv">Keep exploring</span><h2 class="sp-rv">You may also like</h2>
  <div class="nfr-grid">${related.map(x => `<a class="nfr-c sp-rv" href="/services/${slug(x.name)}/" style="--c:${GLOW[x.name] || x.color}"><span class="nfr-top">${logo(x)}<i class="nfr-go">${arrow}</i></span><b>${esc(x.name)}</b><small>${esc(x.cat || "")}</small><span class="nfr-pr">${lo(x) > 0 ? `From <em>${taka(lo(x))}</em>` : "<em>On request</em>"}</span></a>`).join("")}</div></div>`;
};

/* The closing call to action. Keeps the sp-end class: the sticky buy bar hides when it is on screen. */
module.exports.end = function end({ p, esc, taka, from, plan, chat }) {
  return `<div class="sp-end nfe sp-rv"><div class="nfe-t"><span class="sp-eyebrow">Ready when you are</span><h2>Ready to get ${esc(p.name)}?</h2><p>Pick your plan, pay online in seconds or order on WhatsApp.</p>
   <div class="nfe-cta"><a class="nfe-go" href="${plan}"><span>Choose your plan</span><i aria-hidden="true">\u2192</i></a><a class="nfe-wa" href="${chat}" rel="noopener">Chat on WhatsApp</a></div></div>
   <div class="nfe-v" aria-hidden="true"><span class="nfe-from">${from > 0 ? "Plans from" : "Price"}</span><b>${from > 0 ? taka(from) : "On request"}</b><ul><li>Fixed prices in BDT</li><li>Fast delivery</li><li>Replacement warranty</li></ul></div></div>`;
};


/* Slim payment-and-trust strip under the hero */
module.exports.pay = function pay() {
  const lg = (f, n, w) => `<span class="nfy-c"><img src="/assets/img/pay/${f}" alt="${n}" width="${w}" height="26" loading="lazy" decoding="async"></span>`;
  return `<div class="nfy"><div class="sp-wrap nfy-in"><span class="nfy-l">Pay the way you like</span><div class="nfy-logos">${lg("bkash.png", "bKash", 57)}${lg("nagad.png", "Nagad", 60)}${lg("rocket.png", "Rocket", 41)}${lg("upay.png", "Upay", 19)}${lg("visa.svg", "Visa", 71)}${lg("mastercard.svg", "Mastercard", 42)}</div><span class="nfy-w"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 2.9 8.2 7 10 4.1-1.8 7-5.6 7-10V6z"/><path d="m9 12 2.2 2.2L15.5 10"/></svg>Replacement warranty</span></div></div>`;
};
