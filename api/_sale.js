/* Time-limited percentage sales. Prices are applied on top of the catalog (and any Admin > Products price) through the overrides,
   so the website, checkout, renewals and the static service pages all show and charge the same sale price, and it ends by itself.
   "until" is the last day of the sale (Dhaka time, inclusive). Add a line to run another sale; remove it (or let it expire) to stop. */
const SALES = [
  { id: "dec16", pct: 16, until: "2026-12-16", names: ["Amazon Prime Video", "SonyLIV", "Chorki", "Hoichoi"], title: "Victory Day: 16% flat off" },
];

const dhakaDay = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const active = () => SALES.filter((s) => dhakaDay() <= s.until);
const endMs = (s) => Date.parse(s.until + "T23:59:59+06:00");

/* map: overrides as loaded from the database ({key: {p, off, b}}). Returns a new map with the sale prices on top. */
function apply(map) {
  const live = active(); if (!live.length) return map;
  let P; try { P = require("./_eps").products(); } catch (e) { return map; }
  const out = Object.assign({}, map);
  live.forEach((s) => P.forEach((p) => {
    if (s.names.indexOf(p.name) < 0) return;
    p.variants.forEach((v) => {
      v.plans.forEach((pl) => {
        const key = [p.name, v.n, pl.v].join("|"), cur = out[key] || {};
        if (cur.off) return;
        const base = cur.p > 0 ? cur.p : pl.p;
        if (!(base > 0)) return;
        out[key] = Object.assign({}, cur, { p: Math.round(base * (100 - s.pct) / 100), was: base });
      });
      const bk = [p.name, v.n, "*"].join("|"), bc = out[bk] || {};
      if (!bc.b) out[bk] = Object.assign({}, bc, { b: s.pct + "% OFF" });
    });
  }));
  return out;
}

/* what the pages need to draw the banner */
function pub() {
  return active().map((s) => ({ id: s.id, pct: s.pct, names: s.names, title: s.title, end: endMs(s) }));
}

module.exports = { apply, pub, active };
