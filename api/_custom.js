/* Plans added from Admin > Products (table custom_plans), on top of the catalog file.
   draft = only in the admin, live = sold on the website, hidden = no longer sold but still priced so existing customers can renew.
   The same plan object is used by the website (via /api/catalog?a=ovr), by checkout and by renewals, so prices always come from here. */
const db = require("./_db");

const DUR = { 0.25: "1 Week", 0.5: "14 Days", 1: "1 Month", 3: "3 Months", 6: "6 Months", 12: "1 Year", 18: "18 Months", 24: "2 Years", 36: "3 Years" };
let cache = { at: 0, rows: [] };
const TTL = 20 * 1000;

/* Always resolves: if the table is missing or the database is down, only the catalog file applies. */
async function load(force) {
  if (!force && Date.now() - cache.at < TTL) return cache.rows;
  try {
    const rows = (await db.rest("GET", "custom_plans?select=id,product,name,tag,line,features,notes,prices,status,created_at,updated_at&order=id.asc&limit=500")) || [];
    cache = { at: Date.now(), rows };
  } catch (e) { cache = { at: Date.now() - TTL + 5000, rows: cache.rows }; }
  return cache.rows;
}
const current = () => cache.rows;
const bust = () => { cache.at = 0; };

/* A row as a plan type, in the same shape as V() in assets/js/data/catalog.js */
function variantOf(r) {
  const plans = Object.keys(r.prices || {}).map((m) => ({ m: +m, v: DUR[+m], p: Math.round(Number(r.prices[m])) })).filter((x) => x.v && x.p > 0).sort((a, b) => a.m - b.m);
  const v = { n: r.name, tag: r.tag || "", line: r.line || "", f: Array.isArray(r.features) ? r.features : [], notes: Array.isArray(r.notes) ? r.notes : [], al: [], plans, cu: 1 };
  if (r.status === "hidden") v.hid = true;
  return v;
}
/* What customers can buy now: [{product, ...variant}] */
const live = () => cache.rows.filter((r) => r.status === "live").map((r) => Object.assign({ product: r.product }, variantOf(r)));

module.exports = { DUR, load, current, bust, variantOf, live };
