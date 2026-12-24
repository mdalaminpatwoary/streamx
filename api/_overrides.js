/* Price / availability / badge changes made in Admin > Products. The catalog file holds the defaults; these sit on top.
   Key: "Product|Variant|Plan" (a plan) or "Product|Variant|*" (the variant badge). Checkout, renewals and the website all read this. */
const db = require("./_db");

let cache = { at: 0, raw: {}, map: {}, dmap: {} };
const TTL = 20 * 1000;
const k = (v) => String(v == null ? "" : v).replace(/\|/g, "/").trim().slice(0, 80);
const keyOf = (p, v, pl) => [k(p), k(v), k(pl)].join("|");

/* Time-limited sales (api/_sale.js) sit on top of the saved prices; they are recomputed on every load, so they end on their own. */
const withSale = (m) => { try { return require("./_sale").apply(m); } catch (e) { return m; } };
const withDeals = (m) => { try { return require("./_sale").apply(m, true); } catch (e) { return m; } };

/* Always resolves: if the table is missing or the database is down, the catalog prices apply. */
async function load(force) {
  if (!force && Date.now() - cache.at < TTL) return cache.map;
  try { await require("./_custom").load(force); } catch (e) { /* optional */ }
  try {
    const rows = (await db.rest("GET", "catalog_overrides?select=key,price,off,badge&limit=2000")) || [];
    const map = {};
    rows.forEach((r) => { map[r.key] = { p: r.price == null ? null : Number(r.price), off: !!r.off, b: r.badge || "" }; });
    cache = { at: Date.now(), raw: map, map: withSale(map), dmap: withDeals(map) };
  } catch (e) { cache = { at: Date.now() - TTL + 5000, raw: cache.raw, map: withSale(cache.raw), dmap: withDeals(cache.raw) }; } // keep the last good copy, retry in 5 s
  return cache.map;
}
/* deal: id of a front-page offer the customer came in through (only honoured while that offer is running) */
const current = (deal) => (deal && require("./_sale").dealLive(deal) ? cache.dmap : cache.map);
const raw = () => cache.raw;
const bust = () => { cache.at = 0; try { require("./_custom").bust(); } catch (e) {} };

module.exports = { load, current, raw, bust, keyOf, k };
