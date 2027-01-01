/* Time-limited percentage sales. Prices are applied on top of the catalog (and any Admin > Products price) through the overrides,
   so the website, checkout, renewals and the static service pages all show and charge the same sale price, and it ends by itself.
   "until" is the last day of the sale (Dhaka time, inclusive). Add a line to run another sale; remove it (or let it expire) to stop. */
const SALES = [
  { id: "dec16", pct: 16, until: "2026-12-16", names: ["Amazon Prime Video", "SonyLIV", "Chorki", "Hoichoi"], title: "Victory Day: 16% flat off" },
  /* A "deals" sale takes a flat amount (BDT) off single plans: n = product, vr = variant, pl = plan, off = taka off. */
  { id: "xmas26", until: "2026-12-25", title: "Christmas Festival", deals: [
    { n: "Netflix", vr: "Share Profile", pl: "1 Month", off: 10 },
    { n: "Amazon Prime Video", vr: "Standard", pl: "1 Year", off: 100 },
  ] },
  /* New Year 2027: Entertainment Combo Student Pack, Pack 1, 1 month for 200 (regular 230). Last day 10 Jan 2027, Dhaka time. */
  { id: "nyc27", until: "2027-01-10", theme: "ny", badge: "New Year deal", kick: "New Year 2027 \uD83C\uDF86", head: "New Year offer: Entertainment Combo Student Pack for \u09F3200", sub: "Pack 1 (Netflix + Amazon Prime Video), 1 month. The deal price is already applied at checkout.", title: "New Year 2027 offer", deals: [
    { n: "Entertainment Combo", vr: "Packs", pl: "Pack 1", off: 30, pb: 1 },
  ] },
];

/* Buy 1 get 1 free: each paid plan in "buy" earns one free gift link of the same plan (api/_gift.js bonus). "until" is the last day, Dhaka time. */
const BOGO = { id: "ny27", until: "2027-01-01", service: "Amazon Prime Video", variant: "Standard", months: 12, badge: "Buy 1 Get 1 Free", title: "New Year 2027: buy 1 get 1 free" };
const bogo = () => (new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10) <= BOGO.until ? BOGO : null);

const dhakaDay = () => new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10);
const active = () => SALES.filter((s) => dhakaDay() <= s.until);
const endMs = (s) => Date.parse(s.until + "T23:59:59+06:00");

/* map: overrides as loaded from the database ({key: {p, off, b}}). Returns a new map with the sale prices on top.
   Flat "deals" (Christmas Festival) are front-page offers: they are left out unless withDeals is true (see dealMap / checkout). */
function apply(map, withDeals) {
  const bg = bogo();
  if (bg) { const bk = [bg.service, bg.variant, "*"].join("|"), bc = map[bk] || {}; if (!bc.b) map = Object.assign({}, map, { [bk]: Object.assign({}, bc, { b: bg.badge }) }); }
  const live = active(); if (!live.length) return map;
  let P; try { P = require("./_eps").products(); } catch (e) { return map; }
  const out = Object.assign({}, map);
  withDeals && live.forEach((s) => (s.deals || []).forEach((d) => {
    const p = P.find((x) => x.name === d.n), v = p && p.variants.find((x) => x.n === d.vr), pl = v && v.plans.find((x) => x.v === d.pl);
    if (!pl) return;
    const key = [d.n, d.vr, d.pl].join("|"), cur = out[key] || {};
    if (cur.off) return;
    const base = cur.p > 0 ? cur.p : pl.p;
    if (!(base > d.off)) return;
    out[key] = Object.assign({}, cur, { p: base - d.off, was: base }, d.pb ? { b: s.badge, pb: 1 } : {});   // pb: the badge belongs to this plan alone (not to every plan of the variant)
    const bk = [d.n, d.vr, "*"].join("|"), bc = out[bk] || {};
    if (!d.pb && !bc.b) out[bk] = Object.assign({}, bc, { b: s.badge || "Xmas deal" });
  }));
  live.forEach((s) => (s.names || []).length && P.forEach((p) => {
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

/* The deal prices on their own: only the entries a front-page offer changes, ready to lay over the normal prices in the browser. */
function dealMap(map) {
  const live = active().filter((s) => (s.deals || []).length); if (!live.length) return null;
  const full = apply(map, true), out = {};
  Object.keys(full).forEach((key) => { if (full[key] !== map[key]) out[key] = full[key]; });
  return Object.keys(out).length ? { id: live[0].id, ovr: out } : null;
}
/* Is this offer id a live front-page offer? (checkout only honours ids that are running today) */
const dealLive = (id) => !!id && active().some((s) => s.id === String(id) && (s.deals || []).length);

/* what the pages need to draw the banner */
function pub() {
  return active().map((s) => ({ id: s.id, pct: s.pct, names: s.names || (s.deals || []).map((d) => d.n).filter((n, i, a) => a.indexOf(n) === i), deals: s.deals, title: s.title, theme: s.theme, kick: s.kick, head: s.head, sub: s.sub, end: endMs(s) }));
}

module.exports = { apply, pub, active, dealMap, dealLive, bogo };
