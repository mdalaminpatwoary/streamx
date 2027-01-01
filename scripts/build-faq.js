/* Builds /faq/index.html (all questions, no JavaScript needed) from assets/js/data/faq.js. Run: node scripts/build-faq.js */
const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
const ALL = new Function(fs.readFileSync(path.join(root, "assets/js/data/faq.js"), "utf8") + "\nreturn FAQS;")();
const FAQS = ALL.filter((f) => !/[\u0980-\u09FF]/.test(f[0])); // the page is English only
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const bn = (s) => (/[\u0980-\u09FF]/.test(s) ? ' lang="bn"' : "");
const ref = fs.readFileSync(path.join(root, "refund-policy/index.html"), "utf8").split("\n");
const fontLine = ref.find((l) => l.includes('as="font"')) || "";
const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f[0], acceptedAnswer: { "@type": "Answer", text: f[1] } })) };
const isBn = (f) => /[\u0980-\u09FF]/.test(f[0]);
const cnt = { en: 0, bn: 0 };
const items = FAQS.map((f, k) => { const l = isBn(f) ? "bn" : "en"; const n = ++cnt[l]; return `<details class="fqx" data-l="${l}"${n === 1 && l === "en" ? " open" : ""}><summary><span class="n">${String(n).padStart(2, "0")}</span><span class="q"${bn(f[0])}>${esc(f[0])}</span><i aria-hidden="true"></i></summary><p${bn(f[1])}>${esc(f[1])}</p></details>`; }).join("\n");
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>FAQ – Orders, Payments, Delivery &amp; Refunds | StreamX</title>
<meta name="description" content="Answers about ordering, payment, delivery, accounts and refunds for StreamX digital subscriptions in Bangladesh.">
<link rel="canonical" href="https://streamx.bd/faq/">
<link rel="icon" href="/favicon.ico">
${fontLine}
<link rel="stylesheet" href="/assets/css/account.css?v=20270101c1">
<style>
.pv .lead{font-size:18px;color:#c5cce2;margin:6px 0 22px}
.fql{display:grid;gap:10px;margin:0 0 26px}
.fqx{border:1px solid var(--line);border-radius:16px;background:rgba(255,255,255,.03);transition:background .2s,border-color .2s}
.fqx[open]{background:linear-gradient(180deg,rgba(20,25,53,.8),rgba(12,15,32,.9));border-color:rgba(237,49,36,.45)}
.fqx summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:auto 1fr auto;gap:14px;align-items:center;padding:16px 18px}
.fqx summary::-webkit-details-marker{display:none}
.fqx .n{color:var(--mut);font-size:13px;font-weight:700}.fqx .q{color:#fff;font-weight:700;font-size:16.5px;line-height:1.4}
.fqx i{width:30px;height:30px;border-radius:50%;border:1px solid var(--line);position:relative}
.fqx i::before,.fqx i::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:2px;margin:-1px 0 0 -6px;background:#ff5b4d;border-radius:2px;transition:transform .2s}
.fqx i::after{transform:rotate(90deg)}.fqx[open] i::after{transform:rotate(0)}
.fqx p{margin:0;padding:0 18px 18px 50px;color:#c5cce2;line-height:1.75;font-size:15.5px}
.ct{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0}.ct a{text-decoration:none!important}
@media(max-width:520px){.fqx p{padding-left:18px}.fqx .q{font-size:15.5px}}
</style>
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:site_name" content="StreamX"><meta property="og:locale" content="en_BD"><meta property="og:url" content="https://streamx.bd/faq/"><meta property="og:title" content="FAQ – Orders, Payments, Delivery &amp; Refunds | StreamX"><meta property="og:description" content="Answers about ordering, payment, delivery, accounts and refunds."><meta property="og:image" content="https://streamx.bd/assets/img/og/home.jpg"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="FAQ – Orders, Payments, Delivery &amp; Refunds | StreamX"><meta name="twitter:description" content="Answers about ordering, payment, delivery, accounts and refunds."><meta name="twitter:image" content="https://streamx.bd/assets/img/og/home.jpg">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<div class="ac-top"><a href="/"><img src="/assets/img/brand/logo-144.webp" alt="StreamX" width="40" height="40"></a><a class="back" href="/">← Visit StreamX</a></div>
<main class="ac-wrap pv" style="width:min(820px,100% - 32px)">
  <div class="ac-eyebrow">Help</div>
  <h1>Frequently asked questions</h1>
  <p class="lead">${cnt.en} answers about ordering, payment, delivery and your account. Still stuck? Message us and a real person will reply.</p>
  <div class="fql">
${items}
  </div>
  <div class="ct"><a class="ac-btn" href="https://wa.me/8801312850241?text=Hi%20StreamX!%20I%20have%20a%20question." target="_blank" rel="noopener">Ask on WhatsApp</a><a class="ac-btn ac-ghost" href="/refund-policy/">Refund policy</a></div>
  <p style="margin-top:30px;font-size:14px">See also: <a href="/terms/">Terms &amp; Conditions</a> · <a href="/privacy/">Privacy Policy</a> · <a href="/about/">About us</a></p>
</main>
</body>
</html>
`;
fs.mkdirSync(path.join(root, "faq"), { recursive: true });
fs.writeFileSync(path.join(root, "faq/index.html"), require("./skiplink").apply(html));
console.log("faq/index.html:", FAQS.length, "questions");
