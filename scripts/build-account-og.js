/* Share image for the /account page (assets/img/og/account.jpg): StreamX logo + payment methods.
   Run:  node scripts/build-pay-og.js   (needs Playwright) */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright");
const ROOT = path.join(__dirname, "..");
const b64 = (rel, mime) => `data:${mime};base64,` + fs.readFileSync(path.join(ROOT, rel)).toString("base64");
const logo = b64("assets/img/brand/logo.png", "image/png");
const chips = ["See your subscriptions","Expiry dates","Renew in one tap"].map(t => `<span class="c">${t}</span>`).join("");
const html = `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;font-family:Manrope,Inter,Arial,sans-serif;color:#fff;background:#0a0d1a;position:relative;overflow:hidden}
.bg{position:absolute;inset:0;background:radial-gradient(700px 420px at 82% 28%,#ed312466,transparent 70%),radial-gradient(800px 500px at 0% 0%,#4f6bff33,transparent 70%)}
.grid{position:absolute;inset:0;background-image:linear-gradient(#ffffff0d 1px,transparent 1px),linear-gradient(90deg,#ffffff0d 1px,transparent 1px);background-size:50px 50px}
.in{position:absolute;inset:0;padding:56px 72px;display:flex;flex-direction:column;justify-content:space-between}
.top{display:flex;align-items:center;gap:16px;font-weight:800;font-size:28px}.top img{width:56px;height:56px;border-radius:14px}
h1{font-size:76px;line-height:1.02;letter-spacing:-3px;font-weight:800}h1 span{color:#ed3124}
p{margin-top:14px;font-size:30px;color:#c4cbe3;font-weight:600}
.c{padding:12px 24px;border-radius:99px;font-size:25px;font-weight:700;color:#e6e9f5;background:#ffffff12;border:1px solid #ffffff22}.row{display:flex;gap:14px;align-items:center;margin-top:34px}.t{height:64px;display:flex;align-items:center}.t img{height:64px;width:auto;filter:drop-shadow(0 6px 18px #000a)}.t.w{display:flex;align-items:center;gap:12px}.t.w img{height:52px}.t.w svg{height:44px;width:44px}.t.w b{font-size:25px;letter-spacing:.5px;font-weight:800;color:#fff}
.bot{display:flex;justify-content:space-between;align-items:center;font-size:26px;color:#98a1bc;font-weight:600}
.pill{padding:12px 26px;border-radius:99px;background:linear-gradient(90deg,#ed3124,#ff4f3f);color:#fff;font-weight:800}
</style><div class="bg"></div><div class="grid"></div><div class="in">
<div class="top"><img src="${logo}">StreamX</div>
<div><h1>Your StreamX<br><span>Account</span></h1><p>Sign in with just your email</p><div class="row">${chips}</div></div>
<div class="bot"><span>streamx.bd/account</span><span class="pill">Free · No password needed</span></div></div>`;
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await pg.setContent(html); await pg.waitForTimeout(600);
  await pg.screenshot({ path: path.join(ROOT, "assets/img/og/account.jpg"), type: "jpeg", quality: 86 });
  await b.close(); console.log("assets/img/og/account.jpg");
})();
