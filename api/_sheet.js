/* Sends every subscription (hand-added and paid online) to the Google Sheet: the "Active Users" tab, the Customers tab and, for hand-added ones, the "Manual sales" tab.
   Needs env SHEETS_WEBHOOK_URL (the Apps Script web app URL) and SHEETS_WEBHOOK_SECRET. Without them it quietly does nothing.
   A second, optional sheet ("Track Accounts", Netflix tab) gets the Netflix rows with the account email and profile name, so each Netflix account shows its 10 profile slots.
   It needs TRACK_SHEET_WEBHOOK_URL and TRACK_SHEET_WEBHOOK_SECRET. Deleting a user in the admin panel clears that slot there and keeps the account email. Passwords, PINs and codes are never sent.
   Only plain purchase details are sent: never login details, passwords, PINs or gift card codes. */
const db = require("./_db");
const cred = require("./_cred");

const FIELDS = ["id", "created_at", "name", "email", "phone", "service", "plan", "months", "start_date", "end_date", "price", "pay_method", "txn_id", "channel", "notes", "source", "order_ref", "manual_id"];
/* A value that starts with = + - or @ would be read by Google Sheets as a formula (for example +44 phone numbers), so it is stored as plain text. */
const safe = (v) => (typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v);
/* One phone format in the sheet: +<country code><number>, so the same number is never listed twice in different spellings (01…, 880…, +880 1…). */
const intl = (v) => {
  const s = String(v == null ? "" : v).trim();
  if (!s) return "";
  const d = s.replace(/[^\d+]/g, "");
  if (/^\+\d{8,15}$/.test(d)) return d;
  const n = d.replace(/\+/g, "");
  if (/^00\d{8,15}$/.test(n)) return "+" + n.slice(2);
  if (/^0\d{10}$/.test(n)) return "+88" + n;
  if (/^880\d{10}$/.test(n)) return "+" + n;
  return s;
};
/* Sold to a reseller: the SOURCE column says "Reseller · <name>" (instead of Website / WhatsApp), so reseller sales are easy to filter in every tab. */
const chanOf = (r) => (r.reseller_email ? "Reseller" + (r.reseller_name ? " \u00b7 " + String(r.reseller_name).trim().slice(0, 40) : "") : r.channel);
const slim = (r) => { const o = {}; FIELDS.forEach((k) => { const val = k === "channel" ? chanOf(r) : r[k]; o[k] = val == null ? "" : safe(k === "phone" ? intl(val) : val); }); return o; };
const enabled = () => !!process.env.SHEETS_WEBHOOK_URL;
const trackOn = () => !!process.env.TRACK_SHEET_WEBHOOK_URL;

/* Netflix profile slots in the Track Accounts sheet: each account has 1 Signature, 3 Private and 6 Shared profiles.
   Entertainment Combo packs 1, 2 and 4 use a Shared, Private and Signature Netflix profile. Other plans (for example Single Slot) are not tracked there. */
/* Services with their own one-customer-per-row tab in Track Accounts (tab name = service name). */
const GEN_TABS = ["YouTube Premium","Apple Music","Paramount+","Hulu","JioHotstar","ZEE5","SonyLIV","Apple TV+","Chorki","IPTV","Audible","Claude","Gemini Plus","Canva","Zoom Pro","Adobe Express","Adobe Lightroom","Microsoft 365","Google One","CapCut","Grammarly","Gamma AI","Quetext","Truecaller","Udemy","Coursera","LinkedIn Premium","Scribd","Skillshare","Blinkist","Save My Exams","Duolingo","NordVPN","Surfshark","ExpressVPN","Tinder Platinum","Brazzers","Ullu","ALTT","Atrangii","FapHouse"];
const GEN = {}; GEN_TABS.forEach((n) => { GEN[n.toLowerCase()] = n; });
const COMBO_TYPE = { 1: "Shared", 2: "Private", 4: "Signature" };
/* The device names only (up to 3), e.g. "Redmi - Android phone · Samsung - Smart TV". */
function devicesText(d) {
  if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = null; } }
  const items = d && Array.isArray(d.items) ? d.items : [];
  return items.slice(0, 3).map((x) => safe(String((x && x.name) || "").trim())).filter(Boolean).join(" · ");
}

/* A phone number without the country code, e.g. "+8801731881393" -> "01731881393". */
function localNo(p) {
  let d = String(p || "").replace(/\D/g, "");
  if (!d) return "";
  if (/^880/.test(d) && d.length > 10) d = d.slice(3);
  return d.startsWith("0") ? d : "0" + d;
}

function trackRow(r) {
  const svc = String(r.service || "").trim().toLowerCase(), plan = String(r.plan || "").trim().toLowerCase();
  let type = "", label = "", tab = "Netflix";
  if (svc === "netflix") {
    if (/signature/.test(plan)) { type = "Signature"; label = "Netflix Signature"; }
    else if (/private/.test(plan)) { type = "Private"; label = "Netflix Private"; }
    else if (/share/.test(plan)) { type = "Shared"; label = "Netflix Shared"; }
    else if (/single/.test(plan)) { tab = "Netflix Single Slot"; type = "Single Slot"; label = "Netflix Single Slot"; }
  } else if (svc === "amazon prime video") {
    tab = "Amazon Prime Video"; type = "Private"; label = "Prime Video";   // the PLAN SOLD dropdown in the sheet lists "Prime Video"; one profile type; Prime accounts have 6 profiles
  } else if (svc === "crunchyroll") {
    tab = "Crunchyroll"; type = "Private"; label = "Crunchyroll";   // one profile type; a Crunchyroll account has 5 profiles
  } else if (svc === "hoichoi") {
    tab = "Hoichoi"; type = "Private"; label = "Hoichoi";   // one profile type; a Hoichoi account has 3 profiles
  } else if (svc === "spotify") {
    tab = "Spotify"; type = "Private"; label = "Spotify";   // one profile type; a Spotify family account has 6 slots
  } else if (svc === "chatgpt") {
    if (!/share/.test(plan)) return null;   // only the shared plans sit on a StreamX account; a personal account is the customer's own
    tab = "ChatGPT"; type = "Private"; label = /non-?renew|ready-?made/.test(plan) ? "ChatGPT Non-renewable" : "ChatGPT Renewable";   // a ChatGPT account has 12 users; labels match the PLAN SOLD dropdown
  } else if (svc === "hbo max") {
    tab = "HBO Max"; type = /private/.test(plan) ? "Private" : "Shared"; label = "HBO Max " + type;   // like Netflix: profile name, PIN and device; an HBO Max account has 10 slots (1-4 Private, 5-10 Shared in the sheet)
  } else if (svc === "disney+") {
    tab = "Disney+"; type = /private/.test(plan) ? "Private" : "Shared"; label = "Disney+ " + type;   // a Disney+ account has 10 profiles (slots 1-6 Private, 7-10 Shared in the sheet)
  } else if (svc === "entertainment combo") {
    const m = /pack\s*(\d)/.exec(plan);
    if (m && /prime/.test(plan)) { tab = "Amazon Prime Video"; type = "Private"; label = "Entertainment Combo " + m[1]; }   // the combo's Prime Video account
    else if (m && m[1] === "3") { tab = "Netflix Single Slot"; type = "Single Slot"; label = "Entertainment Combo 3"; }   // pack 3 has a single-slot Netflix profile
    else if (m && COMBO_TYPE[m[1]]) { type = COMBO_TYPE[m[1]]; label = "Entertainment Combo " + m[1]; }                  // the combo's Netflix account
  }
  else if (GEN[svc]) { tab = GEN[svc]; type = "Standard"; label = svc === "canva" ? "Personal Mail" : String(r.plan || "").trim() || tab; }   // one row per customer; the account email falls back to the customer's own mail
  if (!type) return null;
  const v = (k) => (r[k] == null ? "" : safe(r[k]));
  return { id: r.id, first_slot: !!r.first_slot, tab, type, plan: label, name: v("name"), phone: safe(intl(r.phone)), email: v("email"), acct_email: svc === "hoichoi" ? safe(r.acct_email || localNo(r.acct_phone) || "") : svc === "spotify" && r.first_slot ? safe(r.acct_email || r.acct_family || "") : svc === "spotify" && r.acct_mode === "own" ? safe(r.acct_family || "") : svc === "canva" && r.acct_family ? safe(r.acct_family) : GEN[svc] ? safe(r.acct_email || r.email || "sub" + r.id) : v("acct_email"),   // Spotify: in "Customer mail/number" mode the Family mail typed in the admin is the account mail in the sheet, and the Activated on value gets its own column
    acct_profile: v("acct_profile"), activated_on: svc === "spotify" && r.first_slot ? "" : svc === "spotify" && r.acct_mode === "own" ? safe(r.acct_email || intl(r.acct_phone) || r.email || "") : svc === "canva" ? safe(r.acct_email || intl(r.acct_phone) || r.email || "") : "", pin: safe(String(cred.dec(r.acct_pin) || "")), start_date: v("start_date"), end_date: v("end_date"), channel: r.reseller_email ? safe(chanOf(r)) : v("channel"), devices: devicesText(r.acct_devices), supplier: (svc === "jiohotstar" || (svc === "spotify" && r.acct_mode === "own")) && r.supplier !== undefined ? v("supplier") : undefined };
}

/* Returns "" when the sheet accepted the data, otherwise a short reason. */
async function post(payload, track) {
  const url = track ? process.env.TRACK_SHEET_WEBHOOK_URL : process.env.SHEETS_WEBHOOK_URL;
  const secret = (track ? process.env.TRACK_SHEET_WEBHOOK_SECRET : process.env.SHEETS_WEBHOOK_SECRET) || "";
  if (!url) return "not set up";
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), track ? 40000 : 9000);   // the Track Accounts script can take 20 s when several calls queue on its lock
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ secret }, payload)), redirect: "follow", signal: ctl.signal });
    const txt = await r.text();
    let j = null; try { j = JSON.parse(txt); } catch (e) { /* not JSON */ }
    if (r.ok && j && j.ok) return "";
    const why = j && j.error ? "the script said: " + j.error : "HTTP " + r.status + (/<title>([^<]{1,60})/i.exec(txt) ? " (" + /<title>([^<]{1,60})/i.exec(txt)[1] + ")" : "");
    console.error("sheet sync failed", why);
    return why;
  } catch (e) { const why = String(e && e.message || "unknown error").slice(0, 80); console.error("sheet sync failed", why); return why; }
  finally { clearTimeout(t); }
}

/* A renewal bought while the plan is still running is a second subscription for the same customer, account and profile.
   In Track Accounts it must not take a second slot (a Netflix account has only a few Private slots): the first row stays and shows the last end date.
   Returns { id: { cont: true, root: id } } for the extra rows and { id: { end: "YYYY-MM-DD" } } for the row that carries the whole stretch. */
async function chainInfo(rows) {
  const info = {}, keyOf = (x) => [x.email, x.service, String(x.plan || "").split("\u00b7")[0].trim(), x.acct_email, x.acct_profile].map((v) => String(v || "").trim().toLowerCase()).join("|");
  const prof = (x) => x.acct_profile || /single/i.test(String(x.plan || "")) || (/entertainment combo/i.test(String(x.service || "")) && /pack\s*3/i.test(String(x.plan || "")) && /netflix/i.test(String(x.plan || "")));   // a Single Slot has no profile name, but its renewals must still share the first row
  const mine = (rows || []).filter((r) => r && r.email && r.acct_email && prof(r));
  const emails = [...new Set(mine.map((r) => String(r.email).trim().toLowerCase()))];
  if (!emails.length) return info;
  let all = [];
  try {
    for (let i = 0; i < emails.length; i += 40) all = all.concat((await db.rest("GET", `subscriptions?email=in.(${emails.slice(i, i + 40).map((e) => '"' + e.replace(/["\\]/g, "") + '"').join(",")})&select=id,email,service,plan,start_date,end_date,acct_email,acct_profile&limit=2000`)) || []);
  } catch (e) { return info; }   // cannot look up the other rows: behave as before (one row per subscription)
  const groups = {};
  all.filter((x) => x.acct_email && prof(x) && x.start_date && x.end_date).forEach((x) => { (groups[keyOf(x)] = groups[keyOf(x)] || []).push(x); });
  Object.keys(groups).forEach((k) => {
    const g = groups[k].sort((a, b) => (a.start_date < b.start_date ? -1 : a.start_date > b.start_date ? 1 : a.id - b.id));
    let root = null, end = "";
    const close = (r, e, n) => { if (r && n > 1) info[r.id] = { end: e }; };
    let n = 0;
    g.forEach((x) => {
      if (root && x.start_date <= end) { info[x.id] = { cont: true, root: root.id }; if (x.end_date > end) end = x.end_date; n++; }
      else { close(root, end, n); root = x; end = x.end_date; n = 1; }
    });
    close(root, end, n);
  });
  return info;
}

/* Re-reads the saved row (so price and payment details are included) and sends it. */
/* The customer's WhatsApp name (profiles.wa_name) for a set of subscription rows, keyed by email. Empty when the column is not added yet. */
async function waNames(rows) {
  const out = {};
  try {
    const ems = [...new Set((rows || []).map((r) => r && r.email).filter(Boolean))].slice(0, 200);
    if (ems.length) for (const p of (await db.rest("GET", `profiles?select=email,wa_name&email=in.(${ems.map((e) => db.q(e)).join(",")})`)) || []) if (p.wa_name) out[p.email] = p.wa_name;
  } catch (e) { /* wa_name column not added yet */ }
  return out;
}
/* The customer's own profile (name, mobile, WhatsApp name), keyed by email: used when the purchase row has no mobile or name of its own. */
async function profs(rows) {
  const out = {}, ems = [...new Set((rows || []).map((r) => r && r.email).filter(Boolean))].slice(0, 200);
  if (!ems.length) return out;
  const inq = `email=in.(${ems.map((e) => db.q(e)).join(",")})`;
  let list = [];
  try { list = (await db.rest("GET", `profiles?select=email,name,phone,wa_name&${inq}`)) || []; }
  catch (e) { try { list = (await db.rest("GET", `profiles?select=email,name,phone&${inq}`)) || []; } catch (e2) { list = []; } }
  list.forEach((p) => { out[p.email] = p; });
  return out;
}
const withProfile = (r, p) => (p ? Object.assign({}, r, { phone: r.phone || p.phone || "", name: r.name || p.name || "", reseller_name: r.reseller_email ? p.name || "" : "" }) : r);
async function syncSub(id) {
  if ((!enabled() && !trackOn()) || !(id > 0)) return false;
  try {
    let r = ((await db.rest("GET", `subscriptions?id=eq.${id}&select=*`)) || [])[0];
    if (!r) return false;
    const pf = (await profs([r]))[r.email]; r = withProfile(r, pf);
    const jobs = [];
    if (enabled()) jobs.push(post({ event: "upsert", rows: [slim(r)] }));
    let ci = null;
    if (trackOn()) {
      const t = trackRow(r); ci = t ? (await chainInfo([r]))[r.id] : null;
      if (t && !(ci && ci.cont)) { t.wa_name = safe((pf && pf.wa_name) || ""); if (ci && ci.end) t.end_date = ci.end; }
      jobs.push(post(t && !(ci && ci.cont) ? { event: "upsert", sheet: t.tab, rows: [t] } : { event: "delete", ids: [id] }, true));
    }
    const ok = (await Promise.all(jobs)).every((x) => x === "");
    if (ci && ci.cont && ci.root) await syncSub(ci.root);   // the first row now shows the new end date
    return ok;
  } catch (e) { console.error("sheet sync skipped", e && e.message); return false; }
}
async function removeSub(id, was) {
  if (!(id > 0)) return false;
  const jobs = [];
  if (enabled()) jobs.push(post({ event: "delete", ids: [id] }));
  if (trackOn()) jobs.push(post({ event: "delete", ids: [id] }, true));
  const ok = jobs.length ? (await Promise.all(jobs)).every((x) => x === "") : false;
  // A renewal that was sharing this row now needs its own (pass the deleted row's email and service).
  if (trackOn() && was && was.email && was.service) {
    try { for (const x of (await db.rest("GET", `subscriptions?email=eq.${encodeURIComponent(was.email)}&service=eq.${encodeURIComponent(was.service)}&id=neq.${id}&select=id&limit=10`)) || []) await syncSub(x.id); } catch (e) { /* the next sync fixes it */ }
  }
  return ok;
}

/* Sends every subscription (used by the "Send all to Google Sheet" button). */
/* Sends one page of subscriptions to the sheet(s) and says where the next page starts (null when finished).
   The admin button repeats the call, so no single request can run past the time limit however many purchases there are. */
const TRACK_TABS = ["Netflix", "Netflix Single Slot", "Amazon Prime Video", "Crunchyroll", "Spotify", "HBO Max", "Hoichoi", "ChatGPT", "Disney+"].concat(GEN_TABS);
/* The services whose customers can land on a Track Accounts tab (a combo pack fills Netflix and Prime Video tabs). */
function svcFor(tab) { return ["Netflix", "Netflix Single Slot", "Amazon Prime Video"].includes(tab) ? [tab === "Netflix Single Slot" ? "Netflix" : tab, "Entertainment Combo"] : [tab]; }
async function syncAll(offset, size, only) {
  if (!enabled() && !trackOn()) return { ok: false, count: 0, next: null, error: "The Google Sheet link is not set up yet." };
  const tabOnly = TRACK_TABS.includes(only) ? only : "", activeOnly = only === "active", tracksOnly = only === "tracks";
  if ((tabOnly || tracksOnly) && !trackOn()) return { ok: false, count: 0, next: null, error: "The Track Accounts sheet link is not set up yet." };
  if (activeOnly && !enabled()) return { ok: false, count: 0, next: null, error: "The Active Users sheet link is not set up yet." };
  const off = Math.max(0, parseInt(offset, 10) || 0), n = Math.min(100, Math.max(5, parseInt(size, 10) || 15));
  // one tab, or all tabs: only the services that can appear on them are read, in bigger pages
  const svcList = tabOnly ? svcFor(tabOnly) : tracksOnly ? ["Netflix", "Amazon Prime Video", "Crunchyroll", "Spotify", "HBO Max", "Hoichoi", "ChatGPT", "Entertainment Combo"].concat(GEN_TABS) : null;
  const svc = svcList ? "&service=in.(" + svcList.map((n) => encodeURIComponent(n)).join(",") + ")" : "";
  let rows = (await db.rest("GET", `subscriptions?select=*${svc}&order=id.asc&offset=${off}&limit=${n}`)) || [];
  if (!rows.length) return { ok: true, count: 0, next: null, scanned: off, total: off };
  const total = off ? 0 : ((await db.rest("GET", `subscriptions?select=id${svc}&order=id.asc&limit=5000`).catch(() => [])) || []).length;
  const pfs = await profs(rows); rows = rows.map((r) => withProfile(r, pfs[r.email]));
  const ci = trackOn() && !activeOnly ? await chainInfo(rows.filter((r) => trackRow(r))) : {};
  const conts = rows.filter((r) => ci[r.id] && ci[r.id].cont).map((r) => r.id);
  if (conts.length) await post({ event: "delete", ids: conts }, true);   // renewals that share the first row do not get their own
  const t = rows.filter((r) => !(ci[r.id] && ci[r.id].cont)).map((r) => { const x = trackRow(r); if (x) { x.wa_name = safe((pfs[r.email] && pfs[r.email].wa_name) || ""); if (ci[r.id] && ci[r.id].end) x.end_date = ci[r.id].end; } return x; }).filter(Boolean);
  const [e1, e2] = await Promise.all([
    enabled() && !tabOnly && !tracksOnly ? post({ event: "upsert", rows: rows.map(slim) }) : "",
    trackOn() && !activeOnly && t.length ? (async () => { for (const tab of tabOnly ? [tabOnly] : TRACK_TABS) { const rs = t.filter((x) => x.tab === tab); if (!rs.length) continue; const e = await post({ event: "upsert", sheet: tab, rows: rs }, true); if (e) return "Track Accounts sheet: " + e; } return ""; })() : "",   // one tab after another: the script handles one call at a time
  ]);
  const err = e1 ? "Active Users sheet: " + e1 : e2;
  const shown = tabOnly ? t.filter((x) => x.tab === tabOnly).length : tracksOnly ? t.length : rows.length;
  return err ? { ok: false, count: shown, next: null, error: "Could not update the sheet: " + err } : { ok: true, count: shown, next: rows.length === n ? off + n : null, scanned: off + rows.length, total };
}
module.exports = { enabled, trackOn, syncSub, removeSub, syncAll };
