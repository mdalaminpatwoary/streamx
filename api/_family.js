/* Family: a payer can renew plans for a member who accepted the link.
   - Either side invites (by email); the other side accepts. Either side can remove the link at any time.
   - The member decides which plans the payer sees (profiles.hidden_plans = "hidden from family"). A payer never sees logins, passwords or PINs, only plan name and days left.
   - Paying: api/checkout.js (b.for = member email) calls authorize(), then the order is saved on the MEMBER's email so the plan extends on their account. */
const db = require("./_db");
const { dhakaToday, normEmail } = require("./_subs");

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX = 5, GRACE = 7;
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const d10 = (v) => String(v || "").slice(0, 10);
const keyOf = (r) => r.service + "|" + r.plan;   // same key the account page uses for "hidden" plans (gift cards are never shared)
const isGift = (s) => /gift card$/i.test(String(s || ""));

function collapse(all) { return all.filter((r) => !all.some((o) => o !== r && o.service === r.service && d10(o.start_date) && d10(o.start_date) === d10(r.end_date) && d10(o.end_date) > d10(r.end_date))); }
function shortName(email) { const l = String(email || "").split("@")[0]; return l ? l.charAt(0).toUpperCase() + l.slice(1) : "Family member"; }
async function names(emails) {
  const out = {}; if (!emails.length) return out;
  try { const rows = (await db.rest("GET", `profiles?email=in.(${emails.map((e) => db.q(e)).join(",")})&select=email,name`)) || []; rows.forEach((r) => { if (r.name) out[r.email] = r.name; }); } catch (e) { /* names are optional */ }
  return out;
}

/* The plans of one member the payer may see: not hidden by the member, not a gift card, active or expired up to GRACE days ago. */
async function visiblePlans(member) {
  let hidden = [];
  try { const r0 = ((await db.rest("GET", `profiles?email=eq.${db.q(member)}&select=hidden_plans&limit=1`)) || [])[0]; const l = JSON.parse((r0 && r0.hidden_plans) || "[]"); if (Array.isArray(l)) hidden = l; } catch (e) { /* column or profile missing: nothing hidden */ }
  const rows = (await db.rest("GET", `subscriptions?email=eq.${db.q(member)}&select=id,service,plan,months,start_date,end_date,order_ref&order=end_date.desc&limit=200`)) || [];
  const lo = new Date(Date.parse(dhakaToday() + "T00:00:00Z") - GRACE * 86400000).toISOString().slice(0, 10);
  return collapse(rows).filter((r) => r.end_date && d10(r.end_date) >= lo && !isGift(r.service) && !(r.service === "Entertainment Combo" && /Prime Video$/i.test(String(r.plan || ""))) && hidden.indexOf(keyOf(r)) < 0)
    .map((r) => ({ id: r.id, service: r.service, plan: r.plan, months: r.months, start_date: r.start_date, end_date: r.end_date }));
}

/* Everything the account page needs: who pays for me, who I pay for (with their visible plans), and invites waiting for me. null when the table is not created yet. */
async function overview(me) {
  let rows;
  try { rows = (await db.rest("GET", `family_links?or=(payer_email.eq.${db.q(me)},member_email.eq.${db.q(me)})&select=id,payer_email,member_email,invited_by,status,created_at&order=id.asc&limit=40`)) || []; }
  catch (e) { return null; }
  const others = rows.map((r) => (r.payer_email === me ? r.member_email : r.payer_email)), nm = await names(others.filter((v, i, a) => a.indexOf(v) === i));
  const out = { payers: [], members: [], incoming: [], max: MAX };
  const key = (r) => r.payer_email + ">" + r.member_email;
  const pend = {}; rows.forEach((r) => { if (r.status === "pending") pend[key(r)] = r; });
  const twin = (r) => { const t = pend[r.member_email + ">" + r.payer_email]; return t && t.invited_by === r.invited_by ? t : null; };
  const jobs = [];   // each active member's plans are looked up in parallel (was one after another)
  for (const r of rows) {
    const iPay = r.payer_email === me, other = iPay ? r.member_email : r.payer_email;
    const base = { id: r.id, email: other, name: nm[other] || shortName(other), status: r.status, mine: r.invited_by === me };
    const tw = r.status === "pending" ? twin(r) : null;
    if (tw) { if (tw.id < r.id) continue; base.both = true; }   // a "both ways" invite is shown once
    if (r.status === "pending" && r.invited_by !== me) { out.incoming.push(Object.assign(base, { role: tw ? "both" : iPay ? "member" : "payer" })); continue; }   // role = what that person is to me
    if (iPay) { const m = Object.assign(base, { plans: [] }); if (r.status === "active") jobs.push(visiblePlans(other).then((p) => { m.plans = p; }, () => { m.plans = []; })); out.members.push(m); }
    else out.payers.push(base);
  }
  await Promise.all(jobs);
  return out;
}

async function mailTo(req, to, subject, o) {
  if (!process.env.RESEND_API_KEY || !to) return;
  try {
    const mail = require("./_mail"), S = mail.site(req);
    const html = mail.layout({ req, preheader: o.pre, eyebrow: "Family", title: o.title, intro: o.intro, body: "", cta: [S + "/account/", o.cta || "Open my account"] });
    await mail.send({ to, subject, html, text: o.title + "\n" + o.intro.replace(/<[^>]+>/g, "") + "\n" + S + "/account/", idem: o.idem });
  } catch (e) { console.error("family email failed", e && e.message); }
}

/* invite {email, as:"member"|"payer"} (as = what the other person is to me), accept {id}, remove {id} */
async function handle(me, body, req) {
  const op = String(body.op || "");
  if (op === "invite") {
    const th = require("./_throttle"), wait = await th.hit("fam:" + me, 12, 3600000);
    if (wait) return { status: 429, error: "Too many invites. Please try again later." };
    const other = normEmail(body.email || ""), as = body.as === "payer" ? "payer" : body.as === "both" ? "both" : "member";
    if (!EMAIL.test(other)) return { status: 400, error: "Enter a valid email address." };
    if (other === me) return { status: 400, error: "That is your own email." };
    const cnt = async (col, e) => ((await db.rest("GET", `family_links?${col}=eq.${db.q(e)}&select=id&limit=${MAX + 1}`)) || []).length;
    // one direction: returns "new" (row created), "agreed" (they had invited me too, now active) or "skip" (already there)
    const one = async (payer, member) => {
      const ex = ((await db.rest("GET", `family_links?payer_email=eq.${db.q(payer)}&member_email=eq.${db.q(member)}&select=id,status,invited_by&limit=1`)) || [])[0];
      if (ex) {
        if (ex.status === "active") return "skip";
        if (ex.invited_by === me) return "skip";
        await db.rest("PATCH", `family_links?id=eq.${ex.id}`, { status: "active", accepted_at: new Date().toISOString() }, "return=minimal");   // they had invited me too: both sides agree
        return "agreed";
      }
      if ((await cnt("payer_email", payer)) >= MAX) throw Object.assign(new Error("A payer can be linked to up to " + MAX + " people."), { code: 400 });
      if ((await cnt("member_email", member)) >= MAX) throw Object.assign(new Error("A member can be linked to up to " + MAX + " payers."), { code: 400 });
      await db.rest("POST", "family_links", [{ payer_email: payer, member_email: member, invited_by: me }], "return=minimal");
      return "new";
    };
    let res = [];
    try {
      if (as === "member" || as === "both") res.push(await one(me, other));
      if (as === "payer" || as === "both") res.push(await one(other, me));
    } catch (e) { return { status: e.code || 500, error: e.message }; }
    if (res.every((x) => x === "skip")) return { status: 409, error: as === "both" ? "You are already linked both ways." : "You are already linked or an invite is waiting." };
    if (!res.includes("new")) return { ok: true };
    const nm = (await names([me]))[me] || shortName(me);
    const intro = as === "both"
      ? esc(nm) + " (" + esc(me) + ") would like you both to be able to pay each other's renewals. You choose which plans they can see, and you can remove the link at any time. They never see your login details."
      : as === "member"
        ? esc(nm) + " (" + esc(me) + ") would like to pay renewals for your plans. You choose which plans they can see, and you can remove the link at any time. They never see your login details."
        : esc(nm) + " (" + esc(me) + ") offered to let you pay renewals for their plans.";
    await mailTo(req, other, nm + " invited you to a StreamX family link", { idem: "fam-inv-" + me + "-" + other + "-" + Date.now().toString(36), pre: nm + " wants to link accounts.", title: nm + " sent you a family invite", intro, cta: "Review the invite" });
    return { ok: true };
  }
  const id = parseInt(body.id, 10) || 0; if (!(id > 0)) return { status: 400, error: "Nothing selected." };
  const r = ((await db.rest("GET", `family_links?id=eq.${id}&select=id,payer_email,member_email,invited_by,status&limit=1`)) || [])[0];
  if (!r || (r.payer_email !== me && r.member_email !== me)) return { status: 404, error: "Not found." };
  if (op === "accept") {
    if (r.status !== "pending" || r.invited_by === me) return { status: 400, error: "Nothing to accept." };
    const now = new Date().toISOString();
    await db.rest("PATCH", `family_links?id=eq.${id}`, { status: "active", accepted_at: now }, "return=minimal");
    await db.rest("PATCH", `family_links?payer_email=eq.${db.q(r.member_email)}&member_email=eq.${db.q(r.payer_email)}&status=eq.pending&invited_by=eq.${db.q(r.invited_by)}`, { status: "active", accepted_at: now }, "return=minimal");   // a "both ways" invite is one tap
    const nm = (await names([me]))[me] || shortName(me);
    await mailTo(req, r.invited_by, nm + " accepted your family invite", { idem: "fam-acc-" + id, pre: "You are now linked.", title: "Family link is active", intro: esc(nm) + " accepted. " + (r.payer_email === r.invited_by ? "You can now renew their plans from My account." : "You can now see the plans they share with you.") });
    return { ok: true };
  }
  if (op === "resend") {   // the invite I sent is still waiting: email it again (at most 3 an hour)
    if (r.status !== "pending" || r.invited_by !== me) return { status: 400, error: "Nothing to resend." };
    const th = require("./_throttle"), wait = await th.hit("famre:" + id, 3, 3600000);
    if (wait) return { status: 429, error: "Already sent a moment ago. Try again later." };
    const other = r.payer_email === me ? r.member_email : r.payer_email, nm = (await names([me]))[me] || shortName(me), asMember = r.payer_email === me;
    await mailTo(req, other, nm + " invited you to a StreamX family link", { idem: "fam-re-" + id + "-" + Date.now().toString(36), pre: nm + " wants to link accounts.", title: nm + " sent you a family invite", intro: asMember ? esc(nm) + " (" + esc(me) + ") would like to pay renewals for your plans. You choose which plans they can see, and you can remove the link at any time. They never see your login details." : esc(nm) + " (" + esc(me) + ") offered to let you pay renewals for their plans. You can accept or decline in My account.", cta: "Review the invite" });
    return { ok: true };
  }
  if (op === "remove") {
    await db.rest("DELETE", `family_links?id=eq.${id}`, undefined, "return=minimal");
    if (r.status === "pending") await db.rest("DELETE", `family_links?payer_email=eq.${db.q(r.member_email)}&member_email=eq.${db.q(r.payer_email)}&status=eq.pending&invited_by=eq.${db.q(r.invited_by)}`, undefined, "return=minimal");
    return { ok: true };
  }
  return { status: 400, error: "Unknown action." };
}

/* Checkout: may this payer renew these services for this member? Returns the member's name/phone (the order is saved with them, so the plan extends on their account). */
async function authorize(payer, member, serviceNames) {
  member = normEmail(member);
  const ln = ((await db.rest("GET", `family_links?payer_email=eq.${db.q(payer)}&member_email=eq.${db.q(member)}&status=eq.active&select=id&limit=1`)) || [])[0];
  if (!ln) throw new Error("This family link is not active.");
  const vis = await visiblePlans(member);
  for (const n of serviceNames) if (!vis.some((p) => p.service === n)) throw new Error("That plan is not shared with you.");
  const rows = (await db.rest("GET", `subscriptions?email=eq.${db.q(member)}&select=name,phone&order=id.desc&limit=10`)) || [];
  const nm = (await names([member]))[member] || (rows.find((r) => r.name) || {}).name || shortName(member);
  return { email: member, name: String(nm).slice(0, 60), phone: ((rows.find((r) => r.phone) || {}).phone) || "" };
}

/* The member is told who paid (one email per order: the idempotency key is the order number). */
async function notifyPaid(req, member, payer, services, until, ref) {
  await mailTo(req, member, "Your plan was renewed by a family member", { idem: "fam-paid-" + ref, pre: "A family member renewed your plan.", title: "Your plan was renewed", intro: "<b>" + esc(payer) + "</b> paid the renewal for " + esc(services) + "." + (until ? " It now runs until " + esc(until) + "." : "") });
}

module.exports = { notifyPaid, overview, handle, authorize, visiblePlans, shortName };
