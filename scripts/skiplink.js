/* Adds a "Skip to content" link (first thing a keyboard or screen-reader user reaches) and an id on <main>. Safe to run twice. Used by the page generators and by `node scripts/skiplink.js` for the hand-written pages. */
const STYLE = "<style>.sx-skip{position:absolute;left:12px;top:-60px;z-index:100000;padding:10px 16px;border-radius:10px;background:#fff;color:#0e1129;font:700 14px/1.2 system-ui,sans-serif;text-decoration:none;transition:top .15s}.sx-skip:focus{top:12px;outline:3px solid #ed3124;outline-offset:2px}</style>";
function apply(html) {
  if (html.includes("sx-skip") || !/<main[\s>]/.test(html) || !/<body[^>]*>/.test(html)) return html;
  html = html.replace(/<main(?![^>]*\sid=)([\s>])/, '<main id="main"$1');
  const m = html.match(/<main[^>]*\sid="([^"]+)"/), id = m ? m[1] : "main";
  return html.replace(/<body[^>]*>/, (b) => b + STYLE + '<a class="sx-skip" href="#' + id + '">Skip to content</a>');
}
module.exports = { apply };
if (require.main === module) {
  const fs = require("fs"), path = require("path"); let n = 0;
  (function walk(d) { for (const f of fs.readdirSync(d)) { if (/^(node_modules|\.git|admin)$/.test(f)) continue; const p = path.join(d, f), s = fs.statSync(p); if (s.isDirectory()) walk(p); else if (/\.html$/.test(f)) { const t = fs.readFileSync(p, "utf8"), u = apply(t); if (u !== t) { fs.writeFileSync(p, u); n++; } } } })(path.join(__dirname, ".."));
  console.log("skip link added to", n, "pages");
}
