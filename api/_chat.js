/* Chat channels customers chose in My account (profiles.fb_name / ig_name / chat_pref), keyed by email.
   Admin screens use it to show a one-click "chat on their preferred channel" row. Empty until the columns exist. */
const db = require("./_db");
const norm = (e) => String(e || "").trim().toLowerCase();

async function map() {
  const out = {};
  try {
    ((await db.rest("GET", "profiles?select=email,fb_name,ig_name,chat_pref&or=(chat_pref.not.is.null,fb_name.not.is.null,ig_name.not.is.null)&limit=5000")) || [])
      .forEach((r) => { out[norm(r.email)] = { fb: r.fb_name || "", ig: r.ig_name || "", pref: r.chat_pref || "" }; });
  } catch (e) { /* chat columns not added yet */ }
  return out;
}
const put = (row, m) => { const c = m[norm(row.email)]; return c ? Object.assign(row, c) : row; };
module.exports = { map, put };
