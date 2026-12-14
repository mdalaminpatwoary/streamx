/* Daily job (see vercel.json "crons"): sends the renewal reminders (bell + email) automatically.
   Vercel calls it with "Authorization: Bearer <CRON_SECRET>" (same secret as cron-renew). */
const crypto = require("crypto");
const db = require("./_db");
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const k = process.env.CRON_SECRET;
  if (!k || !db.enabled()) return res.status(503).json({ error: "Not configured." });
  const given = String((req.headers && req.headers.authorization) || "").replace(/^Bearer /, "");
  const h = (s) => crypto.createHash("sha256").update(String(s)).digest();
  if (!crypto.timingSafeEqual(h(given), h(k))) return res.status(401).json({ error: "Unauthorized" });
  try { const out = await require("./_reminders").runAuto(req); let bday = null; try { bday = await require("./_rewards").runDaily(); } catch (e) { console.error("birthday gifts skipped", e && e.message); } return res.status(200).json(Object.assign({}, out, { birthdays: bday })); }
  catch (e) { console.error("cron-remind failed", e && e.message); return res.status(500).json({ error: "Run failed." }); }
};
