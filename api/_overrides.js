/* Price / availability / badge changes made in Admin > Products. The catalog file holds the defaults; these sit on top.
   Key: "Product|Variant|Plan" (a plan) or "Product|Variant|*" (the variant badge). Checkout, renewals and the website all read this. */
const db = require("./_db");

let cache = { at: 0, map: {} };
const TTL = 20 * 1000;
const k = (v) => String(v == null ? "" : v).replace(/\|/g, "/").trim().slice(0, 80);
const keyOf = (p, v, pl) => [k(p), k(v), k(pl)].join("|");

/* Always resolves: if the table is missing or the database is down, the catalog prices apply. */
async function load(force) {
  if (!force && Date.now() - cache.at < TTL) return cache.map;
  try {
    const rows = (await db.rest("GET", "catalog_overrides?select=key,price,off,badge&limit=2000")) || [];
    const map = {};
    rows.forEach((r) => { map[r.key] = { p: r.price == null ? null : Number(r.price), off: !!r.off, b: r.badge || "" }; });
    cache = { at: Date.now(), map };
  } catch (e) { cache = { at: Date.now() - TTL + 5000, map: cache.map }; } // keep the last good copy, retry in 5 s
  return cache.map;
}
const current = () => cache.map;
const bust = () => { cache.at = 0; };

module.exports = { load, current, bust, keyOf, k };
