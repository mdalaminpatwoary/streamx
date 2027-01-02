/* Shared email sender + the StreamX email design (navy header, light body, same look as the receipt). Every email goes through layout(). */
const WA = "8801312850241";
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pn = (s) => String(s == null ? "" : s).replace(/(Student )?\bPack ([1-4])\b/g, (m, a, n) => (a ? m : "Student Pack " + n));   // display only; plan keys stay "Pack 1".."Pack 4"
const site = (req) => (process.env.SITE_URL || (req && req.headers ? "https://" + (req.headers["x-forwarded-host"] || req.headers.host) : "https://streamx.bd")).replace(/\/$/, "");

const C = { bg: "#e8ebf4", card: "#f3f5fb", line: "#dde2f0", tx: "#0e1129", mut: "#6b7490", ac: "#ED3124", navy: "#171b3a", body: "#3a4468" };
const dk = (c) => `background:${c};background-color:${c}`;
const FONT = "'Manrope',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/* Buttons: a full-width navy primary and a white secondary, the same as the receipt emails. */
const button = (href, label, ghost) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="${ghost ? "#ffffff" : C.navy}" style="background:${ghost ? "#ffffff" : C.navy};border:1.5px solid ${ghost ? C.line : C.navy};border-radius:14px"><a href="${esc(href)}" style="display:block;padding:15px 20px;font:800 16px/20px ${FONT};color:${ghost ? C.tx : "#ffffff"};text-decoration:none">${esc(label)}</a></td></tr></table>`;

/* opts: { req, preheader, eyebrow, title, intro (html), body (html), cta:[href,label], cta2:[href,label], note (html) }
   The StreamX email design: navy header with the logo, light body, navy buttons (the same look as the receipt). */
function layout(o) {
  const S = site(o.req);
  const logo = `${S}/assets/img/brand/logo.png`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><style>@media only screen and (max-width:480px){.px{padding-left:18px!important;padding-right:18px!important}.hr{font-size:10px!important;letter-spacing:.5px!important}.lg{width:44px!important;height:44px!important}.cw{width:58px!important}}</style><title>${esc(o.title)}</title></head>
<body style="margin:0;padding:0;background:${C.bg};color:${C.tx};font-family:${FONT};-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.bg}">${esc(o.preheader || o.title)}&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.bg}" style="background:${C.bg}"><tr><td align="center" style="padding:24px 12px">
 <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.card}" style="width:100%;max-width:600px;background:${C.card};border-radius:22px;overflow:hidden">
  <tr><td class="px" bgcolor="#11142d" style="background:#11142d;background-image:linear-gradient(135deg,#171b3a,#0b0d22);padding:30px 30px">
   <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td class="cw" width="64" valign="middle"><a href="${S}/" style="text-decoration:none"><img class="lg" src="${logo}" width="52" height="52" alt="StreamX" style="display:block;border-radius:12px;border:0"></a></td>
    <td valign="middle"><a href="${S}/" style="text-decoration:none"><div style="font:800 24px/28px ${FONT};color:#ffffff">StreamX</div><div style="font:600 14px/18px ${FONT};color:#9aa4c7">streamx.bd</div></a></td>
    ${o.eyebrow ? `<td class="hr" align="right" valign="middle" style="font:800 12px/16px ${FONT};letter-spacing:1px;color:#ff9a8f;text-transform:uppercase">${esc(o.eyebrow)}</td>` : ""}</tr></table></td></tr>
  <tr><td class="px" style="padding:30px 30px 6px">
   <h1 style="margin:0 0 14px;font:800 26px/1.25 ${FONT};color:${C.tx};letter-spacing:-.01em">${o.title}</h1>
   ${o.intro ? `<p style="margin:0 0 22px;font:600 16px/1.65 ${FONT};color:${C.body}">${o.intro}</p>` : ""}
  </td></tr>
  ${o.body ? `<tr><td class="px" style="padding:0 30px 6px">${o.body}</td></tr>` : ""}
  ${o.cta ? `<tr><td class="px" style="padding:22px 30px 0">${button(o.cta[0], o.cta[1])}</td></tr>` : ""}
  ${o.cta2 ? `<tr><td class="px" style="padding:12px 30px 0">${button(o.cta2[0], o.cta2[1], true)}</td></tr>` : ""}
  ${o.note ? `<tr><td class="px" style="padding:22px 30px 0;font:500 13px/1.65 ${FONT};color:${C.mut}">${o.note}</td></tr>` : ""}
  <tr><td class="px" align="center" style="padding:26px 30px 28px;font:600 13px/1.8 ${FONT};color:${C.mut}">
    Need help? <a href="https://wa.me/${WA}" style="color:${C.tx};text-decoration:underline;font-weight:800">Message us on WhatsApp</a> or reply to this email.<br>
    <a href="${S}/account/" style="color:${C.mut}">My account</a> &nbsp;&middot;&nbsp; <a href="${S}/terms/" style="color:${C.mut}">Terms</a> &nbsp;&middot;&nbsp; <a href="${S}/privacy/" style="color:${C.mut}">Privacy</a> &nbsp;&middot;&nbsp; <a href="${S}/refund-policy/" style="color:${C.mut}">Refund policy</a><br>
    <span style="color:#8d95b0">StreamX &middot; Premium subscriptions for Bangladesh &middot; Dhaka</span>
  </td></tr>
 </table>
</td></tr></table></body></html>`;
}

/* Small extras for the "active" and "delivered" emails */
const nameNudge = (first) => (first ? "" : "<br><br>We do not have your name yet. Add it in <b style=\"color:#0e1129\">My account \u2192 Edit profile</b> so we can greet you properly.");
const replyTip = "<br><br>Any problem? Just reply to this email or message us on WhatsApp with a screenshot and we will fix it.";

/* A table of label / value rows, used inside emails. */
const rows = (list) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1.5px solid ${C.line};border-radius:16px;background:#ffffff">${list
    .filter((r) => r[1] !== "" && r[1] != null)
    .map((r, i, a) => `<tr><td style="padding:13px 18px;${i < a.length - 1 ? `border-bottom:1px solid ${C.line};` : ""}font:600 14px/20px ${FONT};color:${C.mut};width:38%">${esc(r[0])}</td><td style="padding:13px 18px;${i < a.length - 1 ? `border-bottom:1px solid ${C.line};` : ""}font:700 14.5px/20px ${FONT};color:${C.tx}">${r[2] ? r[1] : esc(r[0] === "Plan" ? pn(r[1]) : r[1])}</td></tr>`)
    .join("")}</table>`;

/* Item list: [{name, plan, q}] */
const items = (list, pill = ["DELIVERED", "#e3f6ee", "#bfe6d3", "#17855a"]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1.5px solid ${C.line};border-radius:16px;background:#ffffff">${list
    .map((l, i) => `<tr><td style="padding:15px 18px;${i < list.length - 1 ? `border-bottom:1px solid ${C.line};` : ""}"><div style="font:800 16px/22px ${FONT};color:${C.tx}">${esc(l.name)}${(l.q || 1) > 1 ? ` <span style="color:${C.mut};font-weight:600">&times; ${esc(l.q)}</span>` : ""}</div>${l.plan ? `<div style="font:600 13px/19px ${FONT};color:${C.mut};margin-top:2px">${esc(pn(l.plan))}</div>` : ""}</td><td align="right" style="padding:15px 18px;${i < list.length - 1 ? `border-bottom:1px solid ${C.line};` : ""}"><span style="display:inline-block;padding:5px 12px;border-radius:99px;background:${pill[1]};border:1px solid ${pill[2]};font:800 11px/14px ${FONT};color:${pill[3]};letter-spacing:.06em">${pill[0]}</span></td></tr>`)
    .join("")}</table>`;

async function send({ to, subject, html, text, replyTo, idem, bcc }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("Email is not configured.");
  const from = process.env.MAIL_FROM || "StreamX <onboarding@resend.dev>";
  const headers = { Authorization: "Bearer " + key, "Content-Type": "application/json" };
  if (idem) headers["Idempotency-Key"] = idem;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers, signal: ctl.signal, body: JSON.stringify({ from, to: [].concat(to), bcc, reply_to: replyTo || undefined, subject, html, text }) });
    if (!r.ok) throw new Error("mail " + r.status + " " + (await r.text()).slice(0, 160));
  } finally { clearTimeout(t); }
}

/* ---------- the emails ---------- */
const signIn = (req, link, code) => ({
  subject: code ? "Your StreamX sign-in code: " + code : "Your StreamX sign-in link",
  html: layout({ req, preheader: code ? "Your code is " + code + ". It works for 10 minutes." : "Your secure sign-in link. It works for 20 minutes.", eyebrow: "My account", title: "Sign in to StreamX",
    intro: code ? "Enter this code on the sign-in page to see your subscriptions, expiry dates and purchase history. It works for 10 minutes and can be used once." : "Press the button below to see your subscriptions, expiry dates and purchase history. The link works for 20 minutes and can be used once.",
    body: code ? "<div style=\"margin:6px 0 4px;padding:20px 12px;text-align:center;border:1.5px solid " + C.line + ";border-radius:16px;background:#ffffff\"><div style=\"font:800 34px/1 'Courier New',monospace;letter-spacing:10px;color:" + C.tx + ";padding-left:10px\">" + esc(code) + "</div></div><p style=\"margin:14px 0 0;color:" + C.mut + ";font-size:13.5px;text-align:center\">Or sign in with one tap:</p>" : "",
    cta: [link, "Sign in securely"],
    note: "Never share this code with anyone. StreamX will never ask you for it on WhatsApp or by phone.<br><br>Did not ask for this? You can safely ignore this email." }),
  text: (code ? "Your StreamX sign-in code: " + code + "\nIt works for 10 minutes. Never share it with anyone.\n\nOr use this link: " : "Sign in to StreamX: ") + link,
});

const delivered = (req, ord) => {
  const S = site(req), lines = (Array.isArray(ord.lines) ? ord.lines : []).filter(Boolean), first = (ord.name || "").trim().split(/\s+/)[0];
  const ref = String(ord.mtid || "").slice(-8).toUpperCase();
  return {
    subject: lines.length === 1 ? `Your ${lines[0].name} is delivered` : "Your StreamX order is delivered",
    html: layout({ req, preheader: "Good news: your subscription has been delivered.", eyebrow: "Order delivered", title: first ? `${esc(first)}, your order is delivered` : "Your order is delivered",
      intro: "Thank you for choosing StreamX. Your subscription is ready to use. Your account details and setup steps were sent to you on WhatsApp, and you can track expiry dates and renew from your account at any time.",
      body: (lines.length ? items(lines) : "") + `<div style="height:14px"></div>` + rows([["Order", "#" + ref], ["Delivered", new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10) + " (Bangladesh time)"]]),
      cta: [S + "/account/", "View my subscriptions"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! I need help with my order #" + ref), "Get help on WhatsApp"],
      note: "Sign in to your account with this email address (<b style=\"color:#0e1129\">" + esc(ord.email || "") + "</b>) to see everything in one place. Renew before your plan ends and pay online or from your balance, and 2% cashback is added back to your StreamX balance. Something wrong with your account? Tell us within the warranty period and we will fix or replace it. See our <a href=\"" + S + "/refund-policy/\" style=\"color:#0e1129;text-decoration:underline;font-weight:800\">refund policy</a>." + nameNudge(first) }),
    text: `Your StreamX order #${ref} is delivered.\n` + lines.map((l) => `- ${l.name} ${pn(l.plan)} x${l.q || 1}`).join("\n") + `\nManage your subscriptions: ${S}/account/\nHelp: https://wa.me/${WA}`,
  };
};

/* Sent when the owner adds a subscription by hand (manual sale). d = {email, name, items:[{service, plan, start, end}], cashback, payLater, payBy}. Never contains a password or code:
   login details stay inside My account. */
const activated = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0], its = (d.items || []).filter(Boolean);
  const day = (iso) => { if (!iso) return ""; const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], x = new Date(iso + "T00:00:00Z"); return isNaN(x) ? iso : x.getUTCDate() + " " + m[x.getUTCMonth()] + " " + x.getUTCFullYear(); };
  const one = its.length === 1 ? its[0].service : "";
  const list = its.map((i) => rows([["Service", i.service], ["Plan", i.plan], ["Starts", day(i.start)], ["Expires", day(i.end)]])).join('<div style="height:10px"></div>');
  return {
    subject: one ? `Your ${one} subscription is active` : "Your StreamX subscription is active",
    html: layout({ req, preheader: "Your subscription is ready. Find your login details in My account.", eyebrow: "Subscription active", title: first ? `${esc(first)}, your subscription is active` : "Your subscription is active",
      intro: "Thank you for choosing StreamX. Your subscription has been added to your account. You will find your login details and setup steps in <b style=\"color:#0e1129\">My account</b>, and we are always one message away on WhatsApp." + (d.payLater ? "<br><br>" + (Number(d.payAmt) > 0 ? "Payment of <b style=\"color:#0e1129\">৳" + esc(Number(d.payAmt).toLocaleString("en-US")) + "</b> is due" : "Payment is due") + (d.payBy ? " by <b style=\"color:#0e1129\">" + esc(day(d.payBy)) + "</b>" : "") + ". You can pay online, from your balance or manually in My account, and it is marked paid automatically when you pay online." : "") + (d.cashback > 0 ? "<br><br>Renewed on time: <b style=\"color:#0e1129\">৳" + esc(d.cashback) + "</b> cashback was added to your StreamX balance." : ""),
      body: list,
      cta: [S + "/account/", d.payLater ? "Open my account to pay" : "Open my account"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! I need help with my " + (one || "subscription") + "."), "Get help on WhatsApp"],
      note: "Sign in with this email address (<b style=\"color:#0e1129\">" + esc(d.email || "") + "</b>) to see your login details, expiry dates and to renew. Renew on or before your last day, paying online or from your balance, and 2% cashback is added to your balance." + replyTip + nameNudge(first) }),
    text: `Your StreamX subscription is active.\n` + its.map((i) => `- ${i.service} ${pn(i.plan)}: ${day(i.start)} to ${day(i.end)}`).join("\n") + `\nLogin details: ${S}/account/ (sign in with ${d.email})\nHelp: https://wa.me/${WA}`,
  };
};

/* Sent when the owner extends a subscription by hand. d = {email, name, service, plan, months, was, end, amount, method, txn, cashback, both}. Never contains a password or code. */
const extended = (req, d) => {
  const S = site(req), old = extendedPlain(req, d);
  try {
    const day = (iso) => { if (!iso) return ""; const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], x = new Date(iso + "T00:00:00Z"); return isNaN(x) ? iso : x.getUTCDate() + " " + m[x.getUTCMonth()] + " " + x.getUTCFullYear(); };
    const mo = Number(d.months) || 0, by = mo > 0 ? String(mo) + (mo === 1 ? " month" : " months") : "";
    const svc = d.service || "subscription", plan = d.both ? String(d.plan || "").replace(/\s·\s(Netflix|Prime Video)$/, "") + " (Netflix + Prime Video)" : (d.plan || "");
    const r = renewalReceipt(req, { admin: true, mtid: d.mtid, rx: d.rx, rk: d.rk, email: d.email, name: d.name, phone: d.phone, items: [{ name: svc, plan, q: 1 }], amount: Number(d.amount) || 0, method: d.method, txn: d.txn, date: new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 16), cashback: Number(d.cashback) || 0, cashbackWhy: "Cashback for renewing on time", until: d.end ? [{ service: svc, plan, end: d.end }] : [], by, was: d.was, dueAmt: d.dueAmt, dueBy: d.dueBy });
    return { subject: old.subject, html: r.html, text: old.text + (d.rx && d.rk ? "\nGet your receipt: " + S + "/receipt.html?x=" + encodeURIComponent(d.rx) + "&k=" + encodeURIComponent(d.rk) + "&dl=1" : "") + (Number(d.cashback) > 0 ? "" : "\nEarn cashback on your next renewal: renew on time and pay online or from your StreamX balance to get cashback rewards.") };
  } catch (e) { return old; }
};

const extendedPlain = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0];
  const day = (iso) => { if (!iso) return ""; const m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], x = new Date(iso + "T00:00:00Z"); return isNaN(x) ? iso : x.getUTCDate() + " " + m[x.getUTCMonth()] + " " + x.getUTCFullYear(); };
  const mo = Number(d.months) || 0, by = mo > 0 ? (mo % 1 ? String(mo) : String(mo)) + (mo === 1 ? " month" : " months") : "";
  const amt = Number(d.amount) > 0 ? "৳" + Number(d.amount).toLocaleString("en-US") : "";
  const dueTxt = Number(d.dueAmt) > 0 ? "৳" + Number(d.dueAmt).toLocaleString("en-US") + (d.dueBy ? " by " + day(d.dueBy) : "") : "";
  const svc = d.service || "subscription", plan = d.both ? String(d.plan || "").replace(/\s·\s(Netflix|Prime Video)$/, "") + " (Netflix + Prime Video)" : d.plan;
  const list = rows([["Service", svc], ["Plan", plan], ["Extended by", by], ["Previous expiry", day(d.was)], ["New expiry", day(d.end)], ["Amount received", amt], ["Paid with", d.method || ""], ["Transaction ID", d.txn || ""], ["Payment due", dueTxt]]);
  return {
    subject: `Your ${svc} subscription was extended until ${day(d.end)}`,
    html: layout({ req, preheader: `Your ${svc} now runs until ${day(d.end)}.`, eyebrow: "Subscription extended", title: first ? `${esc(first)}, your subscription is extended` : "Your subscription is extended",
      intro: "Thank you for staying with StreamX. We have extended your subscription, and the new details are below. Your login stays the same, so you do not need to do anything." + (d.cashback > 0 ? "<br><br>Renewed on time: <b style=\"color:#0e1129\">৳" + esc(d.cashback) + "</b> cashback was added to your StreamX balance." : ""),
      body: list,
      cta: [S + "/account/", "Open my account"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! About my extended " + svc + " subscription."), "Message us on WhatsApp"],
      note: "Sign in with this email address (<b style=\"color:#0e1129\">" + esc(d.email || "") + "</b>) to see your expiry date and renew any time. Something not right? Reply to this email or message us and we will check it right away." }),
    text: `Your ${svc} subscription was extended.\n${by ? "Extended by: " + by + "\n" : ""}Previous expiry: ${day(d.was)}\nNew expiry: ${day(d.end)}\n${amt ? "Amount received: " + amt + "\n" : ""}${dueTxt ? "Payment due: " + dueTxt + "\n" : ""}${d.cashback > 0 ? "Cashback added: ৳" + d.cashback + "\n" : ""}\nYour account: ${S}/account/\nHelp: https://wa.me/${WA}`,
  };
};

/* A subscription was deleted in Admin: tell the customer their access has ended. Never contains a login. d = {email, name, service, plan, end}; early = removed before its end date */
const accessEnded = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0], svc = d.service || "subscription";
  const day = (iso) => { if (!iso) return ""; const mm = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], x = new Date(iso + "T00:00:00Z"); return isNaN(x) ? iso : x.getUTCDate() + " " + mm[x.getUTCMonth()] + " " + x.getUTCFullYear(); };
  const early = !!d.early, list = rows([["Service", svc], ["Plan", d.plan || ""], [early ? "Was valid until" : "Ended on", day(d.end)]]);
  return {
    subject: `Your ${svc} access has ended`,
    html: layout({ req, preheader: `Your ${svc} subscription has been closed.`, eyebrow: "Access ended", title: first ? `${esc(first)}, your ${esc(svc)} access has ended` : `Your ${esc(svc)} access has ended`,
      intro: early ? "Your " + esc(svc) + " subscription has been closed on our side before its end date, so the login no longer works for you. If you did not expect this, please message us and we will look into it right away." : "Your " + esc(svc) + " subscription has ended and has now been closed, so the login no longer works for you. Thank you for being with StreamX.",
      body: list,
      cta: [S + "/#pricing", "Get it again"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! About my " + svc + " access."), "Message us on WhatsApp"],
      note: "Want to continue? You can order again any time, and your account details are saved in <b style=\"color:#0e1129\">My account</b> (sign in with <b style=\"color:#0e1129\">" + esc(d.email || "") + "</b>)." }),
    text: `Your ${svc} access has ended.\n${d.plan ? "Plan: " + pn(d.plan) + "\n" : ""}${early ? "Was valid until" : "Ended on"}: ${day(d.end)}\n\nOrder again: ${S}/#pricing\nHelp: https://wa.me/${WA}`,
  };
};

/* Automatic payment-due reminder (pay later). d = {email, name, stage: p2|p0|pm1, items:[{service, plan, amount, by}]} */
const payDueReminder = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0], its = (d.items || []).filter(Boolean);
  const day = (iso) => { if (!iso) return ""; const mm = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], x = new Date(iso + "T00:00:00Z"); return isNaN(x) ? iso : x.getUTCDate() + " " + mm[x.getUTCMonth()] + " " + x.getUTCFullYear(); };
  const tk = (n) => Number(n) > 0 ? "৳" + Number(n).toLocaleString("en-US") : "";
  const total = its.reduce((t, i) => t + (Number(i.amount) || 0), 0), one = its.length === 1 ? its[0].service : "";
  const title = d.stage === "pm1" ? "your payment is overdue" : d.stage === "p0" ? "your payment is due today" : "your payment is due soon";
  const list = its.map((i) => rows([["Service", i.service], ["Plan", i.plan], ["Amount due", tk(i.amount)], ["Pay by", day(i.by)]])).join('<div style="height:10px"></div>');
  return {
    subject: (d.stage === "pm1" ? "Payment overdue: " : d.stage === "p0" ? "Payment due today: " : "Payment due soon: ") + (one || "your StreamX subscription") + (total ? " (" + tk(total) + ")" : ""),
    html: layout({ req, preheader: "Please pay " + (tk(total) || "your due amount") + " to keep your subscription running without a break.", eyebrow: "Payment due", title: first ? esc(first) + ", " + title : title.charAt(0).toUpperCase() + title.slice(1),
      intro: "A friendly reminder about the payment for your StreamX subscription. Your access is active, and paying on time keeps it running without a break." + (total ? "<br><br>Total due: <b style=\"color:#0e1129\">" + esc(tk(total)) + "</b>. You can pay online, from your balance or manually. Paying online clears it automatically." : ""),
      body: list,
      cta: [S + "/account/", "Open my account to pay"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! About my payment due for " + (one || "my subscription") + "."), "Message us on WhatsApp"],
      note: "Already paid? Thank you. If you paid manually, send us the transaction ID on WhatsApp and we will mark it paid. Sign in with <b style=\"color:#0e1129\">" + esc(d.email || "") + "</b> to see what is due." }),
    text: "Payment " + (d.stage === "pm1" ? "overdue" : d.stage === "p0" ? "due today" : "due soon") + "\n" + its.map((i) => i.service + (i.plan ? " (" + pn(i.plan) + ")" : "") + (i.amount ? " - " + tk(i.amount) : "") + (i.by ? " - pay by " + day(i.by) : "")).join("\n") + "\n\nPay in your account: " + S + "/account/\nHelp: https://wa.me/" + WA,
  };
};

/* Support changed the customer's name or mobile number. d = {email, name, changes:[[label, text]]}. Never contains secrets. */
const profileChanged = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0], list = (d.changes || []).filter(Boolean);
  return {
    subject: "Your StreamX account details were updated",
    html: layout({ req, preheader: "StreamX support updated your account details.", eyebrow: "Account update", title: first ? `${esc(first)}, your details were updated` : "Your details were updated",
      intro: "Our team updated the details on your StreamX account. Here is what changed:",
      body: rows(list),
      cta: [S + "/account/", "Open my account"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! I did not expect a change to my account details."), "This was not me? Message us"],
      note: "Your sign-in email (<b style=\"color:#0e1129\">" + esc(d.email || "") + "</b>) has not changed. You can edit your name and mobile number any time from My account → Edit profile." }),
    text: "StreamX support updated your account details:\n" + list.map((l) => `- ${l[0]}: ${l[1]}`).join("\n") + `\nOpen your account: ${S}/account/\nNot you? WhatsApp: https://wa.me/${WA}`,
  };
};

/* A login (password) for a delivered account was changed by StreamX. The password itself is never put in the email: it is shown in My account. d = {email, name, service} */
const loginUpdated = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0], svc = d.service || "your";
  return {
    subject: "Your " + svc + " login was updated",
    html: layout({ req, preheader: "The password for your " + svc + " account was updated.", eyebrow: "Account update", title: first ? `${esc(first)}, your ${esc(svc)} login was updated` : `Your ${esc(svc)} login was updated`,
      intro: "We updated the password for your " + esc(svc) + " account. Open My account to see the new login. If you are signed out on your devices, use it to sign in again.",
      cta: [S + "/account/", "See my new login"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! I need help signing in to my " + svc + " account."), "Need help? Message us"],
      note: "For your security we never put passwords in emails. Your login is always in My account." }),
    text: `We updated the password for your ${svc} account.\nSee the new login in My account: ${S}/account/\nNeed help? WhatsApp: https://wa.me/${WA}`,
  };
};

/* Security notice after a customer sets, changes or removes their password. d = {email, what: "set" | "changed" | "removed"} */
const passwordChanged = (req, d) => {
  const S = site(req), verb = d.what === "removed" ? "removed" : d.what === "changed" ? "changed" : "set";
  return {
    subject: "Your StreamX password was " + verb,
    html: layout({ req, preheader: "A password was " + verb + " on your StreamX account.", eyebrow: "Security", title: "Your password was " + verb,
      intro: verb === "removed" ? "The password on your StreamX account was removed. You can still sign in with an email code, a passkey, or your Google or Microsoft account." : "A password was " + verb + " on your StreamX account. You can now sign in with your email and this password, or keep using an email code.",
      cta: [S + "/account/", "Open my account"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! I did not change my password."), "This was not me? Message us"],
      note: "Account: <b style=\"color:#0e1129\">" + esc(d.email || "") + "</b>. If you did not do this, message us on WhatsApp straight away and we will secure your account." }),
    text: "A password was " + verb + " on your StreamX account (" + (d.email || "") + ").\nNot you? WhatsApp: https://wa.me/" + WA + "\n" + S + "/account/",
  };
};

/* A reward the customer claims themselves: "ready" (streak, birthday) and "expires soon" reminders. */
const rewardReady = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0];
  return {
    subject: `৳${d.amount} is ready for you to claim`,
    html: layout({ req, preheader: `${d.label}: tap Claim in My account to add ৳${d.amount} to your balance.`, eyebrow: "Reward", title: first ? `${esc(first)}, you have a reward` : "You have a reward",
      intro: "A reward is waiting for you. Tap Claim in My account to add it to your balance, then spend it on any plan. It stays available for 3 months.",
      body: rows([["Reward", d.label], ["Amount", "৳" + d.amount], ["Claim by", d.until]]),
      cta: [S + "/account/#rewards", "Claim my reward"],
      note: "Sign in with <b style=\"color:#0e1129\">" + esc(d.email || "") + "</b> and open Rewards." }),
    text: `${d.label}: ৳${d.amount} is ready to claim until ${d.until}. Open Rewards in your account and tap Claim: ${S}/account/#rewards`,
  };
};
const rewardExpiring = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0];
  return {
    subject: `Your ৳${d.amount} reward expires on ${d.until}`,
    html: layout({ req, preheader: `Claim it before ${d.until}.`, eyebrow: "Reward reminder", title: first ? `${esc(first)}, your reward is about to expire` : "Your reward is about to expire",
      intro: "You have a reward you have not claimed yet. It will expire soon, so tap Claim in My account to add it to your balance.",
      body: rows([["Reward", d.label], ["Amount", "৳" + d.amount], ["Expires", d.until]]),
      cta: [S + "/account/#rewards", "Claim now"],
      note: "Sign in with <b style=\"color:#0e1129\">" + esc(d.email || "") + "</b> and open Rewards." }),
    text: `Your ৳${d.amount} reward (${d.label}) expires on ${d.until}. Claim it in Rewards: ${S}/account/#rewards`,
  };
};

const emailChanged = (req, d) => {
  const S = site(req);
  return {
    subject: "The sign-in email on your StreamX account was changed",
    html: layout({ req, preheader: "StreamX support changed the sign-in email on your account.", eyebrow: "Account update", title: "Your sign-in email was changed",
      intro: "Our team changed the sign-in email on your StreamX account. Your orders, balance and reminders moved with it.",
      body: rows([["Previous email", d.oldEmail], ["New email", d.newEmail]]),
      cta: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! I did not ask to change my account email."), "This was not me? Message us"],
      note: "From now on sign in to StreamX with <b style=\"color:#0e1129\">" + esc(d.newEmail || "") + "</b>. This message was sent to your previous email so you always know about a change like this." }),
    text: `StreamX support changed the sign-in email on your account.\nPrevious email: ${d.oldEmail}\nNew email: ${d.newEmail}\nFrom now on sign in with the new email.\nNot you? WhatsApp: https://wa.me/${WA}`,
  };
};

/* Copy of an online order for the shop mailbox. paid=false means "order placed, payment pending". */
const orderCopy = (req, d) => {
  const list = [["Order reference", d.ref], ["Status", d.paid ? "PAID" : "Awaiting payment"], ["Amount", d.amount ? "৳" + d.amount : ""], ["Paid with", d.method], ["EPS transaction ID", d.eps], ["Date", d.date],
    ["Customer", d.name], ["Phone", d.phone], ["Email", d.email], ["Items", d.items], ["Customer note", d.note], ["Tip", d.tip], ["Environment", d.env]];
  return {
    subject: (d.paid ? "New paid order" : "New order placed") + (d.amount ? ` ৳${d.amount}` : "") + ` · ${d.name || d.ref}`,
    html: layout({ req, preheader: `${d.name || "A customer"} ordered ${d.items || "a subscription"}`, eyebrow: d.paid ? "Paid order" : "Order placed", title: d.paid ? "New paid order" : "New order (awaiting payment)",
      intro: d.paid ? "Payment confirmed by EPS. Deliver the subscription, then mark the order as delivered in the admin page (the customer gets an email automatically)." : "A customer started an online order. You will get another email when the payment is confirmed.",
      body: rows(list), cta: [site(req) + "/admin/", "Open admin"] }),
    text: list.filter((r) => r[1]).map((r) => r[0] + ": " + r[1]).join("\n"),
  };
};


/* Sent when the owner marks an online order as refunded. r = {amount, fee, method, account, ref, note} */
const refunded = (req, ord, r = {}) => {
  const S = site(req), lines = (Array.isArray(ord.lines) ? ord.lines : []).filter(Boolean), first = (ord.name || "").trim().split(/\s+/)[0];
  const ref = String(ord.mtid || "").slice(-8).toUpperCase(), tk = (n) => "৳" + Number(n).toLocaleString("en-US");
  const paid = lines.reduce((t, l) => t + (Number(l.price) > 0 ? Number(l.price) * (l.q || 1) : 0), 0), amt = Number(r.amount) || 0, fee = Number(r.fee) || 0;
  const day = new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 10) + " (Bangladesh time)";
  const refundRows = rows([["Order", "#" + ref], ["Amount paid", paid ? tk(paid) : ""], ["Refund charge", fee > 0 ? "− " + tk(fee) : ""], ["Amount refunded", amt > 0 ? tk(amt) : ""], ["Refunded to", [r.method, r.account].filter(Boolean).join(" · ")], ["Refund reference", r.ref || ""], ["Refund date", day]]);
  const you = rows([["Name", ord.name || ""], ["Email", ord.email || ""], ["Mobile", ord.phone || ""]]);
  const h = (t) => `<div style="font:800 12px ${FONT};letter-spacing:.12em;text-transform:uppercase;color:${C.mut};margin:18px 0 8px">${t}</div>`;
  return {
    subject: lines.length === 1 ? `Your ${lines[0].name} payment has been refunded` : "Your StreamX payment has been refunded",
    html: layout({ req, preheader: "We have refunded your payment. You are always welcome back.", eyebrow: "Refund processed", title: first ? `${esc(first)}, your payment is refunded` : "Your payment is refunded",
      intro: "We are sorry to see you go. We have refunded your payment, and the details are below. Thank you for giving StreamX a try." + (r.note ? "<br><br>" + esc(r.note) : ""),
      body: (lines.length ? items(lines, ["REFUNDED", "#e8ecff", "#c3ccf5", "#3b4bb8"]) : "") + h("Refund details") + refundRows + h("Your details") + you,
      cta: [S + "/", "Browse subscriptions"],
      cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! About my refunded order #" + ref), "Message us on WhatsApp"],
      note: "You are always welcome at StreamX. Whenever you would like to come back, we will be glad to help. If any detail above looks wrong, reply to this email or message us and we will check it right away. See our <a href=\"" + S + "/refund-policy/\" style=\"color:#0e1129;text-decoration:underline;font-weight:800\">refund policy</a>." }),
    text: `Your StreamX order #${ref} has been refunded.\n` + (amt > 0 ? `Amount refunded: ${tk(amt)}${fee > 0 ? ` (refund charge ${tk(fee)})` : ""}\n` : "") + ([r.method, r.account].filter(Boolean).length ? `Refunded to: ${[r.method, r.account].filter(Boolean).join(" ")}\n` : "") + (r.ref ? `Reference: ${r.ref}\n` : "") + `\nName: ${ord.name || ""}\nEmail: ${ord.email || ""}\nMobile: ${ord.phone || ""}\n\nYou are always welcome at StreamX.\nHelp: https://wa.me/${WA}`,
  };
};


/* Sent to the customer when they submit a manual payment (received, being checked) or when it could not be matched. d = {name, ref, total, method, tx, for, reason} */
const paymentReceived = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0], tk = (n) => "৳" + Number(n).toLocaleString("en-US");
  const tbl = rows([["Reference", "#" + String(d.ref || "").slice(-8).toUpperCase()], ["Amount", d.total ? tk(d.total) : ""], ["Paid with", d.method || ""], ["Transaction ID", d.tx || ""], ["For", d.for || ""]]);
  return {
    subject: "We received your payment · StreamX",
    html: layout({ req, preheader: "Your payment is being checked. We will activate your plan right after.", eyebrow: "Payment received", title: first ? `${esc(first)}, we have your payment details` : "We have your payment details",
      intro: "Thank you. We are checking your payment now, and your plan is activated as soon as it is confirmed. You will get another email from us when it is done. Checking usually takes a few hours, and sooner during the day.",
      body: tbl, cta: [S + "/account/", "Open my StreamX account"], cta2: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! About my payment, reference #" + String(d.ref || "").slice(-8).toUpperCase()), "Message us on WhatsApp"],
      note: "Your StreamX account opens with this email address. Sign in with it any time to see your plans." }),
    text: `We received your payment details.\nReference: #${String(d.ref || "").slice(-8).toUpperCase()}\n${d.total ? "Amount: " + tk(d.total) + "\n" : ""}Paid with: ${d.method || ""}\nTransaction ID: ${d.tx || ""}\n\nWe are checking it and will email you when your plan is active.\n${S}/account/`,
  };
};
const paymentRejected = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0];
  const tbl = rows([["Reference", "#" + String(d.ref || "").slice(-8).toUpperCase()], ["Paid with", d.method || ""], ["Transaction ID", d.tx || ""]]);
  return {
    subject: "We could not confirm your payment · StreamX",
    html: layout({ req, preheader: "We could not match your payment yet. Please message us.", eyebrow: "Payment not confirmed", title: first ? `${esc(first)}, we could not confirm your payment` : "We could not confirm your payment",
      intro: "We could not find a payment that matches the details below" + (d.reason ? " (" + esc(d.reason) + ")" : "") + ". If you did pay, please message us on WhatsApp with a screenshot of the payment and we will sort it out right away. Nothing has been charged by us.",
      body: tbl, cta: ["https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! About my payment, reference #" + String(d.ref || "").slice(-8).toUpperCase()), "Message us on WhatsApp"],
      note: "A payment can take a little while to show on our side, especially at night or on a bank transfer." }),
    text: `We could not confirm your payment (reference #${String(d.ref || "").slice(-8).toUpperCase()}, ${d.method || ""} ${d.tx || ""}).\nIf you paid, message us on WhatsApp with a screenshot and we will fix it.`,
  };
};

/* Sent to the buyer once a gift is paid: the private link, safe to forward. g = {code, service, plan, to_name, send_on} */
const giftReady = (req, g, buyerName) => {
  const S = site(req), first = (buyerName || "").trim().split(/\s+/)[0], url = S + "/gift/?c=" + g.code;
  return {
    subject: g.occasion === "newyear" ? `Your free ${g.service} gift is ready to share` : `Your ${g.service} gift is ready to send`,
    html: layout({ req, preheader: "Your private gift link is ready. Send it on WhatsApp.", eyebrow: g.occasion === "newyear" ? "New Year offer" : "Gift ready", title: g.occasion === "newyear" ? (first ? `${esc(first)}, you got one free!` : "You got one free!") : first ? `${esc(first)}, your gift is ready` : "Your gift is ready",
      intro: g.occasion === "newyear" ? "Happy New Year! Thanks for your order. As part of our New Year 2027 offer (buy 1 get 1 free), here is a second plan on us. Send the link below to anyone you like. They open it and claim it in their own StreamX account." : "Thank you! Send the link below to " + (g.to_name ? esc(g.to_name) : "the person you are gifting") + ". They open it, see your message and claim it in their own StreamX account." + (g.send_on ? " It opens on <b style=\"color:#0e1129\">" + esc(g.send_on) + "</b>, so they can open it from that day." : ""),
      body: items([{ name: g.service, plan: g.plan, q: 1 }], ["GIFT", "#fff3d1", "#f1d68a", "#8a5a00"]) + `<div style="height:14px"></div>` + rows([["Gift link", url]]),
      cta: ["https://wa.me/?text=" + encodeURIComponent("I got you a gift on StreamX \ud83c\udf81 Open it here: " + url), "Share on WhatsApp"],
      note: "Anyone with this link can claim the gift, so only send it to the person you chose. You can find it again anytime at " + esc(S) + "/gift/ after signing in." }),
    text: `Your ${g.service} gift (${g.plan}) is ready.\nSend this link to ${g.to_name || "them"}: ${url}\n` + (g.send_on ? `It opens on ${g.send_on}.\n` : "") + `Anyone with the link can claim it.`,
  };
};


/* Sent to the customer when an online renewal is paid: the same details as the receipt on the website, with a "Get receipt" button that opens the receipt page (a signed link:
   only this email can open it) and downloads the image. d = {mtid, key, email, name, phone, items:[{name,plan,q}], amount, method, txn, date, cashback} */
const renewalReceipt = (req, d) => {
  const S = site(req), first = (d.name || "").trim().split(/\s+/)[0], admin = !!d.admin;
  const link = admin ? (d.rx && d.rk ? `${S}/receipt.html?x=${encodeURIComponent(d.rx)}&k=${encodeURIComponent(d.rk)}&dl=1` : "") : `${S}/receipt.html?t=${encodeURIComponent(d.mtid)}&k=${encodeURIComponent(d.key)}&dl=1`;
  const money = (n) => "৳" + (Math.round(Number(n) * 100) / 100).toLocaleString("en-US", { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const list = (d.items || []).filter(Boolean), what = list.length === 1 ? list[0].name : "subscription";
  const mo = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const when = (() => { const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(d.date || "")); if (!m) return ""; const h = +m[4]; return +m[3] + " " + mo[+m[2] - 1] + " " + m[1] + ", " + (h % 12 || 12) + ":" + m[5] + " " + (h < 12 ? "AM" : "PM"); })();
  const dayTxt = (iso) => { const x = new Date(iso + "T00:00:00Z"); return isNaN(x) ? iso : x.getUTCDate() + " " + mo[x.getUTCMonth()] + " " + x.getUTCFullYear(); };
  const un = Array.isArray(d.until) ? d.until : [];
  const dueAmt = Number(d.dueAmt) > 0 ? Number(d.dueAmt) : 0, amtLab = Number(d.amount) > 0 ? "Amount " + (admin ? "received" : "paid") : dueAmt ? "Payment due" : "", amtVal = Number(d.amount) > 0 ? Number(d.amount) : dueAmt;
  const rw = Array.isArray(d.rewards) ? d.rewards : [], why = rw.length === 1 ? String(rw[0].n || "") : rw.length > 1 ? "On-time cashback and streak rewards" : (d.cashbackWhy || "");
  const F = "Manrope,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif", NAVY = "#0e1129", MUT = "#6b7490";
  const dash = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:2px dashed #d5daea;font-size:0;line-height:0;height:1px">&nbsp;</td></tr></table>';
  const lab = (t) => `<div style="font:700 12px/16px ${F};letter-spacing:.6px;color:${MUT};text-transform:uppercase">${t}</div>`;
  const gap = (h) => `<div style="height:${h}px;line-height:${h}px;font-size:0">&nbsp;</div>`;
  const row = (k, v) => `<tr><td style="padding:11px 0;font:600 15px/20px ${F};color:${MUT}">${esc(k)}</td><td align="right" style="padding:11px 0 11px 16px;font:700 15px/20px ${F};color:${NAVY}">${esc(v)}</td></tr>`;
  const itemLines = list.map((it) => `<div style="font:700 17px/24px ${F};color:${NAVY}">${esc(it.name)}${it.plan ? " (" + esc(pn(it.plan)) + ")" : ""} x${Number(it.q) || 1}</div>`).join("");
  const valid = un.map((u) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px;background:#e9f7f0;border:1.5px solid #bfe6d3;border-radius:14px"><tr><td style="padding:15px 18px;font:700 15px/20px ${F};color:#17855a">${un.length > 1 ? "Valid until &middot; " + esc(u.service) : "Valid until"}</td><td align="right" style="padding:15px 18px;font:800 17px/20px ${F};color:#17855a">${esc(dayTxt(u.end))}</td></tr></table>`).join("") + (admin && (d.by || d.was) ? `<div style="font:600 13px/19px ${F};color:${MUT};margin-top:9px">${d.by ? "Extended by " + esc(d.by) : "Extended"}${d.was ? " &middot; previously " + esc(dayTxt(d.was)) : ""}</div>` : "");
  const payList = (d.method ? row("Paid with", d.method) : "") + (d.txn ? row("Transaction ID", d.txn) : "");
  const payRows = payList ? gap(20) + dash + gap(6) + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${payList}</table>` : "";
  const dueBox = admin && dueAmt && Number(d.amount) > 0 ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px;background:#fdecee;border:1.5px solid #f3c1c8;border-radius:14px"><tr><td style="padding:15px 18px;font:700 15px/20px ${F};color:#b4232f">Payment due</td><td align="right" style="padding:15px 18px;font:800 17px/20px ${F};color:#b4232f">${esc(money(dueAmt))}${d.dueBy ? " by " + esc(dayTxt(d.dueBy)) : ""}</td></tr></table>` : "";
  const cash = d.cashback > 0 ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fff6dd" style="margin-top:18px;background:#fff6dd;background-image:linear-gradient(135deg,#fff3d1,#fffaf0);border:1.5px solid #f1d68a;border-radius:18px"><tr>
      <td class="cw" width="84" style="padding:18px 0 18px 18px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="cb" width="56" height="56" align="center" valign="middle" bgcolor="#e8b83c" style="width:56px;height:56px;border-radius:28px;background:#e8b83c;background-image:linear-gradient(135deg,#f7d56b,#d99a1e);font:800 30px/56px ${F};color:#7a4d00">&#2547;</td></tr></table></td>
      <td style="padding:18px 8px 18px 14px"><div style="font:800 17px/22px ${F};color:#8a5a00">Cashback earned</div>${why ? `<div style="font:600 13px/18px ${F};color:#a57a2a;margin-top:3px">${esc(why)}</div>` : ""}</td>
      <td align="right" style="padding:18px 18px 18px 6px"><div class="ca" style="font:800 26px/30px ${F};color:#8a5a00;white-space:nowrap">${esc(money(d.cashback))}</div><div style="font:700 12px/18px ${F};color:#a57a2a;margin-top:2px">&#10003; Added to your wallet</div></td></tr></table>` : "";
  const nudge = admin && !(d.cashback > 0) ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eaeefa" style="margin-top:18px;background:#eaeefa;border:1.5px solid #d5daea;border-radius:18px"><tr>
      <td class="cw" width="84" style="padding:18px 0 18px 18px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="cb" width="56" height="56" align="center" valign="middle" bgcolor="#c9d1ea" style="width:56px;height:56px;border-radius:28px;background:#c9d1ea;background-image:linear-gradient(135deg,#dbe1f4,#b3bde0);font:800 30px/56px ${F};color:#3a4468">&#2547;</td></tr></table></td>
      <td style="padding:18px 20px 18px 14px"><div style="font:800 17px/22px ${F};color:${NAVY}">Earn cashback on your next renewal</div><div style="font:600 13px/19px ${F};color:${MUT};margin-top:4px">Renew on time and pay online or from your StreamX balance to get cashback rewards.</div></td></tr></table>` : "";
  const acct = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="margin-top:18px;background:#fff;border:1.5px solid #dde2f0;border-radius:20px"><tr>
      <td class="ac" style="padding:24px 8px 24px 26px"><div style="font:700 12px/16px ${F};letter-spacing:2px;color:${MUT}">YOUR ACCOUNT</div><div style="font:800 21px/27px ${F};color:${NAVY};margin-top:6px">Manage your subscription</div><div style="font:600 14px/20px ${F};color:${MUT};margin-top:4px">Renewals, wallet and cashback</div>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:14px"><tr><td bgcolor="#f3f5fb" style="background:#f3f5fb;border-radius:18px;padding:9px 16px;font:700 14px/18px ${F}"><a href="${esc(S)}/account/" style="color:${NAVY};text-decoration:none">streamx.bd/account</a></td></tr></table></td>
      <td class="qc" width="136" align="right" style="padding:20px 18px 20px 0"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#ffffff" style="background:#fff;border:1.5px solid #dde2f0;border-radius:16px;padding:10px"><a href="${esc(S)}/account/"><img src="${esc(S)}/assets/img/account-qr.png" class="qr" width="96" height="96" alt="Scan to open your StreamX account" style="display:block;border:0"></a></td></tr></table></td></tr></table>`;
  const btn = (href, label, primary) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px"><tr><td align="center" bgcolor="${primary ? "#171b3a" : "#ffffff"}" style="background:${primary ? "#171b3a" : "#ffffff"};border:1.5px solid ${primary ? "#171b3a" : "#dde2f0"};border-radius:14px"><a href="${esc(href)}" style="display:block;padding:15px 20px;font:800 16px/20px ${F};color:${primary ? "#ffffff" : NAVY};text-decoration:none">${label}</a></td></tr></table>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Renewal receipt</title><style>@media only screen and (max-width:480px){.px{padding-left:18px!important;padding-right:18px!important}.cw{width:62px!important}.cb{width:46px!important;height:46px!important;border-radius:23px!important;font-size:24px!important;line-height:46px!important}.ca{font-size:22px!important}.qr{width:76px!important;height:76px!important}.qc{width:104px!important}.nw{white-space:normal!important}.ac{padding-left:18px!important}.hr{font-size:10px!important;letter-spacing:.5px!important}.lg{width:44px!important;height:44px!important}}</style></head>
<body style="margin:0;padding:0;background:#e8ebf4;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Your ${esc(what)} renewal is confirmed. Your receipt is ready to download.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#e8ebf4" style="background:#e8ebf4"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#f3f5fb;border-radius:22px;overflow:hidden" bgcolor="#f3f5fb">
<tr><td class="px" bgcolor="#11142d" style="background:#11142d;background-image:linear-gradient(135deg,#171b3a,#0b0d22);padding:30px 30px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td class="cw" width="64" valign="middle"><a href="${esc(S)}/" style="text-decoration:none"><img class="lg" src="${esc(S)}/assets/img/brand/logo.png" width="52" height="52" alt="StreamX" style="display:block;border-radius:12px;border:0"></a></td>
    <td valign="middle"><a href="${esc(S)}/" style="text-decoration:none"><div style="font:800 24px/28px ${F};color:#ffffff">StreamX</div><div style="font:600 14px/18px ${F};color:#9aa4c7">streamx.bd</div></a></td>
    <td class="hr" align="right" valign="middle" style="font:800 12px/16px ${F};letter-spacing:1px;color:#ff9a8f">${admin ? "SUBSCRIPTION EXTENDED" : "RENEWAL RECEIPT"}</td></tr></table></td></tr>
<tr><td class="px" style="padding:30px 30px 8px">
  <div style="font:600 16px/25px ${F};color:#3a4468">${first ? "Hi " + esc(first) + ", thank" : "Thank"} you ${admin ? "for staying" : "for renewing"} with StreamX. Your ${esc(what)} has been extended and your login stays the same.</div>
  ${gap(22)}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
    <td valign="top" width="52%">${lab("Billed to")}<div style="font:800 19px/26px ${F};color:${NAVY};margin-top:6px">${esc(d.name || "")}</div><div style="font:600 14px/21px ${F};color:#3a4468;word-break:break-all">${esc(d.email || "")}</div><div style="font:600 14px/21px ${F};color:#3a4468">${esc(d.phone || "")}</div></td>
    <td valign="top" align="right">${d.mtid ? lab("Order reference") + `<div style="font:700 14px/20px ${F};color:${NAVY};margin-top:6px">${esc(d.mtid)}</div><div style="height:14px;line-height:14px;font-size:0">&nbsp;</div>` : ""}${lab("Date")}<div style="font:700 14px/20px ${F};color:${NAVY};margin-top:6px">${esc(when)}</div></td></tr></table>
  ${gap(22)}${dash}${gap(24)}
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    <td width="44" height="44" align="center" valign="middle" bgcolor="#2cb67d" style="width:44px;height:44px;border-radius:22px;background:#2cb67d;font:800 24px/44px ${F};color:#fff">&#10003;</td>
    <td style="padding-left:16px;font:800 26px/32px ${F};color:${NAVY}">${admin ? "Subscription extended" : "Renewal successful"}</td></tr></table>
  ${amtLab ? gap(22) + lab(amtLab) + `<div style="font:800 46px/54px ${F};color:${NAVY};margin-top:4px">${esc(money(amtVal))}</div>${gap(20)}` : gap(24)}${dash}${gap(22)}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td>${lab("Items")}</td><td align="right"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#e3f6ee" style="background:#e3f6ee;border-radius:13px;padding:5px 12px;font:800 11px/14px ${F};letter-spacing:1px;color:#17855a">${admin ? "EXTENDED" : "RENEWED"}</td></tr></table></td></tr></table>
  <div style="margin-top:8px">${itemLines}</div>${valid}
  ${payRows}${dueBox}
  ${cash}${nudge}${acct}
  ${gap(22)}${admin && !link ? btn(S + "/account/", "Open my account", true) + btn("https://wa.me/" + WA + "?text=" + encodeURIComponent("Hi StreamX! About my extended " + what + " subscription."), "Message us on WhatsApp", false) : btn(link, "Get receipt", true) + btn(S + "/account/", "Open my account", false)}
  ${gap(26)}
  <div style="text-align:center;font:600 14px/22px ${F};color:${MUT}">Thank you for choosing StreamX<br>Questions? <a href="https://wa.me/${WA}" style="color:${MUT};text-decoration:underline">WhatsApp us at +${WA}</a></div>
  ${gap(18)}
  <div style="text-align:center;font:500 12px/18px ${F};color:#8d95b0">${admin && !link ? "Sign in with this email address (<b>" + esc(d.email || "") + "</b>) to see your expiry date and renew any time. Something not right? Reply to this email or message us and we will check it right away." : "Tap <b>Get receipt</b> to download this receipt as an image. Keep this email private: the link opens a receipt with your name and contact details on it."}</div>
  ${gap(26)}
</td></tr></table></td></tr></table></body></html>`;
  return {
    subject: `Renewal confirmed: your ${what} receipt`,
    html,
    text: `Your ${what} renewal is confirmed.\n` + (un.length ? "Valid until: " + un.map((u) => dayTxt(u.end)).join(", ") + "\n" : "") + `Amount paid: ${money(d.amount)}\nPaid with: ${d.method || ""}\nTransaction ID: ${d.txn || ""}\nOrder reference: ${d.mtid}\n` + (d.cashback > 0 ? `Cashback earned: ${money(d.cashback)} (added to your wallet)\n` : "") + `\nGet your receipt: ${link}\nYour account: ${S}/account/\nHelp: https://wa.me/${WA}`,
  };
};

module.exports = { paymentReceived, paymentRejected, renewalReceipt, giftReady, accessEnded, payDueReminder, send, layout, signIn, delivered, activated, extended, refunded, profileChanged, loginUpdated, passwordChanged, rewardReady, rewardExpiring, emailChanged, orderCopy, esc, site };
