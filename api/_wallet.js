/* Customer balance (store credit). Every change is a row in wallet_ledger, posted by the SQL function wallet_post,
   which locks the customer's balance, refuses to go below zero and ignores a repeated ref (so a payment is never counted twice).
   All of it needs the SQL block "Balance" in supabase/schema.sql; until it is run, calls throw and the callers show "not available yet". */
const db = require("./_db");
const norm = (e) => String(e || "").trim().toLowerCase();

async function balance(email) {
  const n = await db.rest("POST", "rpc/wallet_balance", { p_email: norm(email) });
  return Number(n) || 0;
}
/* amount: + adds, - spends (taka, up to 2 decimals, e.g. a 1% bonus of 2.50). Returns { ok, balance, dup? }. ok:false means the balance was too low. */
async function post(email, amount, kind, ref, note) {
  const r = await db.rest("POST", "rpc/wallet_post", { p_email: norm(email), p_amount: Math.round(Number(amount) * 100) / 100, p_kind: kind, p_ref: String(ref || ""), p_note: String(note || "").slice(0, 160) });
  return r || { ok: false, balance: 0 };
}
async function ledger(email, n) {
  return (await db.rest("GET", `wallet_ledger?email=eq.${db.q(norm(email))}&select=id,amount,kind,note,created_at&order=id.desc&limit=${n || 30}`)) || [];
}
/* Many customers at once (one query, not one per customer). Returns { email: balance }; falls back to one call each if the SQL function is not there yet. */
async function balances(emails) {
  const list = [...new Set((emails || []).map(norm).filter(Boolean))], out = {};
  if (!list.length) return out;
  try {
    const rows = (await db.rest("POST", "rpc/wallet_balances", { p_emails: list })) || [];
    list.forEach((e) => { out[e] = 0; });
    rows.forEach((r) => { out[norm(r.email)] = Number(r.bal) || 0; });
  } catch (e) {
    await Promise.all(list.map(async (m) => { try { out[m] = Number(await balance(m)) || 0; } catch (x) { out[m] = null; } }));
  }
  return out;
}
module.exports = { balances, balance, post, ledger, norm };
