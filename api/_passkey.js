/* Fingerprint / passkey (WebAuthn) sign-in for the admin panel.
   - Devices are stored in admin_passkeys (id, pub = SPKI public key, name). Nothing secret is stored: the fingerprint never leaves the device.
   - A challenge is a signed, short-lived value (no database needed); a successful login returns a signed 12-hour pass (x-admin-token). */
const crypto = require("crypto");
const db = require("./_db");

const b64u = (b) => Buffer.from(b).toString("base64url");
const unb64u = (s) => Buffer.from(String(s || ""), "base64url");
const secret = () => crypto.createHash("sha256").update("sx-passkey|" + (process.env.ADMIN_KEY || "")).digest();
const mac = (s) => crypto.createHmac("sha256", secret()).update(s).digest("base64url");
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

const hostOf = (req) => String((req.headers["x-forwarded-host"] || req.headers.host || "")).split(",")[0].trim().toLowerCase();
const rpIdOf = (req) => hostOf(req).replace(/:\d+$/, "").replace(/^www\./, "");
const originOk = (req, origin) => { const h = hostOf(req), local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(h); return origin === (local ? "http://" : "https://") + h || (!local && origin === "https://" + rpIdOf(req)); };

/* Signed values: "<kind>.<expiry ms>.<random>.<mac>" */
const make = (kind, ttlMs) => { const body = kind + "." + (Date.now() + ttlMs) + "." + crypto.randomBytes(12).toString("base64url"); return body + "." + mac(body); };
const check = (kind, tok) => { const p = String(tok || "").split("."); if (p.length !== 4 || p[0] !== kind) return false; if (!eq(p[3], mac(p.slice(0, 3).join(".")))) return false; return Number(p[1]) > Date.now(); };

const makeToken = () => make("tok", 12 * 3600 * 1000);
const tokenOk = (t) => check("tok", t);
const confirmOk = (t) => check("cfm", t);   // a fingerprint check made in the last 2 minutes, used to confirm a delete
const newChallenge = () => make("chal", 5 * 60 * 1000);

function readClient(req, clientDataJSON, type, challenge) {
  let cd; try { cd = JSON.parse(unb64u(clientDataJSON).toString("utf8")); } catch (e) { throw new Error("Bad fingerprint data."); }
  if (cd.type !== type) throw new Error("Wrong request type.");
  if (!check("chal", challenge) || cd.challenge !== b64u(Buffer.from(String(challenge)))) throw new Error("This request expired. Try again.");
  if (!originOk(req, cd.origin)) throw new Error("Wrong site.");
  return cd;
}

const tableMsg = "Fingerprint needs a one-time setup: run the passkey SQL in Supabase.";
async function rest(method, path, body, prefer) {
  try { return await db.rest(method, path, body, prefer); }
  catch (e) {
    const m = String((e && e.message) || "");
    if (/42P01|PGRST205|does not exist|schema cache/i.test(m)) throw new Error(tableMsg + " (" + m.slice(0, 140) + ")");
    throw new Error("Database said: " + m.slice(0, 200));
  }
}

/* ---------- login (no key needed) ---------- */
async function loginOptions(req) {
  const list = (await rest("GET", "admin_passkeys?select=id")) || [];
  return { challenge: newChallenge(), rpId: rpIdOf(req), ids: list.map((r) => r.id) };
}
async function login(req, b) {
  const cd = readClient(req, b.clientDataJSON, "webauthn.get", b.challenge);
  const rows = await rest("GET", `admin_passkeys?id=eq.${db.q(String(b.id || ""))}&select=id,pub`);
  if (!rows || !rows[0]) throw new Error("This device is not registered.");
  const auth = unb64u(b.authenticatorData);
  if (auth.length < 37) throw new Error("Bad fingerprint data.");
  const rpHash = crypto.createHash("sha256").update(rpIdOf(req)).digest();
  if (!auth.subarray(0, 32).equals(rpHash)) throw new Error("Wrong site.");
  const flags = auth[32];
  if (!(flags & 0x01) || !(flags & 0x04)) throw new Error("Fingerprint was not confirmed.");
  const data = Buffer.concat([auth, crypto.createHash("sha256").update(unb64u(b.clientDataJSON)).digest()]);
  const key = crypto.createPublicKey({ key: unb64u(rows[0].pub), format: "der", type: "spki" });
  const ok = crypto.verify("sha256", data, key, unb64u(b.signature));
  if (!ok) throw new Error("Fingerprint did not match.");
  return { token: makeToken(), hours: 12, confirm: make("cfm", 120000) };
}

/* ---------- registration + management (signed in already) ---------- */
function regOptions(req) { return { challenge: newChallenge(), rpId: rpIdOf(req), rpName: "StreamX admin" }; }
async function register(req, b) {
  readClient(req, b.clientDataJSON, "webauthn.create", b.challenge);
  const id = String(b.id || ""), pub = String(b.publicKey || "");
  if (!id || !pub) throw new Error("This browser could not read the fingerprint key.");
  crypto.createPublicKey({ key: unb64u(pub), format: "der", type: "spki" }); // throws if it is not a valid key
  const name = String(b.name || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40) || "This device";
  await rest("POST", "admin_passkeys?on_conflict=id", [{ id, pub, name }], "resolution=merge-duplicates,return=minimal");
  return { ok: true };
}
const list = async () => ({ rows: (await rest("GET", "admin_passkeys?select=id,name,created_at&order=created_at.desc")) || [] });
const rename = async (id, name) => { const n = String(name || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 40); if (!n) throw new Error("Type a name."); await rest("PATCH", `admin_passkeys?id=eq.${db.q(String(id || ""))}`, { name: n }); return { ok: true }; };
const remove = async (id) => { await rest("DELETE", `admin_passkeys?id=eq.${db.q(String(id || ""))}`); return { ok: true }; };

module.exports = { tokenOk, confirmOk, loginOptions, login, regOptions, register, list, remove, rename, _t: { newChallenge, makeToken, rpIdOf } };
