// Bundles the six account-page stylesheets (in cascade order) into one minified file: one request, ~30% fewer bytes.
//   NODE_PATH=/path/to/node_modules node scripts/build-account-css.js
// Edit the source files as usual, run this, commit the output. The ?v= on account/index.html is updated automatically.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const root = path.join(__dirname, "..");
const LIST = ["account", "title-sheet", "account-v2", "checkout-modal", "account-v3", "account-v4"]; // order = cascade
let esb = null; try { esb = require("esbuild"); } catch (e) { console.error("esbuild not found (set NODE_PATH)"); process.exit(1); }
let out = LIST.map((f) => "/* " + f + " */\n" + fs.readFileSync(path.join(root, "assets/css", f + ".css"), "utf8").trim() + "\n").join("\n");
out = esb.transformSync(out, { loader: "css", minify: true }).code;
fs.writeFileSync(path.join(root, "assets/css/account-bundle.css"), out);
const v = crypto.createHash("md5").update(out).digest("hex").slice(0, 8);
const f = path.join(root, "account/index.html");
let h = fs.readFileSync(f, "utf8");
const links = LIST.map((n) => new RegExp('<link rel="stylesheet" href="/assets/css/' + n + '\\.css\\?v=[^"]*">\\s*', "g"));
if (!/account-bundle\.css/.test(h)) {
  let first = true;
  links.forEach((re) => { h = h.replace(re, () => { if (first) { first = false; return '<link rel="stylesheet" href="/assets/css/account-bundle.css?v=' + v + '">\n'; } return ""; }); });
} else h = h.replace(/account-bundle\.css\?v=\w+/, "account-bundle.css?v=" + v);
fs.writeFileSync(f, h);
console.log("account-bundle.css", out.length, "bytes, v", v);
