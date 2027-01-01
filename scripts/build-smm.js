/* Social media growth services -> the blocks between the SMM markers in assets/js/data/catalog.js.
   Source: scripts/data/smm-services.json (snapshot of the supplier's price list: every service with its category and description)
   and scripts/data/smm-curated.json (hand-picked "Popular" services with their own names).
   Price of a pack = supplier rate (USD per 1,000) x quantity / 1000 x USD_BDT x MARKUP, rounded up.
   Change USD_BDT or MARKUP below and run:  node scripts/build-smm.js   (then node scripts/build-services.js; keep sitemap.xml as is) */
const fs = require("fs"), path = require("path");
const USD_BDT = 130, MARKUP = 1.25, MIN_PRICE = 30;       // dollar rate, our profit (25%), cheapest pack we sell (BDT)
const LADDER = [100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000];
const ROOT = path.join(__dirname, ".."), CAT = path.join(ROOT, "assets/js/data/catalog.js");
const ALL = JSON.parse(fs.readFileSync(path.join(__dirname, "data/smm-services.json"), "utf8"));
const CUR = JSON.parse(fs.readFileSync(path.join(__dirname, "data/smm-curated.json"), "utf8"));   // id -> [name, badge, unit, line]

/* one page per platform */
const PLAT = {
  facebook: ["Facebook Services", "Facebook", "#1877f2", "Facebook profiles, pages, groups and videos: followers, likes, reactions, views, shares, comments and more"],
  instagram: ["Instagram Services", "Social Media", "#e1306c", "Instagram: followers, likes, video views, saves and comments"],
  tiktok: ["TikTok Services", "Social Media", "#fe2c55", "TikTok: followers, likes, views, shares, comments and live viewers"],
  youtube: ["YouTube Services", "Social Media", "#ff0000", "YouTube: subscribers, views, likes, shares, comments and live viewers"],
  telegram: ["Telegram Services", "Social Media", "#26a5e4", "Telegram: members, views, reactions and more"],
  twitter: ["Twitter Services", "Social Media", "#1d9bf0", "Twitter / X: followers, likes, retweets and views"],
  linkedin: ["LinkedIn Services", "Social Media", "#0a66c2", "LinkedIn: followers, likes and more"],
  spotify: ["Spotify Services", "Social Media", "#1db954", "Spotify: plays, followers and more"],
  discord: ["Discord Services", "Social Media", "#5865f2", "Discord: members and more"],
  kick: ["Kick Services", "Social Media", "#53fc18", "Kick: followers and live viewers"],
  pinterest: ["Pinterest Services", "Social Media", "#e60023", "Pinterest: followers, saves and more"],
  soundcloud: ["SoundCloud Services", "Social Media", "#ff5500", "SoundCloud: plays, likes and followers"],
  shopee: ["Shopee Services", "Social Media", "#ee4d2d", "Shopee: followers and more"],
  more: ["More Growth Services", "Social Media", "#ed3124", "BlueSky, Lemon8, Apple Music plays and website traffic"]
};
const platOf = o => {
  const t = (o.cat + " " + o.name).replace(/[^A-Za-z0-9 ]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const c = o.cat.replace(/[^A-Za-z0-9 ]/g, " ").trim().toLowerCase();
  for (const k of ["facebook", "instagram", "tiktok", "youtube", "telegram", "twitter", "linkedin", "spotify", "discord", "kick", "pinterest", "soundcloud", "shopee"]) if (c.startsWith(k)) return k;
  if (/^(blue ?sky|lemon|apple music|website traffic)/.test(c)) return "more";
  for (const k of ["facebook", "instagram", "tiktok", "youtube", "telegram", "twitter", "linkedin", "spotify", "discord", "kick", "pinterest", "soundcloud", "shopee"]) if (t.includes(k)) return k;
  return "more";
};
const EMO = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D\u20E3\u{1F170}-\u{1F189}]/gu;
const PFX = /^(facebook|instagram|youtube|tiktok|telegram|twitter|linkedin|spotify|discord|kick|pinterest|soundcloud|shopee|blue ?sky|x)\b[\s\-\u2013:]*/i;
const FIX = [[/\s*·?\s*Cancel (Button )?(Enable|Enabled|Working)\b/gi, ""], [/Cheapset/g, "Cheapest"], [/Monetaizable/gi, "Monetizable"], [/Nondropt/gi, "Non-drop"], [/Recomended/g, "Recommended"], [/Oder\b/g, "Order"]];
const tidy = (s, strip) => { let t = FIX.reduce((x, [r, b]) => x.replace(r, b), s).replace(EMO, "").replace(/\s*\|\s*/g, " · ").replace(/\s{2,}/g, " ").trim(); if (strip) t = t.replace(PFX, ""); return t.replace(/(\s*·\s*){2,}/g, " · ").replace(/^[\s·\-\u2013]+|[\s·\-\u2013:]+$/g, "").replace(/\s{2,}/g, " "); };
const UNITS = [[/comment like/i, "likes"], [/subscri/i, "subscribers"], [/follow/i, "followers"], [/member/i, "members"], [/react/i, "reactions"], [/comment/i, "comments"], [/share/i, "shares"], [/repost|retweet/i, "reposts"], [/save/i, "saves"], [/like/i, "likes"], [/live ?stream|viewer/i, "viewers"], [/view|watch/i, "views"], [/vote|poll/i, "votes"], [/star/i, "stars"], [/play|listen/i, "plays"], [/traffic|visit/i, "visitors"], [/review/i, "reviews"], [/impression|reach/i, "impressions"], [/subscribe/i, "subscribers"]];
const unitOf = o => { const t = o.name + " " + o.cat; const u = UNITS.find(([r]) => r.test(t)); return u ? u[1] : "units"; };
const tagOf = o => {
  const n = o.name, m = n.match(/(\d+)\s*D(?:ays?)?\s*refill/i);
  if (m) return m[1] + "-day refill";
  if (/lifetime refill|lifetime guarantee|lifetime/i.test(n)) return "Lifetime";
  if (/no refill|nondrop|non drop|non-drop/i.test(n)) return /no refill/i.test(n) ? "No refill" : "Non-drop";
  if (/instant/i.test(n)) return "Instant";
  return "";
};
/* ---- description -> feature lines + notes ---- */
const BUL = /^[\s\u{1F518}♻✔✘\u{1F3F7}\u{1F517}\u{1F6D1}⚠️➤●•\u{1F525}✅❌~*]+/u;
const BN = [["দ্বিতীয়", "Order the full quantity you need on one link at once so it finishes fast. A second order on the same link takes much longer to complete."],
  ["দুই তিন রকমের রিয়েকশন", "If you need two or three different reactions on the same link, finish one order first, then place the next one separately."],
  ["একই সময়ে একের অধিক", "Ordering more than one reaction on the same link at the same time marks the order complete, with no refund."]];
const clean = (d, name) => {
  const raw = d.replace(/\r/g, "").split("\n").map(x => x.trim()).filter(Boolean), f = [], notes = [];
  const lines = [];
  for (let i = 0; i < raw.length; i++) {                      // "Example Link -" followed by a URL line
    if (/[-:~]$/.test(raw[i]) && /^https?:\/\//.test(raw[i + 1] || "")) { lines.push(raw[i].replace(/[-:~]+$/, "").trim() + ": " + raw[i + 1]); i++; } else lines.push(raw[i]);
  }
  for (const l of lines) {
    if (/^(🏷\s*)?(Others|Service Details|Description|Create Order)$/i.test(l.replace(BUL, "").trim()) || /^[♻🏷\s]*(service details|others)$/i.test(l.replace(BUL, "").trim()) || /^Create Order$/i.test(l)) continue;
    const bn = BN.find(([k]) => l.includes(k)); if (bn) { notes.push(bn[1]); continue; }
    const neg = /^[✘❌\u{1F6D1}⚠]/u.test(l) || /^(warning|do not|no support)/i.test(l.replace(BUL, "")), t = l.replace(BUL, "").replace(/\s+/g, " ").trim();
    if (!t || /nowon\.tools|add the bot/i.test(t) || /^working$/i.test(t) || /cancel (button|enable)/i.test(t) || /^cancel\b/i.test(t)) continue;
    if (/^(warning|notes?):?\s*[~-]*$/i.test(t)) continue;
    const kv = t.replace(/^[-\u2013\u2022\s]+/, "");
    if (/^[^:]{2,26}:\s*\S/.test(kv) && !neg && !/^\d/.test(kv) && !/^(note|warning|please)/i.test(kv)) f.push(kv.replace(/\s*:\s*/, ": "));
    else if (/^[✔]/u.test(l)) f.push(t);
    else if (/^[\u{1F518}]/u.test(l.trim()) && !neg) f.push(t);
    else notes.push(t.replace(/^[-\u2013\u2022\s]+/, "").replace(/^Warning:?\s*/i, "Warning: "));
  }
  if (f.length < 3) {                                         // thin description: add the details that are in the service name
    const seg = name.split("|").slice(1).map(x => x.replace(/\s+/g, " ").trim()).filter(x => x && !/cancel|^working$/i.test(x));
    if (seg.length) f.unshift("Details: " + seg.join(" · "));
  }
  const fix = x => x.replace(/Recomended/g, "Recommended");
  return { f: f.slice(0, 12).map(fix), notes: notes.slice(0, 6).map(fix) };
};


const ceilPrice = x => (x < 100 ? Math.ceil(x) : Math.ceil(x / 5) * 5);
const price = (rate, q) => ceilPrice(rate * (q / 1000) * USD_BDT * MARKUP);
const packs = s => {
  const mx = Math.max(s.max, s.min);
  if (s.min >= mx) return [[s.min, price(s.rate, s.min)]];          // fixed package
  const ok = LADDER.filter(q => q >= s.min && q <= mx);
  if (!ok.length) return [[s.min, price(s.rate, s.min)]];
  let i = ok.findIndex(q => price(s.rate, q) >= MIN_PRICE); if (i < 0) i = ok.length - 1;
  return ok.slice(i, i + 4).map(q => [q, price(s.rate, q)]);
};
const J = JSON.stringify;
const lead = ["No password needed, we only need your public link", "After you pay, send your link on WhatsApp and we start the order"];
const SD = {}, SDK = {};
const sd = (f, notes) => { const key = J([f, notes]); if (!(key in SDK)) { SDK[key] = "d" + Object.keys(SDK).length.toString(36); SD[SDK[key]] = [f, notes]; } return SDK[key]; };

const byPlat = {};
for (const o of ALL) (byPlat[platOf(o)] = byPlat[platOf(o)] || []).push(o);
const out = ["/*SMM:START generated by scripts/build-smm.js (USD " + USD_BDT + " BDT, +" + Math.round((MARKUP - 1) * 100) + "% profit). Do not edit by hand.*/"];
const report = []; let total = 0;
const HIDE = new Set(["more"]);   // platforms kept out of the shop (More Growth Services was removed from the site)
for (const [k, [name, cat, color, what]] of Object.entries(PLAT)) {
  if (HIDE.has(k)) continue;
  const list = byPlat[k] || []; if (!list.length) continue;
  const used = new Set(), vs = [];
  for (const o of list) {
    const cu = CUR[o.id], c = clean(o.desc, o.name), pk = /60K Minutes/i.test(o.name) ? [[60000, price(o.rate, o.min)]] : packs(o);
    let n = cu ? cu[0] : tidy(o.name, true) || ("Service " + o.id); if (n.length > 120) n = n.slice(0, 117) + "...";
    if (used.has(n)) n += " · #" + o.id; used.add(n);
    const unit = /60K Minutes/i.test(o.name) ? "package" : cu ? cu[2] : unitOf(o), cl = tidy(o.cat, true) || tidy(o.cat, false);
    const f = c.f.length ? c.f : lead, notes = c.f.length ? lead.concat(c.notes) : c.notes;
    vs.push(` SMM(${J(n)},${J(cu ? cu[1] : tagOf(o))},${J(cu ? cu[3] : cl)},${J(unit)},${J(sd(f, notes))},${J(pk)},${J(cl)},${cu ? 1 : 0})`);
    total++; report.push([name.replace(" Services", ""), n, o.id, o.rate, pk.map(([q, p]) => q + "=৳" + p).join("  ")]);
  }
  out.push(`["${name}",${J(cat)},${J(color)},${J("Grow your " + what + ". Pick a pack, pay, then send us your link on WhatsApp.")},[\n${vs.join(",\n")}]],`);
}
out.push("/*SMM:END*/");
let src = fs.readFileSync(CAT, "utf8");
let a = src.indexOf("/*SMM:START"), b = src.indexOf("/*SMM:END*/");
if (a < 0 || b < 0) throw new Error("SMM markers not found in catalog.js");
src = src.slice(0, a) + out.join("\n") + src.slice(b + "/*SMM:END*/".length);
const dd = "/*SMMD:START*/\nconst SD=" + J(SD) + ";\n/*SMMD:END*/";
a = src.indexOf("/*SMMD:START*/"); b = src.indexOf("/*SMMD:END*/");
if (a < 0 || b < 0) throw new Error("SMMD markers not found in catalog.js");
src = src.slice(0, a) + dd + src.slice(b + "/*SMMD:END*/".length);
fs.writeFileSync(CAT, src);
if (process.argv[2] === "-v") console.log(report.map(r => r.join(" | ")).join("\n"));
console.log(total + " services, " + Object.keys(SD).length + " unique descriptions");
