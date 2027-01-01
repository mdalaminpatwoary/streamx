/* Builds the SEO landing pages from the catalog.
   Run:  node scripts/build-services.js      (then: node scripts/build-og.js for the share images)
   Output: services/index.html, services/<slug>/index.html, sitemap.xml
   Edit prices/plans in assets/js/data/catalog.js and copy in scripts/service-content.js, then run this again. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.join(__dirname, "..");
const SITE = "https://streamx.bd";
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const ctx = vm.createContext({});
["assets/js/data/config.js", "assets/js/utils/helpers.js", "assets/js/data/catalog.js", "assets/js/data/logos.js", "assets/js/data/reviews.js"]
  .forEach(f => vm.runInContext(read(f).replace(/^const /gm, "var "), ctx));
const run = s => vm.runInContext(s, ctx);
const PRODUCTS = run("PRODUCTS"), LOGOS = run("LOGOS"), LOGO_OF = run("LOGO_OF"), WA = run("WA_NUMBER"), slug = run("slug"), PARTS = run("PARTS"), FLASH = run("typeof FLASH===\"undefined\"?[]:FLASH"), RENEW = run("typeof RENEW===\"undefined\"?{}:RENEW");
const CONTENT = require("./service-content.js");
const story = require("./service-story.js"); story.RENEW = RENEW;

const STORY = new Set(PRODUCTS.filter(p => p.cat !== "18+").map(p => p.name));   // every public service page uses the story layout
const REVIEWS = run("REVIEWS");
const TREND = { "Netflix": ["netflix"], "Amazon Prime Video": ["prime"], "Disney+": ["disney"], "HBO Max": ["hbomax"], "Hulu": ["hulu"], "Paramount+": ["paramount"], "Crunchyroll": ["crunchyroll"], "JioHotstar": ["hotstar"], "ZEE5": ["zee5"], "Entertainment Combo": ["netflix", "prime"] };
const TNAME = { netflix: "Netflix", prime: "Amazon Prime Video", disney: "Disney+", hbomax: "HBO Max", hulu: "Hulu", paramount: "Paramount+", crunchyroll: "Crunchyroll", hotstar: "JioHotstar", zee5: "ZEE5" };
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const taka = n => "৳" + n.toLocaleString("en-US");
const wa = t => `https://wa.me/${WA}?text=${encodeURIComponent(t)}`;
const ADULT = run("ADULT_PAGES");
const isAdult = p => p.cat === "18+";
const OG_V = { chorki: 2, "entertainment-combo": 2 }; // bump when a share image is redrawn so WhatsApp refetches it
const pages = PRODUCTS.filter(p => p.cat !== "18+");   // 18+ services are not part of /services/: see scripts/build-adults.js
const open18 = pages.filter(p => !isAdult(p));   // pages shown in the hub, sitemap, share images and "related" lists
const allPrices = p => { const a = p.variants.flatMap(v => v.plans.map(x => x.p)), b = a.filter(x => x > 0); return b.length ? b : [0]; };
const lo = p => Math.min(...allPrices(p)), hi = p => Math.max(...allPrices(p));
const logo = p => {
  if (typeof PARTS !== "undefined" && PARTS[p.name] && fs.existsSync(path.join(ROOT, "assets/img/logos", slug(p.name) + ".png"))) return `<span class="sp-logo img" style="background:#14172b"><img src="/assets/img/logos/${slug(p.name)}.png?v=3" alt="" width="104" height="104"></span>`;   // bundle: its parts' logos together
  if (fs.existsSync(path.join(ROOT, "assets/img/logos", slug(p.name) + ".png"))) return `<span class="sp-logo img" style="background:${p.color}"><img src="/assets/img/logos/${slug(p.name)}.png?v=2" alt="" width="104" height="104"></span>`;
  const L = LOGOS[LOGO_OF[p.name]];
  if (!L) return `<span class="sp-logo" style="background:${p.color}"><b>${esc(p.name[0])}</b></span>`;
  return `<span class="sp-logo${L.a > 2.4 ? " wide" : ""}${L.r ? " round" : ""}" style="background:${L.bg}"><svg viewBox="${L.vb}" fill="${L.fg}" aria-hidden="true"><path d="${L.p}"/></svg></span>`;
};
// Transparent brand mark (assets/img/logos/mark/<slug>.png) for the highlights banner, so image-logo services float like the SVG ones instead of showing a square tile.
const wmOf = p => fs.existsSync(path.join(ROOT, "assets/img/logos/mark", slug(p.name) + ".png")) ? `<span class="sp-logo mk" style="--mk:url(/assets/img/logos/mark/${slug(p.name)}.png?v=1)"></span>` : "";
const markOf = p => { if (fs.existsSync(path.join(ROOT, "assets/img/logos", slug(p.name) + ".png"))) return ""; const L = LOGOS[LOGO_OF[p.name]]; return L ? `<svg class="nfb-mark" viewBox="${L.vb}" aria-hidden="true"><path d="${L.p}"/></svg>` : ""; };
const catLabel = { "Facebook": "Facebook services", "Streaming": "streaming", "Music & Audio": "music and audio", "AI Tools": "AI tools", "Productivity": "productivity tools", "Learning": "learning", "Gift Cards": "gift cards", "Virtual Cards": "virtual cards", "VPN": "VPN", "Dating": "dating", "Bundle": "bundles" };
const ICON = {
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>', star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', check: '<path d="m5 12 4 4 10-10"/>', card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',
  shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/>', chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>'
};
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

const buy = (n, vr, v, vn, pr) => ` data-buy="${esc(JSON.stringify({ n, vr: vr || "", v, i: [n, vn, v].join("|"), p: pr }))}"`;
function plansHtml(p) {
  const s = slug(p.name);
  if (p.gift) return `<div class="sp-vcard"><div class="sp-vh"><h3>US ${esc(p.name)}</h3><span class="sp-tag">$5 to $500</span></div><p>Choose any amount from $5 to $500 in steps of $5. Price = dollars × ৳150.</p><ul class="sp-ft"><li>US region</li><li>${p.name === "iTunes Gift Card" ? "For iTunes Store, App Store, Apple Music and more" : "For the App Store, iCloud+, Apple Music and more"}</li></ul><div class="sp-rows">${[5, 10, 25, 50, 100].map(a => `<a class="sp-row" href="/#plan=${s}"${buy(p.name, "", "$" + a, p.variants[0].n, a * 130)}><span>$${a}</span><b>${taka(a * 130)}</b><i>Buy</i></a>`).join("")}</div></div>`;
  if (p.packs) return p.packs.map((k, i) => `<div class="sp-vcard"><div class="sp-vh"><h3>${esc(k.n)}</h3><span class="sp-tag">${esc(k.tag)}</span></div><p>${esc(k.sub)}</p><ul class="sp-ft">${k.f.map(x => `<li>${esc(x)}</li>`).join("")}</ul><div class="sp-rows"><a class="sp-row" href="/#plan=${s}&v=0&k=${i}"${buy(p.name, "", k.n, p.variants[0].n, k.p)}><span>Per month</span><b>${taka(k.p)}</b><i>Buy</i></a></div></div>`).join("");
  return p.variants.map((v, vi) => `<div class="sp-vcard"><div class="sp-vh"><h3>${esc(v.n)}</h3>${v.tag ? `<span class="sp-tag">${esc(v.tag)}</span>` : ""}</div><p>${esc(v.line)}</p><ul class="sp-ft">${v.f.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${v.notes.length ? `<ul class="sp-nt">${v.notes.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<div class="sp-rows">${v.plans.map((pl, k) => pl.ask ? `<a class="sp-row" target="_blank" rel="noopener" href="${wa("Hi StreamX! I want a price for Facebook: " + v.n)}"><span>Price on request</span><b>Ask</b><i>WhatsApp</i></a>` : `<a class="sp-row" href="/#plan=${s}&v=${vi}&k=${k}"${buy(p.name, p.variants.length > 1 ? v.n : "", pl.v, v.n, pl.p)}><span>${esc(pl.v)}${pl.m > 1 ? `<small>${taka(Math.round(pl.p / pl.m))} / month</small>` : ""}${RENEW[[p.name, v.n, pl.v].join("|")] < pl.p ? `<small>Renews at ${taka(RENEW[[p.name, v.n, pl.v].join("|")])}</small>` : ""}</span><b>${taka(pl.p)}</b><i>Buy</i></a>`).join("")}</div></div>`).join("");
}


/* Netflix story pages: the ten stylesheets are merged and minified into one long-cached file (assets/dist/story.<hash>.css) */
const STORY_CSS = (() => {
  const cp = require("child_process"), crypto = require("crypto");
  const list = ["base/glass.css", "service-page.css", "service-page-v2.css", "service-nav.css", "service-fx.css", "services-hero.css", "title-modal.css", "components/chat-widget.css", "service-story.css", "service-reviews.css"];
  let css = list.map(f => fs.readFileSync(path.join(__dirname, "..", "assets/css", f), "utf8")).join("\n");
  try { css = cp.execFileSync("npx", ["--yes", "esbuild", "--minify", "--loader=css"], { input: css, maxBuffer: 1 << 26 }).toString(); } catch (e) { console.warn("esbuild unavailable, bundle not minified"); }
  const h = crypto.createHash("md5").update(css).digest("hex").slice(0, 10), dir = path.join(__dirname, "..", "assets/dist");
  fs.mkdirSync(dir, { recursive: true });
  fs.readdirSync(dir).filter(n => /^story\..*\.css$/.test(n)).forEach(n => fs.unlinkSync(path.join(dir, n)));
  fs.writeFileSync(path.join(dir, "story." + h + ".css"), css);
  return "/assets/dist/story." + h + ".css";
})();
const head = ({ title, desc, url, img, extra = "", noindex = false, bundle = "" }) => `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${noindex ? "noindex,nofollow" : "index,follow,max-image-preview:large,max-snippet:-1"}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${url}"><link rel="alternate" hreflang="x-default" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="StreamX"><meta property="og:locale" content="en_BD">
<meta property="og:url" content="${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(title)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${img}">
<meta name="theme-color" content="#0a0d1a">
<script>(function(){var n=navigator;if(/iP(hone|ad|od)/.test(n.userAgent)||(n.platform==="MacIntel"&&n.maxTouchPoints>1))document.documentElement.classList.add("ios");if(matchMedia("(max-width:640px)").matches){document.documentElement.classList.add("sx-ph");var s=document.createElement("style");s.textContent="#cwBtn,#cwBubble{display:none!important}";document.head.appendChild(s)};try{localStorage.removeItem("sx-lite")}catch(e){}})()</script><style>html.sx-ph .sp-nr .sp-acct[href="/account/"]{display:none}html.sx-ph .sp-nav nav{display:none}</style>
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="apple-touch-icon" href="/assets/img/favicon/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/manrope-latin.woff2" crossorigin><style>@font-face{font-family:Manrope;font-style:normal;font-weight:200 800;font-display:swap;src:url(/assets/fonts/manrope-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}</style>
${bundle ? `<link rel="stylesheet" href="${bundle}">` : `<link rel="stylesheet" href="/assets/css/base/glass.css?v=20261228l1"><link rel="stylesheet" href="/assets/css/service-page.css?v=20261224m"><link rel="stylesheet" href="/assets/css/service-page-v2.css?v=20261223c"><link rel="stylesheet" href="/assets/css/service-nav.css?v=20261221zt"><link rel="stylesheet" href="/assets/css/service-fx.css?v=2"><link rel="stylesheet" href="/assets/css/services-hero.css?v=20261222h"><link rel="stylesheet" href="/assets/css/title-modal.css?v=20261124g"><link rel="stylesheet" href="/assets/css/components/chat-widget.css?v=20261121c">`}${extra}
</head>`;

/* glow colour that matches the logo, where the brand colour in the catalog is a different hue */
const GLOW = { ChatGPT: "#5f3fd0", "Gemini Plus": "#8e75b2", Chorki: "#f0463a", Ullu: "#f2b01a", ALTT: "#f0307a", "Gamma AI": "#2f5fd0", CamScanner: "#00c9a7" };
/* Glow colour for a page's left-side wash: the service's own colour, lifted when it is too dark to show as a glow */
const glowHex = c => {
  let n = parseInt(String(c).replace("#", ""), 16); if (isNaN(n)) return "#ed3124";
  let r = n >> 16, g = (n >> 8) & 255, bl = n & 255; const L = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  for (let i = 0; i < 12 && L(r, g, bl) < 0.34; i++) { r += (255 - r) * 0.12; g += (255 - g) * 0.12; bl += (255 - bl) * 0.12; }
  return "#" + [r, g, bl].map(x => Math.round(x).toString(16).padStart(2, "0")).join("");
};
/* Colour of the service name in the hero heading: bright enough to read on the dark page; neutral (black/grey) brands stay white */
const nameHex = c => {
  let n = parseInt(glowHex(c).replace("#", ""), 16), r = n >> 16, g = (n >> 8) & 255, bl = n & 255;
  if ((Math.max(r, g, bl) - Math.min(r, g, bl)) / 255 < 0.16) return "#ffffff";
  const L = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  for (let i = 0; i < 12 && L(r, g, bl) < 0.5; i++) { r += (255 - r) * 0.1; g += (255 - g) * 0.1; bl += (255 - bl) * 0.1; }
  return "#" + [r, g, bl].map(x => Math.round(x).toString(16).padStart(2, "0")).join("");
};
const NAVIC = { Gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>', Home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5 10v10h14V10"/>', Pricing: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.2"/>', Combo: '<path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="m3 13 9 5 9-5"/>', Trending: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>', About: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', Reviews: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', FAQ: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>', Contact: '<path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.5"/><rect x="17" y="13" width="4" height="6" rx="1.5"/>' };
const navIc = l => !NAVIC[l] ? "" : `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAVIC[l]}</svg>`;
const nav = (items) => `<header class="sp-nav" id="spNav"><script>if(matchMedia("(max-width:640px)").matches)document.getElementById("spNav").classList.add("sp-compact")</script><div class="sp-wrap sp-navin"><a class="sp-brand" href="/" aria-label="StreamX home"><img src="/assets/img/brand/logo-80.webp" alt="StreamX" width="40" height="40"></a><nav aria-label="Page sections">${items.map(([l, h]) => `<a href="${h}"${h === "#trending" ? " hidden" : ""}>${navIc(l)}<span>${l}</span></a>`).join("")}</nav><div class="sp-nr"><button type="button" class="sp-acct sp-cartb" id="spCart" aria-label="Open cart" title="Cart"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg><em id="spCartN" hidden>0</em></button><a class="sp-acct" href="/account/" aria-label="My subscriptions" title="My subscriptions"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg></a></div></div></header>`;
// "Send as a gift" strip under the plans: only for plans a gift can be made from (same rules as /gift/: subscriptions with a price, no gift/virtual cards, social packs or adult services)
const giftable = p => !p.gift && !p.ask && !p.packs && !p.smm && !/^(Gift Cards|Virtual Cards|Facebook|Social Media|Dating|18\+|Bundle)$/.test(p.cat || "") && p.variants.some(v => v.plans.some(x => x.m > 0 && x.p > 0 && !x.ask));
const giftStrip = p => !giftable(p) ? "" : `<section class="sp-gift" aria-label="Send ${esc(p.name)} as a gift"><div class="sp-wrap"><a class="sp-gf" href="/gift/?s=${encodeURIComponent(p.name)}"><span class="sp-gf-ic" aria-hidden="true">🎁</span><span class="sp-gf-tx"><b>Buying ${esc(p.name)} for someone else?</b><span>Send it as a gift with a personal message and a private link.</span></span><span class="sp-gf-b">Send as a gift →</span></a></div></section>`;
const HOME = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const HF = HOME.slice(HOME.indexOf('<footer id="contact"'));
const trustHtml = (HF.match(/<div class="wrap ftrust">([\s\S]*?)<\/div>\s*\n\s*<div class="wrap fgrid">/) || [,""])[1].replace(/class="ftr rv" style="--k:\d"/g, 'class="sf-tr"').replace(/<\/div><div class="sf-tr"/g, '</div><div class="sf-tr"');
const socsHtml = (HF.match(/<div class="socs">[\s\S]*?<\/div>/) || [""])[0];
const ctHtml = (HF.match(/<div class="fcol fct rv">[\s\S]*?<\/div>\s*\n\s*<\/div>/) || [""])[0];
const foot = `<footer class="sp-foot" id="contact"><div class="sf-w sf-trust">${trustHtml}</div><div class="sf-w sf-grid"><div class="sf-brand"><img src="/assets/img/brand/logo-144.webp" alt="StreamX" width="72" height="72" loading="lazy"><p>Digital subscriptions, made easier for Bangladesh. Straightforward ordering, local payments and support when you need it.</p>${socsHtml}</div><div class="sf-col"><h4>Explore</h4><a class="fl" href="/services/"><b>All services</b></a><a class="fl" href="/#pricing"><b>Plans</b></a><a class="fl" href="/#bundles"><b>Combo packs</b></a><a class="fl" href="/#how"><b>How it works</b></a><a class="fl" href="/#reviews"><b>Reviews</b></a></div><div class="sf-col"><h4>Popular</h4><a class="fl" href="/services/netflix/"><b>Netflix</b></a><a class="fl" href="/services/amazon-prime-video/"><b>Prime Video</b></a><a class="fl" href="/services/spotify/"><b>Spotify</b></a><a class="fl" href="/services/youtube-premium/"><b>YouTube Premium</b></a><a class="fl" href="/services/chatgpt/"><b>ChatGPT Plus</b></a></div><div class="sf-col"><h4>Help</h4><a class="fl" href="/#faq"><b>FAQ</b></a><a class="fl" href="${wa("Hi StreamX! I have a question.")}"><b>Support</b></a><a class="fl" href="/account/"><b>My account</b></a><a class="fl" href="/about/"><b>About us</b></a><a class="fl" href="/terms/"><b>Terms</b></a><a class="fl" href="/privacy/"><b>Privacy</b></a><a class="fl" href="/refund-policy/"><b>Refund policy</b></a></div><div class="sf-ct"><h4>Contact</h4>CTILES</div></div><div class="sf-w sf-peps"><div class="payacc"><div class="pr-in"><span class="pr-t">Payment methods we accept</span><div class="pr-top"><div class="pr-g "><small>Cards &amp; wallets, secured by EPS</small><div class="pr-r"><span class="pr-c"><img src="/assets/img/pay/visa.svg" alt="Visa" style="height:20px" loading="lazy" decoding="async"></span><span class="pr-c"><img src="/assets/img/pay/mastercard.svg" alt="Mastercard" style="height:22px" loading="lazy" decoding="async"></span><span class="pr-c pr-eps"><img src="/assets/img/pay/eps-logo-sm.webp" alt="EPS, Easy Payment System" width="71" height="22" style="height:22px" loading="lazy" decoding="async"></span></div></div></div><div class="pr-man"><div class="pr-g "><small>Mobile banking</small><div class="pr-r"><span class="pr-c"><img src="/assets/img/pay/bkash-sm.webp" alt="bKash" width="48" height="22" style="height:22px" loading="lazy" decoding="async"></span><span class="pr-c"><img src="/assets/img/pay/nagad-sm.webp" alt="Nagad" width="50" height="22" style="height:22px" loading="lazy" decoding="async"></span><span class="pr-c pr-rk"><img src="/assets/img/pay/rocket-sm.webp" alt="Rocket" width="35" height="22" style="height:22px" loading="lazy" decoding="async"></span><span class="pr-c"><img src="/assets/img/pay/upay-sm.webp" alt="Upay" width="16" height="22" style="height:22px" loading="lazy" decoding="async"></span><span class="pr-c"><img src="/assets/img/pay/tap-sm.webp" alt="Tap" width="24" height="24" style="height:24px" loading="lazy" decoding="async"></span></div></div><div class="pr-g "><small>Bank transfer</small><div class="pr-r"><span class="pr-c"><img src="/assets/img/pay/bank-prime-sm.webp" alt="Prime Bank" width="95" height="14" style="height:14px" loading="lazy" decoding="async"></span><span class="pr-c"><img src="/assets/img/pay/bank-brac-sm.webp" alt="BRAC Bank" width="103" height="11" style="height:11px" loading="lazy" decoding="async"></span><span class="pr-c"><img src="/assets/img/pay/bank-ific-sm.webp" alt="IFIC Bank" width="59" height="20" style="height:20px" loading="lazy" decoding="async"></span><span class="pr-c"><img src="/assets/img/pay/bank-city-sm.webp" alt="The City Bank" width="47" height="30" style="height:30px" loading="lazy" decoding="async"></span></div></div><div class="pr-g "><small>Also accepted</small><div class="pr-r"><span class="pr-c"><img src="/assets/img/pay/binance.svg" alt="Binance Pay" style="height:22px" loading="lazy" decoding="async"><b>Binance Pay</b></span><span class="pr-c"><img src="/assets/img/pay/gp-sm.webp" alt="Grameenphone" width="66" height="18" style="height:18px" loading="lazy" decoding="async"><b>Recharge</b></span></div></div></div></div></div></div><div class="sf-w sf-bar"><span>© 2026 StreamX. All rights reserved.</span><span>Independent reseller. Not affiliated with any brand shown.</span><button class="sp-fdb" type="button" data-fbk aria-label="Send feedback"><span>Feedback</span><i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></i></button></div></footer>`.replace("CTILES", ctHtml.replace(/^<div[^>]*><h4>Contact<\/h4>/, "").replace(/<p class="fhrs">[\s\S]*$/, "").replace(/<a class="ctile" data-wa="([^"]*)" href="#">/, (m, t) => `<a class="ctile" href="${wa(t)}" target="_blank" rel="noopener">`));
const scriptOld = `<script>(function(){var r=document.querySelectorAll('.sp-rv');if(!('IntersectionObserver' in window)){r.forEach(function(e){e.classList.add('in')});return}var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');o.unobserve(e.target)}})},{threshold:.12});r.forEach(function(e,i){e.style.setProperty('--d',(i%4)*70+'ms');o.observe(e)});var h=document.querySelector('.sp-hero');if(h&&matchMedia('(hover:hover)').matches){h.addEventListener('pointermove',function(e){var b=h.getBoundingClientRect();h.style.setProperty('--mx',(e.clientX-b.left)+'px');h.style.setProperty('--my',(e.clientY-b.top)+'px')})}})();</script>`;

const script = `<div class="cw" id="cw">
  <div class="cw-bubble" id="cwBubble" role="status" aria-live="polite">
    <button class="cw-x" id="cwX" type="button" aria-label="Close message">×</button>
    <b><i></i><em id="cwName">Muhammad Al-Amin</em><small>· StreamX</small></b>
    <span class="cw-msg" id="cwMsg"></span><span class="dots"><i></i><i></i><i></i></span>
    
  </div>
  <a class="cw-btn" id="cwBtn" href="#" target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp">
    <span class="cw-ring"></span><span class="cw-av" id="cwAv"></span><span class="cw-on"></span>
    <span class="cw-wa" id="cwBadge" data-p="wa" aria-hidden="true"><svg class="cwi-w" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg><svg class="cwi-m" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C6.36 2 2 6.13 2 11.7c0 2.91 1.2 5.42 3.15 7.16.16.14.26.35.27.57l.05 1.78a.8.8 0 0 0 1.12.71l1.98-.87a.8.8 0 0 1 .53-.04c.9.25 1.86.38 2.9.38 5.64 0 10-4.13 10-9.7S17.64 2 12 2zm6 7.46-2.94 4.66a1.5 1.5 0 0 1-2.17.4l-2.34-1.75a.6.6 0 0 0-.72 0l-3.16 2.4c-.42.32-.97-.19-.69-.64l2.94-4.66a1.5 1.5 0 0 1 2.17-.4l2.34 1.75a.6.6 0 0 0 .72 0l3.16-2.4c.42-.32.97.19.69.64z"/></svg><svg class="cwi-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg></span>
  </a>
</div>\n<script src="/assets/js/service-page.js?v=20261128g" defer></script><script src="/assets/js/features/bn.js?v=20270101d2" defer></script><script src="/assets/js/features/popular.js?v=20261231a2" defer></script><script src="/assets/js/features/warm.js?v=20261231w1" defer></script><script src="/assets/js/features/instant-nav.js?v=20261224g" defer></script><script src="/assets/js/data/live-prices.js?v=20270101s2" defer></script><script src="/assets/js/features/sale-banner.js?v=20270101s4" defer></script><script src="/assets/js/services-greet.js?v=20261127d" defer></script><script src="/assets/js/nav-search.js?v=20270101r1" defer></script><script src="/assets/js/nav-tabs.js?v=20270101c2" defer></script><script src="/assets/js/avatar-nav.js?v=1" defer></script><script src="/assets/js/feedback-lite.js?v=3" defer></script><script src="/assets/js/service-checkout.js?v=20270101r1" defer></script><script src="/assets/js/service-newplans.js?v=2" defer></script><script src="/assets/js/service-cart.js?v=20270101r1" defer></script><script src="/assets/js/service-share.js?v=4" defer></script><script src="/assets/js/data/logos.js?v=20270101a1" defer></script><script src="/assets/js/data/config.js?v=20261119zz" defer></script><script src="/api/catalog?a=ovr" defer></script><script src="/assets/js/data/catalog.js?v=20270101s2" defer></script><script src="/assets/js/data/faq.js?v=20261228g1" defer></script><script src="/assets/js/data/policies.js?v=20261217a" defer></script><script src="/assets/js/utils/helpers.js?v=20270101r1" defer></script><script src="/assets/js/service-bot.js?v=1" defer></script><script src="/assets/js/features/chat-lazy.js?v=20261228l1" defer></script>`;
const AGE = `<div class="sp-age" id="spAge" role="dialog" aria-modal="true" aria-labelledby="spAgeT"><div class="sp-agebox"><b class="sp-age18">18+</b><h2 id="spAgeT">Adults only</h2><p>This page is about a service with mature content. Please confirm that you are 18 or older to continue.</p><button type="button" class="sp-btn" id="spAgeYes">I am 18 or older</button><a class="sp-agno" href="/">Leave</a></div></div><script>(function(){var b=document.body,ok=false;try{ok=sessionStorage.getItem("sx_18")==="1"}catch(e){}if(ok){b.classList.add("ok");return}document.getElementById("spAgeYes").onclick=function(){try{sessionStorage.setItem("sx_18","1")}catch(e){}b.classList.add("ok")}})()</script>`;
const stars = n => "★".repeat(n) + "☆".repeat(5 - n);
function trendHtml(p) {
  const ids = TREND[p.name]; if (!ids) return "";
  const names = ids.map(i => TNAME[i]).join(" and ");
  return `<section class="sp-sec sp-alt sp-trend" id="trending" data-svc="${esc(p.name)}" data-trend="${ids.join(",")}" data-names="${esc(ids.map(i => TNAME[i]).join(","))}" hidden><div class="sp-wrap"><div class="sp-thead"><div><span class="sp-eyebrow">Trending now</span><h2>Trending on ${esc(names)}</h2><p class="sp-sub">The top 10 movies and series people are watching, updated through the day.</p></div><div class="sp-tctl">${ids.length > 1 ? `<div class="sp-seg" data-seg="p">${ids.map((i, n) => `<button type="button" data-v="${i}"${n ? "" : ' class="on"'}>${TNAME[i]}</button>`).join("")}</div>` : ""}<div class="sp-seg" data-seg="k"><button type="button" data-v="movie" class="on">Movies</button><button type="button" data-v="tv">Series</button></div></div></div><div class="sp-rail" aria-live="polite"></div><p class="sp-tnote"></p></div></section>`;
}
function comboHtml(p) {
  const combo = PRODUCTS.find(x => x.packs && (PARTS[x.name] || []).includes(LOGO_OF[p.name]));
  if (!combo || combo === p) return "";
  const cs = slug(combo.name), others = (PARTS[combo.name] || []).filter(k => k !== LOGO_OF[p.name]).map(k => (PRODUCTS.find(x => LOGO_OF[x.name] === k) || {}).name).filter(Boolean);
  if (STORY.has(p.name)) return story.combo({ p, combo, others, cs, esc, taka, buy, slug });
  return `<section class="sp-sec sp-combo" id="combo"><div class="sp-wrap"><div class="sp-thead"><div><span class="sp-eyebrow">Save more, together</span><h2>${esc(p.name)}${others.length ? " + " + esc(others.join(" + ")) : ""} combo packs</h2><p class="sp-sub">Get ${esc(p.name)} with ${esc(others.join(" and ") || "more")} in one monthly price, and save compared with buying each separately.</p></div><a class="sp-btn sp-ghost sp-sm" href="/services/${cs}/">About the combo</a></div>
<div class="sp-vgrid">${combo.packs.map((k, i) => `<div class="sp-vcard sp-rv"><div class="sp-vh"><h3>${esc(k.n)}</h3><span class="sp-tag">${esc(k.tag)}</span></div><p>${esc(k.sub)}</p><ul class="sp-ft">${k.f.map(x => `<li>${esc(x)}</li>`).join("")}</ul><div class="sp-rows"><a class="sp-row pk" href="/#plan=${cs}&v=0&k=${i}"${buy(combo.name, "", k.n, combo.variants[0].n, k.p)}><b>${taka(k.p)}<em>/ month</em></b><i>Buy now</i><span><small>Regular <s>${taka(k.old)}</s></small><u>Save ${taka(k.old - k.p)}</u></span></a></div></div>`).join("")}</div></div></section>`;
}
function reviewsHtml(p) {
  const list = []; // reviews are loaded in the browser from the admin-managed list (/api/catalog?a=reviews)
  const avg = list.length ? (list.reduce((a, r) => a + r.s, 0) / list.length).toFixed(1) : "";
  const init = n => n.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const cards = list.map(r => `<figure class="sp-rev sp-rv"><div class="sp-rst" aria-label="${r.s} out of 5">${stars(r.s)}</div><blockquote>${esc(r.t)}</blockquote><figcaption><span class="sp-av">${esc(init(r.n))}</span><span><b>${esc(r.n)}</b><small>${esc([r.role, r.loc].filter(Boolean).join(" · "))}</small></span></figcaption></figure>`).join("");
  return `<section class="sp-sec" id="reviews"><div class="sp-wrap"><div class="sp-thead"><div><span class="sp-eyebrow">Customer reviews</span><h2>${STORY.has(p.name) ? "What customers say about StreamX" : "What customers say about " + esc(p.name)}</h2>${list.length ? `<p class="sp-sub"><span class="sp-avg">${avg}</span> average from ${list.length} review${list.length > 1 ? "s" : ""} of ${esc(p.name)}.</p>` : `<p class="sp-sub">No reviews of ${esc(p.name)} yet. Bought it from us? Be the first to share how it went.</p>`}</div><a class="sp-btn sp-ghost sp-sm" href="https://www.facebook.com/streamx.com.bd/reviews" target="_blank" rel="noopener">Reviews on Facebook ↗</a></div>
${STORY.has(p.name) ? `<div class="rs-wrap sp-rv" id="pop" data-svc="${esc(p.name)}"></div>` : `<div class="sp-revgrid" id="spRevs" data-svc="${esc(p.name)}"></div>`}
<form class="sp-rform sp-rv" data-svc="${esc(p.name)}" data-wa="${WA}" novalidate><h3>Write a review of ${esc(p.name)}</h3>${STORY.has(p.name) ? `<p class="sp-rsub">Bought it from us? Tell us how it went. It only takes a minute.</p>` : ""}<div class="sp-pick" role="radiogroup" aria-label="Your rating">${[1, 2, 3, 4, 5].map(n => `<button type="button" role="radio" aria-checked="${n === 5}" data-n="${n}" aria-label="${n} star${n > 1 ? "s" : ""}"${n === 5 ? ' class="on"' : ""}>★</button>`).join("")}</div><div class="sp-rrow"><input name="n" type="text" placeholder="Your name" autocomplete="name" maxlength="60"><textarea name="t" rows="3" placeholder="How was your experience with ${esc(p.name)}?" maxlength="600" required></textarea><input name="c" type="text" placeholder="Phone or email (private, only to check your order)" autocomplete="off" maxlength="80"><input name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0"></div><div class="sp-ract"><p class="sp-rmsg" role="status" aria-live="polite" hidden></p><button class="sp-btn" type="submit">Submit review</button><small>We check each review against an order, then publish it. <a href="#" class="sp-rwa">Prefer WhatsApp?</a></small></div></form></div></section>`;
}
/* "Spend it on" cards of the gift-card pages: an original glyph on a tinted glass tile per use (not Apple's own marks) */
const SPEND = {
  grid: ['<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>', "#3aa0ff", "#0a5fe0"],
  game: ['<path d="M7 8h10a4 4 0 0 1 3.9 4.9l-.8 3.4a2.3 2.3 0 0 1-4 .9L14.4 15H9.6l-1.7 2.2a2.3 2.3 0 0 1-4-.9l-.8-3.4A4 4 0 0 1 7 8Z"/><path d="M8.5 10.8v2.4M7.3 12h2.4M15.6 11.2h.01M17.4 12.8h.01"/>', "#b46cff", "#6a2fd6"],
  cloud: ['<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 17.8 8.6 4.7 4.7 0 0 1 17.5 18Z"/>', "#5cc4ff", "#1f7be6"],
  note: ['<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', "#ff5c7a", "#e0153f"],
  tv: ['<rect x="3" y="5" width="18" height="12.5" rx="2.5"/><path d="M10 9v4.5l4-2.25ZM8 20.5h8"/>', "#7b8696", "#252c38"],
  repeat: ['<path d="M4 11V9a3 3 0 0 1 3-3h11l-2.5-2.5M20 13v2a3 3 0 0 1-3 3H6l2.5 2.5"/>', "#3ddc97", "#0a9a63"],
  book: ['<path d="M5 4.5h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3Z"/><path d="M5 16.5a3 3 0 0 1 3-3h10"/>', "#ffb04a", "#f2740f"],
  film: ['<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 4v16M16 4v16M4 9h4M4 15h4M16 9h4M16 15h4"/>', "#ff6fb0", "#c4247f"]
};
const spendKey = s => /icloud|storage/i.test(s) ? "cloud" : /films?|movies?|itunes store/i.test(s) ? "film" : /music/i.test(s) ? "note" : /app store/i.test(s) ? "grid" : /games|arcade/i.test(s) ? "game" : /\btv\b/i.test(s) ? "tv" : /book/i.test(s) ? "book" : /subscri/i.test(s) ? "repeat" : "";
/* "Share with friends": a ready-made chat message for one service (name, starting price, a few plans, link). One tap copies it. */
function shareHtml(p) {
  if (isAdult(p)) return "";
  const c = CONTENT[p.name] || {}, from = lo(p), unit = p.gift ? "" : p.packs ? " / month" : "", url = `${SITE}/services/${slug(p.name)}/`;
  const em = { Streaming: "🎬", "Music & Audio": "🎵", "AI Tools": "🤖", Productivity: "💼", Learning: "🎓", "Gift Cards": "🎁", "Virtual Cards": "💳", VPN: "🔒", Bundle: "🎁" }[p.cat] || "✨";
  const plans = [];
  if (!p.ask) {
    const mn = v => { const b = v.plans.filter(x => x.p > 0).map(x => x.p); return b.length ? Math.min(...b) : 0; };
    const rows = p.gift ? [5, 10, 25, 50].map(a => ["$" + a + " card", a * 150]) : p.packs ? p.packs.map(k => [k.n, k.p]) : p.variants.length === 1 && p.variants[0].plans.filter(x => !x.u).length > 1 ? p.variants[0].plans.filter(x => !x.u).map(x => [x.v, x.ask ? 0 : x.p]) : p.variants.map(v => [v.n, mn(v)]);
    rows.filter(r => r[1] > 0).slice(0, 5).forEach(r => plans.push(`▪️ ${r[0]}: ${taka(r[1])}${unit}`));
  }
  const L = [`${em} *${p.name}* on StreamX`, ...(c.h ? [`${String(c.h).replace(/[.\s]+$/, "")}.`] : []), "",
    ...(p.ask ? ["💰 Price on WhatsApp, message us what you need"] : [`💰 From ${taka(from)}${unit}`, ...plans]), "",
    "✅ Fixed BDT prices, no foreign card needed", "✅ Fast delivery and replacement warranty", "💳 bKash, Nagad, Rocket, Upay", "", `🔗 ${url}`];
  const text = L.join("\n");
  return `<section class="sp-sec sp-tell" id="tell"><div class="sp-wrap"><div class="sp-tellc sp-rv">
 <div class="sp-tellt"><span class="sp-eyebrow">Share with friends</span><h2>Tell a friend about ${esc(p.name)}</h2><p>One tap copies the details below. Paste them in WhatsApp, Messenger or any chat.</p></div>
 <div class="sp-tellbox"><pre class="sp-telltxt" id="tellTxt">${esc(text)}</pre>
  <div class="sp-tellbtns"><button class="sp-btn" type="button" data-tellcopy>${ic("check")}<span>Copy text</span></button><a class="sp-btn sp-ghost" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Share on WhatsApp</a></div></div>
</div></div>
<script>(function(){var b=document.querySelector("[data-tellcopy]");if(!b)return;b.addEventListener("click",function(){var t=document.getElementById("tellTxt").textContent,l=b.querySelector("span"),done=function(){l.textContent="Copied";b.classList.add("ok");setTimeout(function(){l.textContent="Copy text";b.classList.remove("ok")},2200)},fb=function(){var a=document.createElement("textarea");a.value=t;a.setAttribute("readonly","");a.style.cssText="position:fixed;opacity:0";document.body.appendChild(a);a.select();try{document.execCommand("copy")}catch(e){}document.body.removeChild(a);done()};if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,fb);else fb()})})()</script></section>`;
}

function servicePage(p) {
  const D = ({ "Gemini Plus": "Gemini", "Entertainment Combo": "Entertainment Combo Student Pack" })[p.name] || p.name;   // headline/title display name only; p.name stays the product key
  const combo = PRODUCTS.find(x => x.packs && (PARTS[x.name] || []).includes(LOGO_OF[p.name]) && x !== p);
  const s = slug(p.name), c = CONTENT[p.name] || { h: p.desc, about: [p.desc], pop: [], popLabel: "Highlights", best: [], faq: [] };
  const url = `${SITE}/services/${s}/`, img = isAdult(p) ? `${SITE}/assets/img/og/home.jpg` : `${SITE}/assets/img/og/${s}.jpg${OG_V[s] ? "?v=" + OG_V[s] : ""}`;
  const from = lo(p), cheap = p.variants.flatMap(v => v.plans).find(x => x.p === from);
  const unit = p.gift ? "" : p.packs ? " / month" : "";
  const title = p.ask ? `${D} in Bangladesh – price on WhatsApp | StreamX` : `Buy ${D} in Bangladesh – from ${taka(from)} | StreamX`;
  let desc = p.ask ? `${D} in Bangladesh: followers, views, shares, comments, reactions and more. Message us on WhatsApp for a price. Pay with bKash, Nagad, Rocket or card.` : `Buy ${D} in Bangladesh from ${taka(from)}. ${p.desc} Pay with bKash, Nagad, Rocket or card. Fixed BDT prices.`;
  if (!p.ask && desc.length > 158) desc = `Buy ${D} in Bangladesh from ${taka(from)}. Fixed BDT prices, pay with bKash, Nagad, Rocket or card, support on WhatsApp.`;
  const related = isAdult(p) ? pages.filter(x => isAdult(x) && x !== p) : open18.filter(x => x.cat === p.cat && x !== p).slice(0, 4).concat(open18.filter(x => x.cat !== p.cat && x.cat !== "Bundle")).slice(0, 4);
  const faqs = [
    [`How much is ${D} in Bangladesh?`, p.ask ? `Prices depend on the service and quantity. Message us on WhatsApp with what you need and we reply with a price.` : `${D} on StreamX starts from ${taka(from)}${unit}${p.gift ? " (for a $5 card)" : ""}. Prices are fixed in BDT, so the amount you see is the amount you pay. Plans for longer periods cost less per month.`],
    [`How do I pay for ${D}?`, `Pay online with bKash, Nagad, Rocket, Upay or a card through EPS's secure payment page, or order on WhatsApp and send the payment yourself.`],
    [`How is ${D} delivered?`, p.name === "Netflix" ? `Most ${D} plans are delivered instantly after payment is confirmed. Single Slot is delivered instantly when a slot is in stock, otherwise within a few hours. Each plan lists its delivery type.` : `Many plans are delivered instantly after payment is confirmed. Plans activated on your own email or marked as depending on stock can take longer. Each plan lists its delivery type.`],
    ...(c.faq || []),
    [`What if my ${D} stops working?`, `Message us on WhatsApp. If it is an eligible subscription within its stated period, we will fix or replace it.`]
  ];
  const ld = [
    { "@context": "https://schema.org", "@type": "Product", name: D, description: p.desc, image: img, brand: { "@type": "Brand", name: p.name }, category: p.cat, url,
      ...(p.ask ? {} : { offers: { "@type": "AggregateOffer", priceCurrency: "BDT", areaServed: "BD", lowPrice: lo(p), highPrice: hi(p), offerCount: p.variants.flatMap(v => v.plans).length, offers: p.variants.flatMap(v => v.plans.filter(x => x.p > 0).map(x => ({ "@type": "Offer", name: (p.variants.length > 1 ? v.n + " · " : "") + x.v, price: x.p, priceCurrency: "BDT", availability: "https://schema.org/InStock", url: url + "#plans" }))), availability: "https://schema.org/InStock", url, seller: { "@type": "Organization", name: "StreamX", url: SITE } } }) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Services", item: SITE + "/services/" }, { "@type": "ListItem", position: 3, name: p.name, item: url }] },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }
  ];
  const mn = v => { const b = v.plans.filter(x => x.p > 0).map(x => x.p); return b.length ? Math.min(...b) : 0; };
  const qp = (p.gift ? [5, 10, 25, 50].map(a => ["$" + a + " card", a * 150]) : p.packs ? p.packs.map(k => [k.n, k.p]) : p.variants.length === 1 && p.variants[0].plans.filter(x => !x.u).length > 1 ? p.variants[0].plans.filter(x => !x.u).map(x => [x.v, x.ask ? 0 : x.p]) : p.variants.map(v => [v.n, mn(v)])).slice(0, 5);
  const orderMsg = `Hi StreamX! I want to buy ${D}.`;
  const WHYREV = `${STORY.has(p.name) ? `<section class="sp-sec nfw" id="why">${story.why({ p, esc, ic, taka })}</section>` : `<section class="sp-sec" id="why"><div class="sp-wrap"><h2 class="sp-rv">Why buy ${esc(D)} from StreamX</h2><div class="sp-why">
 <div class="sp-rv">${ic("card")}<h3>Fixed prices in BDT</h3><p>The price you see is the price you pay, with no hidden charges and no foreign card needed.</p></div>
 <div class="sp-rv">${ic("bolt")}<h3>Fast delivery</h3><p>Many plans are delivered within minutes after payment is confirmed.</p></div>
 <div class="sp-rv">${ic("shield")}<h3>Replacement warranty</h3><p>If an eligible subscription has a problem during its stated period, we sort it out.</p></div>
 <div class="sp-rv">${ic("chat")}<h3>Real people on WhatsApp</h3><p>Questions about a plan, payment or delivery? A real person replies live, in real time.</p></div>
</div></div></section>`}

${reviewsHtml(p)}`;
  return head({ title, desc, url, img, noindex: isAdult(p), bundle: STORY.has(p.name) ? STORY_CSS : "", extra: (isAdult(p) ? "" : `<script type="application/ld+json">${JSON.stringify(ld)}</script>`) + "" }) + `
<body style="--c:${GLOW[p.name] || p.color};--gl:${glowHex(GLOW[p.name] || p.color)};--nm:${nameHex(GLOW[p.name] || p.color)}"${isAdult(p) ? ' class="sp-adult"' : STORY.has(p.name) ? ' class="nf"' : ""}>${isAdult(p) ? AGE : ""}
${nav([["Home", "/"], ["Pricing", "#plans"], ...(combo ? [["Combo", "#combo"]] : []), ...(TREND[p.name] ? [["Trending", "#trending"]] : []), ["About", "#about"], ["Reviews", "#reviews"], ["FAQ", "#faq"], ["Gift", "/gift/"], ["Contact", "#contact"]])}
<main>
<section class="sp-hero"><div class="sp-grid" aria-hidden="true"></div><div class="hx-fx" aria-hidden="true"><i class="hx-b1"></i><i class="hx-b2"></i></div>
 <div class="sp-wrap sp-herogrid">
  <div class="sp-rv"><nav class="sp-crumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/services/">Services</a><span>/</span><b>${esc(D)}</b></nav>
   <span class="sp-eyebrow">${esc(p.cat === "Bundle" ? "Bundle" : p.cat)}</span>
   <h1><b class="nfh-top"><i class="nfh-b">Buy</i> <em class="nfh-n">${esc(D)}</em><svg class="nfh-ln" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="l1" pathLength="1" d="M2 9 C 70 2, 190 1, 298 6"/><path class="l2" pathLength="1" d="M26 12.5 C 90 8.5, 170 8, 236 10.5"/></svg></b> <span>in Bangladesh</span></h1>
   <p class="sp-lead">${esc(c.h)}.</p>
   <div class="sp-cta"><a class="sp-btn" href="#plans">Choose your plan</a><a class="sp-btn sp-ghost" href="${wa(orderMsg)}" rel="noopener">Order on WhatsApp</a></div>
   <ul class="sp-trust"><li>${ic("bolt")}<span><b>Fast delivery</b><small>Minutes after payment</small></span></li><li>${ic("card")}<span><b>Local payments</b><small>bKash, Nagad, Rocket</small></span></li><li>${ic("shield")}<span><b>Warranty</b><small>Replacement included</small></span></li><li>${ic("chat")}<span><b>Live support</b><small>Real people, in real time</small></span></li></ul>
  </div>
  ${STORY.has(p.name) ? story.card({ p, qp, esc, taka, logo, ic, mark: markOf(p), wm: wmOf(p), why: (CONTENT[p.name] || {}).why, gift: giftable(p) }) : `<aside class="sp-hcard sp-rv" aria-label="${esc(D)} pricing summary"><div class="sp-hc-top">${logo(p)}<div><b>${esc(D)}</b><small>${esc(p.cat === "Bundle" ? "Bundle" : p.cat)}</small></div></div><div class="sp-from">${p.ask ? "<small>Price</small><b>On request</b>" : `<small>Starting from</small><b>${taka(from)}</b>`}<small>${p.gift ? "for a $5 card" : cheap && cheap.m ? `for ${esc(cheap.v)}` : ""}</small></div>
   <ul class="sp-qp">${qp.map(([n, v]) => `<li><a href="#plans"><span>${esc(n)}</span><b>${v > 0 ? taka(v) : "Ask"}</b></a></li>`).join("")}</ul>
   <div class="sp-meta"><span>${p.variants.length > 1 || p.packs ? (p.packs ? p.packs.length : p.variants.length) + " plan types" : "1 plan type"}</span><span>Fixed BDT price</span></div></aside>`}
 </div></section>

${STORY.has(p.name) ? story.pay() + story.banner({ p, esc, taka, logo, ic, mark: markOf(p), wm: wmOf(p), why: (CONTENT[p.name] || {}).why, gift: giftable(p) }) : ""}
${STORY.has(p.name) ? `<section class="sp-sec nfp" id="plans">${story.plans({ p, esc, taka, slug, buy, wa })}</section>` : `<section class="sp-sec" id="plans"><div class="sp-wrap"><h2 class="sp-rv">${esc(D)} plans and prices</h2><p class="sp-sub sp-rv">Every price is fixed in BDT. Choose a plan type, then the duration. Longer plans cost less per month.</p><div class="sp-vgrid">${plansHtml(p).replace(/<div class="sp-vcard">/g, '<div class="sp-vcard sp-rv">')}</div></div></section>`}
${giftStrip(p)}
${comboHtml(p)}
${STORY.has(p.name) ? WHYREV : ""}
${trendHtml(p)}
<section class="sp-sec sp-alt sp-ab" id="about"><div class="sp-wrap sp-abgrid">
 <div class="sp-abvis sp-rv" aria-hidden="true"><i class="sp-abring"></i><i class="sp-abring r2"></i><i class="sp-abring r3"></i><div class="sp-ablogo">${logo(p)}</div><span class="sp-abb b1"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg> Fast delivery</span><span class="sp-abb b2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/></svg> Pay in BDT</span><span class="sp-abb b3"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z"/><path d="m9 12 2 2 4-4"/></svg> Warranty</span></div>
 <div class="sp-abtxt sp-rv"><h2>About ${esc(D)}</h2>${c.about.map(t => `<p>${esc(t)}</p>`).join("")}${(c.best || []).length ? `<div class="sp-abfor"><h3>Great for</h3><ul class="sp-list">${c.best.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}</div>
</div>
<div class="sp-wrap sp-abpop sp-rv"><h2 class="sp-abph">${esc(c.popLabel || "Highlights")}</h2></div>
${(() => { const it = (c.pop || []); if (!it.length) return ""; const k = Math.max(1, Math.ceil(10 / it.length)); let half = []; for (let r = 0; r < k; r++) half = half.concat(it); if (half.length % 2) half = half.concat(half); const card = (t, i, dup) => { const sk = p.gift ? spendKey(t) : "", A = sk && SPEND[sk]; return `<div class="sp-pc${A ? " art" : ""}"${A ? ` style="--a1:${A[1]};--a2:${A[2]}"` : ""}${dup ? ' aria-hidden="true"' : ""}><i>${String((i % it.length) + 1).padStart(2, "0")}</i>${A ? `<svg class="sp-pcb" viewBox="0 0 24 24" aria-hidden="true">${A[0]}</svg><span class="sp-pca" aria-hidden="true"><svg viewBox="0 0 24 24">${A[0]}</svg></span>` : ""}<b>${esc(t)}</b></div>`; }; const poster = !isAdult(p) && /^(Popular on|On |Popular anime)/.test(c.popLabel || ""); return `<div class="sp-abmq sp-pcs"${poster ? ' data-posters="1"' + (c.popLang ? ' data-lang="' + c.popLang + '"' : "") : ""}><div class="sp-abtrack">${half.map((t, i) => card(t, i, false)).join("")}${half.map((t, i) => card(t, i, true)).join("")}</div></div>`; })()}
</section>

${(c.why || c.get) ? (() => { const L = LOGOS[LOGO_OF[p.name]], mk = "/assets/img/logos/mark/" + slug(p.name) + ".png", wm = L ? `<svg class="bnf-wm" viewBox="${L.vb}" aria-hidden="true"><path d="${L.p}"/></svg>` : fs.existsSync(path.join(ROOT, mk)) ? `<i class="bnf-wm bnf-mi" style="-webkit-mask-image:url(${mk});mask-image:url(${mk})" aria-hidden="true"></i>` : ""; return `<section class="sp-sec bnf" id="benefits"><div class="sp-wrap">
 <div class="bnf-head sp-rv"><span class="sp-eyebrow">Why it is worth it</span><h2>Why people choose ${esc(D)}</h2></div>
 <div class="bnf-grid">
  <div class="bnf-cards">${(c.why || []).map(([t, d, k], i) => `<div class="bnf-c sp-rv" style="--i:${i}">${wm}<span class="bnf-i">${ic(k || ["bolt", "star", "shield", "card"][i % 4])}</span><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join("")}</div>
  ${(c.get || []).length ? `<aside class="bnf-get sp-rv">${wm}<h3>What you get</h3><ul>${c.get.map(t => `<li><span aria-hidden="true">${ic("check")}</span>${esc(t)}</li>`).join("")}</ul><a class="sp-btn sp-sm" href="/#plan=${s}">Choose your plan</a></aside>` : ""}
 </div></div></section>`; })() : ""}

${STORY.has(p.name) ? "" : WHYREV}

<section class="sp-sec sp-alt" id="faq"><div class="sp-wrap sp-faqgrid"><div class="sp-faqhead sp-rv"><h2>${esc(D)} questions, answered</h2><p class="sp-sub">Price, payment, delivery and warranty. Need something else? A real person replies live on WhatsApp.</p><a class="sp-btn sp-ghost sp-sm" href="${wa("Hi StreamX! I have a question about " + p.name + ".")}" rel="noopener">Ask on WhatsApp</a></div><div class="sp-faqlist">${faqs.map(([q, a]) => `<details class="sp-faq sp-rv"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></div></section>

${shareHtml(p)}
${STORY.has(p.name) ? `<section class="sp-sec nfr" id="related">${story.related({ related, esc, taka, lo, logo, slug, GLOW })}</section>` : `<section class="sp-sec" id="related"><div class="sp-wrap"><h2 class="sp-rv">You may also like</h2><div class="sp-rel">${related.map(x => `<a class="sp-rc sp-rv" href="/services/${slug(x.name)}/" style="--c:${GLOW[x.name] || x.color}">${logo(x)}<span><b>${esc(x.name)}</b><small>From ${taka(lo(x))}</small></span></a>`).join("")}</div></div></section>`}

${STORY.has(p.name) ? `<section class="sp-sec nfe-sec"><div class="sp-wrap">${story.end({ p, esc, taka, from: lo(p), plan: "/#plan=" + s, chat: wa(orderMsg) })}</div></section>` : `<section class="sp-sec"><div class="sp-wrap"><div class="sp-end sp-rv"><h2>Ready to get ${esc(D)}?</h2><p>Pick your plan, pay online in seconds or order on WhatsApp.</p><div class="sp-cta"><a class="sp-btn" href="/#plan=${s}">Choose your plan</a><a class="sp-btn sp-ghost" href="${wa(orderMsg)}" rel="noopener">Chat on WhatsApp</a></div></div></div></section>`}
</main>
${STORY.has(p.name) ? "" : `<div class="sp-buybar" id="spBuy" hidden><div><small>${p.ask ? "Price" : "From"}</small><b>${p.ask ? "On request" : taka(from)}</b></div><a class="sp-btn" href="${p.ask ? wa(orderMsg) : "#plans"}"${p.ask ? ' rel="noopener"' : ""}>${p.ask ? "Ask on WhatsApp" : "Choose plan"}</a></div>`}
${foot}
${STORY.has(p.name) ? `<script>window.spData=function(){if(window.__spd)return window.__spd;var one=function(s){return new Promise(function(ok){var e=document.createElement("script");e.src=s;e.onload=e.onerror=ok;document.head.appendChild(e)})};return window.__spd=(typeof LOGOS!=="undefined"?Promise.resolve():one("/assets/js/data/logos.js?v=20270101a1")).then(function(){return typeof PRODUCTS!=="undefined"?0:one("/api/catalog?a=ovr").then(function(){return one("/assets/js/data/catalog.js?v=20270101s2")})})};</script>${script.replace(/<script src="\/assets\/js\/data\/(logos|catalog)\.js[^>]*><\/script>/g, "")}` : script}${STORY.has(p.name) ? '<script src="/assets/js/service-story.js?v=20261224g" defer></script><script src="/assets/js/service-reviews.js?v=20270101r1" defer></script>' : ""}
<script src="/assets/js/features/install-app.js?v=20261229i7" defer></script></body></html>`;
}

/* Flash sale block for the services page (same deals as the home page, from FLASH in the catalog). A deal with "until" hides itself after that day (Dhaka) the next time the pages are built. */
function flashHtml() {
  const today = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
  const list = FLASH.filter(f => !f.until || today <= f.until).map(f => {
    const p = PRODUCTS.find(x => x.name === f.product), vi = p ? p.variants.findIndex(v => v.n === f.variant) : -1; if (vi < 0) return "";
    const v = p.variants[vi], ki = v.plans.findIndex(x => x.m === f.months); if (ki < 0) return "";
    const pl = v.plans[ki], pts = v.f.filter(x => !/No login|Share your storage|Notebook/i.test(x)).slice(0, 4);
    return `<article class="fl-c"><span class="fl-tag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor"/></svg>Flash sale</span><div class="fl-in"><div class="fl-l">${logo(p)}<div class="fl-t"><h3>${esc(f.name || p.name)}</h3><p>${esc(f.line || v.line)}</p></div></div><ul class="fl-f">${pts.map(x => `<li>${esc(x)}</li>`).join("")}</ul><div class="fl-r"><div class="fl-p"><b>৳${pl.p.toLocaleString("en-US")}</b><span>/ ${esc(pl.v)}</span></div><a class="sp-btn fl-go" href="/services/${slug(p.name)}/#plan-${vi}">Grab this deal</a></div></div></article>`;
  }).filter(Boolean);
  // With two or more deals the slider layout (and the dots) is built into the page, so the script only adds swiping and never changes the layout after load.
  const multi = list.length > 1, dots = multi ? `<div class="fl-dots" role="group" aria-label="Flash sale deals">${list.map((_, i) => `<button type="button" aria-label="Show deal ${i + 1} of ${list.length}"${i === 0 ? ' class="on"' : ""}></button>`).join("")}</div>` : "";
  return list.length ? `<section class="sp-sec hb-flash" id="flash"><div class="sp-wrap"><div class="hb-sh"><h2 class="sp-rv">Flash <span class="fl-acc">sale</span></h2><span class="hb-sn">Limited-time deal</span></div><div class="fl-list${multi ? " fl-sl" : ""}">${list.join("")}</div>${dots}</div></section>` : "";
}

function hubPage() {
  const ad = pages.filter(isAdult);
  const HUB18 = ad.length ? `<section class="sp-sec" id="adults"><div class="sp-wrap"><h2 class="sp-rv">18+ <span class="sp-tag">Adults only</span></h2><div id="adLock" class="sp-adlock"><p>These services contain mature content and are for viewers aged 18 or older.</p><button type="button" class="sp-btn" id="adShow">I am 18 or older, show them</button></div><div class="sp-rel sp-big" id="adList" hidden>${ad.map(x => `<a class="sp-rc" href="/services/${slug(x.name)}/" style="--c:${GLOW[x.name] || x.color}">${logo(x)}<span><b>${esc(x.name)}</b><small>From ${taka(lo(x))}</small></span></a>`).join("")}</div></div></section>` : "";
  const HUB18JS = ad.length ? `<script>(function(){var l=document.getElementById("adList"),k=document.getElementById("adLock");function go(){l.hidden=false;k.hidden=true}var ok=false;try{ok=sessionStorage.getItem("sx_18")==="1"}catch(e){}if(ok)go();document.getElementById("adShow").onclick=function(){try{sessionStorage.setItem("sx_18","1")}catch(e){}go()}})()</script>` : "";
  const url = `${SITE}/services/`, img = `${SITE}/assets/img/og/home.jpg`;
  const title = "All Services in Bangladesh – Netflix, Spotify | StreamX";
  const desc = "Browse every StreamX service: streaming, music, AI, VPN, learning and cards at fixed BDT prices. Pay with bKash, Nagad, Rocket or card.";
  const cats = [...new Set(open18.map(p => p.cat))];
  const KW = { "Music & Audio": "music songs audio listen", "AI Tools": "ai artificial intelligence chatgpt gpt assistant", "VPN": "vpn privacy secure proxy", "Virtual Cards": "virtual card visa payment dollar", "Gift Cards": "gift card voucher redeem", "Facebook": "facebook fb followers views likes reels share comments bin vat", "Streaming": "streaming movies series tv watch", "Learning": "learning courses study education", "Dating": "dating tinder match swipe", "Productivity": "productivity design tools work", "Bundle": "bundle combo pack" };
  const ld = { "@context": "https://schema.org", "@type": "CollectionPage", potentialAction: { "@type": "SearchAction", target: `${SITE}/services/?q={search_term_string}`, "query-input": "required name=search_term_string" }, name: "StreamX services", url, hasPart: open18.map(p => ({ "@type": "WebPage", name: ({ "Gemini Plus": "Gemini", "Entertainment Combo": "Entertainment Combo Student Pack" })[p.name] || p.name, url: `${SITE}/services/${slug(p.name)}/` })) };
  return head({ title, desc, url, img, extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Services", item: url }] })}</script>` }) + `
<body style="--c:#ed3124">${nav([["Home", "/"], ...cats.map(c => [({ "Bundle": "Bundles", "Music & Audio": "Music", "Virtual Cards": "Cards" })[c] || c, "#" + slug(c)]), ["Gift", "/gift/"], ["Contact", "#contact"]])}<main>
<section class="sp-hero sp-hub hb-hero"><div class="sp-grid" aria-hidden="true"></div><div class="hx-fx" aria-hidden="true"><i class="hx-b1"></i><i class="hx-b2"></i><i class="hx-b3"></i><span class="hx-ch hx-c1"><img src="/assets/img/logos/netflix.svg" alt="" width="64" height="64" decoding="async"></span><span class="hx-ch hx-c2"><img src="/assets/img/logos/spotify.svg" alt="" width="64" height="64" decoding="async"></span><span class="hx-ch hx-c3"><img src="/assets/img/logos/chatgpt.svg" alt="" width="64" height="64" decoding="async"></span><span class="hx-ch hx-c4"><img src="/assets/img/logos/youtube-premium.svg" alt="" width="64" height="64" decoding="async"></span><span class="hx-ch hx-c5"><img src="/assets/img/logos/disneyplus.svg" alt="" width="64" height="64" decoding="async"></span><span class="hx-ch hx-c6"><img src="/assets/img/logos/canva.svg" alt="" width="64" height="64" decoding="async"></span><span class="hx-ch hx-c7"><img src="/assets/img/logos/nordvpn.svg" alt="" width="64" height="64" decoding="async"></span><span class="hx-ch hx-c8"><img src="/assets/img/logos/amazon-prime-video.svg" alt="" width="64" height="64" decoding="async"></span></div><div class="sp-wrap"><div class="sp-rv"><span class="sp-eyebrow">All services</span><h1>Premium subscriptions <span>for Bangladesh</span></h1><p class="sp-lead">Streaming, music, AI tools, VPN, learning, Facebook services, gift cards and virtual cards. Fixed prices in BDT, local payments, support on WhatsApp.</p>
<ul class="hb-stats"><li><b>${open18.filter(p => p.cat !== "Bundle").length}</b> services</li><li><b>${open18.reduce((n, p) => n + (p.packs ? p.packs.length : p.variants.length), 0)}</b> plan types</li><li><b>৳</b> fixed BDT prices</li><li><b>Live</b> WhatsApp support</li></ul>
</div></div></section>
${flashHtml()}
<div class="hb-bar" id="hbBar"><div class="sp-wrap hb-barin"><div class="hb-chips" id="hbChips" role="tablist" aria-label="Filter by category"><button type="button" role="tab" class="on" aria-selected="true" data-c="all">All<i>${open18.length}</i></button>${cats.map(c => `<button type="button" role="tab" aria-selected="false" data-c="${slug(c)}">${esc(({ "Bundle": "Bundles", "Music & Audio": "Music", "Virtual Cards": "Cards" })[c] || c)}<i>${open18.filter(p => p.cat === c).length}</i></button>`).join("")}</div><span class="hb-count" id="hbCount" aria-live="polite"></span></div></div>
<div class="hb-none" id="hbNone" hidden><div class="sp-wrap"><div class="hb-nb"><b>No service found<span id="hbT"></span></b><p>Try a shorter word, or tell us what you need and we will check if we can get it for you.</p><a class="sp-btn" id="hbWa" target="_blank" rel="noopener" href="${wa("Hi StreamX! Do you have this service?")}">Ask on WhatsApp</a></div></div></div>
${cats.map(c => `<section class="sp-sec hb-sec" id="${slug(c)}" data-c="${slug(c)}"><div class="sp-wrap"><div class="hb-sh"><h2 class="sp-rv">${esc(c === "Bundle" ? "Bundles" : c)}</h2><span class="hb-sn">${open18.filter(p => p.cat === c).length} ${open18.filter(p => p.cat === c).length === 1 ? "service" : "services"}</span></div><div class="hb-grid">${open18.filter(p => p.cat === c).map(x => `<a class="hb-card" href="/services/${slug(x.name)}/" style="--c:${GLOW[x.name] || x.color}" data-s="${esc((x.name + " " + c + " " + (KW[c] || "") + " " + x.variants.map(v => v.n).join(" ") + " " + x.desc).toLowerCase())}"><div class="hb-top">${logo(x)}<span class="hb-cat">${esc(({ "Bundle": "Bundle", "Music & Audio": "Music", "Virtual Cards": "Card" })[c] || c)}</span></div><h3>${esc(x.name === "Gemini Plus" ? "Gemini" : x.name)}</h3><p>${esc(x.desc)}</p><div class="hb-foot">${x.ask ? `<span class="hb-price"><small>Price</small><b>On request</b></span>` : `<span class="hb-price"><small>From</small><b>${taka(lo(x))}</b></span>`}<span class="hb-plans">${x.packs ? x.packs.length : x.variants.length} plan<span class="hb-ty"> type</span>${(x.packs ? x.packs.length : x.variants.length) === 1 ? "" : "s"}</span><i class="hb-go" aria-hidden="true">→</i></div></a>`).join("")}</div></div></section>`).join("")}
${HUB18}</main>${foot}${script}<script src="/assets/js/services-hero.js?v=1" defer></script><script src="/assets/js/features/sale-banner.js?v=20270101s4" defer></script><script src="/assets/js/services-hub.js?v=20261222d" defer></script><script src="/assets/js/features/install-app.js?v=20261229i7" defer></script><script src="/assets/js/features/flash-slider.js?v=1" defer></script>${HUB18JS}</body></html>`;
}

const out = (f, t) => { const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, /\.html$/.test(f) ? require("./skiplink").apply(t) : t); };
// Display-only renames: visitors see the new name; the product key (cart, orders, renewals, data attributes, scripts) never changes.
//   "Gemini Plus" shows as "Gemini" (on its own page only); "Entertainment Combo" shows as "Entertainment Combo Student Pack" (on every page and the hub).
const renameText = (html, from, to) => html.split(/(<script[\s\S]*?<\/script>|<[^>]+>)/g).map(seg => {
  const re = new RegExp(from + "(?! Student Pack)", "g");
  if (seg.startsWith("<script")) return seg.replace(new RegExp('("(?:name|headline|description|text)":"[^"]*?)' + from + "(?! Student Pack)", "g"), "$1" + to);
  if (seg.startsWith("<")) return seg.replace(new RegExp('((?:aria-label|placeholder|alt|title|content)="[^"]*?)' + from + "(?! Student Pack)", "g"), "$1" + to);
  return seg.replace(re, to);
}).join("");
const showName = (html, isGemini) => renameText(isGemini ? renameText(html, "Gemini Plus", "Gemini") : html, "Entertainment Combo", "Entertainment Combo Student Pack");
pages.forEach(p => out(`services/${slug(p.name)}/index.html`, showName(servicePage(p), p.name === "Gemini Plus")));
out("services/index.html", showName(hubPage(), false));
const d = new Date().toISOString().slice(0, 10);
const urls = [["/", "1.0", "weekly"], ["/bn/", "0.8", "weekly"], ["/services/", "0.9", "weekly"], ["/explore/", "0.7", "daily"], ["/top-rated/", "0.6", "weekly"], ["/notices/", "0.6", "daily"], ["/about/", "0.5", "monthly"], ["/faq/", "0.6", "monthly"], ["/gift/", "0.6", "monthly"], ["/refund-policy/", "0.4", "monthly"], ["/terms/", "0.3", "monthly"], ["/privacy/", "0.3", "monthly"], ...open18.map(p => [`/services/${slug(p.name)}/`, "0.8", "weekly"])];
/* <lastmod> only moves when a page's real content changes: each page is hashed (styles, scripts and ?v= cache strings ignored)
   and the date is stored in scripts/data/sitemap-lastmod.json. A page seen for the first time starts from its last git commit date. */
const crypto = require("crypto"), { execSync } = require("child_process");
const LMF = path.join(__dirname, "data", "sitemap-lastmod.json");
let LM = {}; try { LM = JSON.parse(fs.readFileSync(LMF, "utf8")); } catch (e) {}
const fileOf = u => u === "/" ? "index.html" : u.slice(1) + "index.html";
const norm = t => t.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, "").replace(/\?v=[\w.-]+/g, "").replace(/\s+/g, " ");
const gitDay = f => { try { return execSync(`git log -1 --format=%cs -- "${f}"`, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch (e) { return ""; } };
const lastmod = u => {
  const f = fileOf(u); let t; try { t = read(f); } catch (e) { return d; }
  const h = crypto.createHash("md5").update(norm(t)).digest("hex").slice(0, 12), old = LM[u];
  if (!old) LM[u] = { h, d: gitDay(f) || d }; else if (old.h !== h) LM[u] = { h, d };
  return LM[u].d;
};
const ALT = { "/": "https://streamx.bd/", "/bn/": "https://streamx.bd/bn/" };
const alt = u => ALT[u] ? `<xhtml:link rel="alternate" hreflang="en" href="${SITE}/"/><xhtml:link rel="alternate" hreflang="bn" href="${SITE}/bn/"/>` + (u === "/" ? `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/"/>` : "") : "";
const entries = urls.map(([u, pr, cf]) => `<url><loc>${SITE}${u}</loc>${alt(u)}<lastmod>${lastmod(u)}</lastmod><changefreq>${cf}</changefreq><priority>${pr}</priority></url>`);
fs.writeFileSync(LMF, JSON.stringify(LM, null, 1) + "\n");
out("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`);
console.log("pages:", pages.length, "| OG list:", open18.map(p => slug(p.name)).join(","));
fs.writeFileSync(path.join(__dirname, "og-list.json"), JSON.stringify(open18.map(p => ({ slug: slug(p.name), name: ({ "Gemini Plus": "Gemini", "Entertainment Combo": "Entertainment Combo Student Pack" })[p.name] || p.name, from: lo(p), color: p.color, cat: p.cat, logo: LOGOS[LOGO_OF[p.name]] || null, img: !LOGOS[LOGO_OF[p.name]] && fs.existsSync(path.join(ROOT, "assets/img/logos", slug(p.name) + ".png")) ? slug(p.name) : undefined }))));
