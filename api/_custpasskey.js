/* Passkey sign-in (WebAuthn): fingerprint, Face ID or the device screen-lock PIN.
   No extra dependencies: Node's crypto verifies the signatures. Attestation is not requested ("none"), which is all a sign-in needs.
   Routes (called from api/account.js as ?a=pk-...):
     pk-ropts  POST (signed in)  -> options to create a passkey on this device
     pk-reg    POST (signed in)  -> verify and save the new passkey
     pk-lopts  POST              -> options to sign in with a passkey
     pk-login  POST              -> verify the signature and return a normal session
     pk-list   GET  (signed in)  -> this customer's passkeys
     pk-del    POST (signed in)  -> remove one passkey                                                           */
const crypto = require("crypto");
const db = require("./_db");
const { sign, verify, bearer } = require("./_auth");

const b64u = (b) => Buffer.from(b).toString("base64url");
const sha = (b) => crypto.createHash("sha256").update(b).digest();
const normEmail = (e) => String(e || "").trim().toLowerCase();
const MAX_PER_CUSTOMER = 8;

/* ---- tiny CBOR reader (enough for attestationObject and the COSE public key) ---- */
function cbor(buf, o) {
  const b0 = buf[o], mt = b0 >> 5, ai = b0 & 31; o += 1;
  let n = ai;
  if (ai === 24) { n = buf[o]; o += 1; }
  else if (ai === 25) { n = buf.readUInt16BE(o); o += 2; }
  else if (ai === 26) { n = buf.readUInt32BE(o); o += 4; }
  else if (ai === 27) { n = Number(buf.readBigUInt64BE(o)); o += 8; }
  else if (ai > 27) throw new Error("cbor");
  if (mt === 0) return [n, o];
  if (mt === 1) return [-1 - n, o];
  if (mt === 2) return [buf.subarray(o, o + n), o + n];
  if (mt === 3) return [buf.subarray(o, o + n).toString("utf8"), o + n];
  if (mt === 4) { const a = []; for (let i = 0; i < n; i++) { const r = cbor(buf, o); a.push(r[0]); o = r[1]; } return [a, o]; }
  if (mt === 5) { const m = new Map(); for (let i = 0; i < n; i++) { const k = cbor(buf, o); const v = cbor(buf, k[1]); m.set(k[0], v[0]); o = v[1]; } return [m, o]; }
  if (mt === 6) return cbor(buf, o);
  if (mt === 7) return [ai === 20 ? false : ai === 21 ? true : null, o];
  throw new Error("cbor");
}

/* ---- where the page lives: the relying party id and the origins that may sign in ---- */
function site(req) {
  const host = String((req.headers && (req.headers["x-forwarded-host"] || req.headers.host)) || "").split(",")[0].trim().toLowerCase();
  const name = host.replace(/:\d+$/, "");
  const local = name === "localhost" || name === "127.0.0.1";
  const rpId = local ? name : name.replace(/^www\./, "");
  return { rpId, local };
}
function originOk(origin, s) {
  try {
    const u = new URL(origin);
    if (s.local) return u.hostname === s.rpId && u.protocol === "http:";
    return u.protocol === "https:" && (u.hostname === s.rpId || u.hostname.endsWith("." + s.rpId));
  } catch (e) { return false; }
}

function challenge(kind, extra) {
  const c = b64u(crypto.randomBytes(32));
  return { c, token: sign(Object.assign({ t: "pkc", k: kind, c, exp: Date.now() + 5 * 60000 }, extra || {})) };
}

function checkClient(clientDataJSON, type, ch, s) {
  const cd = JSON.parse(Buffer.from(clientDataJSON, "base64url").toString("utf8"));
  if (cd.type !== type) throw new Error("type");
  if (cd.challenge !== ch.c) throw new Error("challenge");
  if (!originOk(cd.origin, s)) throw new Error("origin");
  return cd;
}

function coseToJwk(m) {
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2 && alg === -7 && m.get(-1) === 1) return { alg: -7, jwk: { kty: "EC", crv: "P-256", x: b64u(m.get(-2)), y: b64u(m.get(-3)) } };
  if (kty === 3 && alg === -257) return { alg: -257, jwk: { kty: "RSA", n: b64u(m.get(-1)), e: b64u(m.get(-2)) } };
  throw new Error("This device uses a key type we do not support.");
}

function deviceName(req) {
  const ua = String((req.headers && req.headers["user-agent"]) || "");
  const os = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android phone" : /Macintosh|Mac OS X/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows PC" : /Linux|CrOS/.test(ua) ? "Linux PC" : "This device";
  const br = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  return br && os !== "iPhone" && os !== "iPad" ? os + " · " + br : os;
}

async function handle(a, req, res, body, logLogin) {
  const s = site(req);
  const fail = (code, msg) => res.status(code).json({ error: msg });
  const sess = () => verify(bearer(req), "sess");

  try {
    if (a === "pk-ropts" && req.method === "POST") {
      const o = sess(); if (!o) return fail(401, "Please sign in again.");
      const email = normEmail(o.e);
      let have = [];
      try { have = (await db.rest("GET", `passkeys?email=eq.${db.q(email)}&select=id`)) || []; }
      catch (e) { return fail(424, "Fingerprint / Face ID sign-in is not available yet. Please try again later."); }
      if (have.length >= MAX_PER_CUSTOMER) return fail(400, "You already have " + MAX_PER_CUSTOMER + " devices. Remove one first.");
      const ch = challenge("reg", { e: email });
      return res.status(200).json({ token: ch.token, options: {
        challenge: ch.c, rp: { name: "StreamX", id: s.rpId },
        user: { id: b64u(sha("sx:" + email)), name: email, displayName: o.n || email },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
        excludeCredentials: have.map((x) => ({ type: "public-key", id: x.id })),
        timeout: 60000, attestation: "none",
      } });
    }

    if (a === "pk-reg" && req.method === "POST") {
      const o = sess(); if (!o) return fail(401, "Please sign in again.");
      const email = normEmail(o.e), ch = verify(body.token, "pkc");
      if (!ch || ch.k !== "reg" || ch.e !== email) return fail(400, "That took too long. Please try again.");
      let rec;
      try {
        checkClient(body.clientDataJSON, "webauthn.create", ch, s);
        const att = cbor(Buffer.from(body.attestationObject, "base64url"), 0)[0], ad = att.get("authData");
        if (!ad || ad.length < 55 || !ad.subarray(0, 32).equals(sha(s.rpId))) throw new Error("rp");
        const flags = ad[32];
        if (!(flags & 0x01) || !(flags & 0x04) || !(flags & 0x40)) throw new Error("flags");   // present, verified (fingerprint / face / PIN), has a credential
        const idLen = ad.readUInt16BE(53), cid = ad.subarray(55, 55 + idLen);
        if (b64u(cid) !== String(body.id)) throw new Error("id");
        const key = coseToJwk(cbor(ad, 55 + idLen)[0]);
        rec = { id: b64u(cid), email, public_key: JSON.stringify(key.jwk), alg: key.alg, counter: ad.readUInt32BE(33), name: String(body.name || "").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 40) || deviceName(req), created_at: new Date().toISOString(), last_used_at: null };
      } catch (e) { return fail(400, e && /key type/.test(e.message) ? e.message : "We could not verify that. Please try again."); }
      try { await db.rest("POST", "passkeys?on_conflict=id", [rec], "resolution=merge-duplicates,return=minimal"); }
      catch (e) { console.error("passkey not saved", e && e.message); return fail(424, "Fingerprint / Face ID sign-in is not available yet. Please try again later."); }
      return res.status(200).json({ ok: true, passkey: { id: rec.id, name: rec.name } });
    }

    if (a === "pk-lopts" && req.method === "POST") {
      const th = require("./_throttle"), wait = await th.hit("pk:" + th.ipOf(req), 60, 900000);
      if (wait) { res.setHeader("Retry-After", String(wait)); return fail(429, "Too many tries. Please wait a few minutes."); }
      const ch = challenge("get");
      return res.status(200).json({ token: ch.token, options: { challenge: ch.c, rpId: s.rpId, timeout: 60000, userVerification: "required", allowCredentials: [] } });
    }

    if (a === "pk-login" && req.method === "POST") {
      const th = require("./_throttle"), wait = await th.hit("pk:" + th.ipOf(req), 60, 900000);
      if (wait) { res.setHeader("Retry-After", String(wait)); return fail(429, "Too many tries. Please wait a few minutes."); }
      const bad = () => fail(401, "That fingerprint / Face ID sign-in did not work. Use your email code instead.");
      const ch = verify(body.token, "pkc");
      if (!ch || ch.k !== "get") return bad();
      let row;
      try { row = ((await db.rest("GET", `passkeys?id=eq.${db.q(String(body.id || ""))}&select=id,email,public_key,alg,counter&limit=1`)) || [])[0]; } catch (e) { return bad(); }
      if (!row) return fail(401, "This device is not set up for fingerprint / Face ID sign-in any more. Use your email code, then turn it on again.");
      let counter;
      try {
        checkClient(body.clientDataJSON, "webauthn.get", ch, s);
        const ad = Buffer.from(body.authenticatorData, "base64url");
        if (ad.length < 37 || !ad.subarray(0, 32).equals(sha(s.rpId))) throw new Error("rp");
        if (!(ad[32] & 0x01) || !(ad[32] & 0x04)) throw new Error("flags");
        counter = ad.readUInt32BE(33);
        const data = Buffer.concat([ad, sha(Buffer.from(body.clientDataJSON, "base64url"))]);
        const key = crypto.createPublicKey({ key: JSON.parse(row.public_key), format: "jwk" });
        const sig = Buffer.from(body.signature, "base64url");
        const ok = row.alg === -257 ? crypto.verify("sha256", data, key, sig) : crypto.verify("sha256", data, { key, dsaEncoding: "der" }, sig);
        if (!ok) throw new Error("sig");
        if ((counter || row.counter) && counter <= Number(row.counter || 0)) throw new Error("counter");   // a copied key would replay an old counter
      } catch (e) { return bad(); }
      try { await db.rest("PATCH", `passkeys?id=eq.${db.q(row.id)}`, { counter, last_used_at: new Date().toISOString() }); } catch (e) { /* best effort */ }
      try { if (logLogin) await logLogin(row.email, "passkey"); } catch (e) { /* best effort */ }
      return res.status(200).json({ session: sign({ t: "sess", e: row.email, n: "", pic: "", pv: "", exp: Date.now() + 30 * 86400000 }), email: row.email });
    }

    if (a === "pk-list" && req.method === "GET") {
      const o = sess(); if (!o) return fail(401, "Please sign in again.");
      let rows = [];
      try { rows = (await db.rest("GET", `passkeys?email=eq.${db.q(normEmail(o.e))}&select=id,name,created_at,last_used_at&order=created_at.asc`)) || []; }
      catch (e) { return res.status(200).json({ available: false, items: [] }); }
      return res.status(200).json({ available: true, items: rows });
    }

    if (a === "pk-del" && req.method === "POST") {
      const o = sess(); if (!o) return fail(401, "Please sign in again.");
      await db.rest("DELETE", `passkeys?id=eq.${db.q(String(body.id || ""))}&email=eq.${db.q(normEmail(o.e))}`);
      return res.status(200).json({ ok: true });
    }
    return fail(404, "Not found");
  } catch (e) {
    console.error("passkey", a, e && e.message);
    return fail(500, "Something went wrong. Please try again.");
  }
}

module.exports = { handle, cbor, coseToJwk };
