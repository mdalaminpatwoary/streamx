/* What the chat assistant knows about HOW StreamX works (accounts, balance, rewards, sign-in, help).
   Prices, plans, FAQ and policies come from catalog.js / faq.js / policies.js, and the reward amounts come from api/_rewards.js, so those stay in sync by themselves.
   Latest news and offers come from Admin -> Announcements (the assistant reads them live).
   WHEN YOU CHANGE HOW A FEATURE WORKS, update the matching line here and deploy: the assistant then answers with the new behaviour. */
var CHAT_KNOWLEDGE = [
  ["Sign in", "Customers sign in at streamx.bd/account with a one-time code sent to their email, or with Google. After the first sign-in they can switch on passkey sign-in (fingerprint or Face ID) from the Sign in faster card or from Edit profile. No password is needed for the StreamX account."],
  ["Where to find the login details", "After a purchase is delivered, the login details for every plan are in My account, under Subscriptions. Each plan shows the account email or number, the profile name and PIN where there is one, and how many devices are allowed."],
  ["Netflix asks for a sign-in code", "On the Netflix sign-in screen tap Get Help, then Use password instead, and enter the account password. Never share the password with anyone."],
  ["Balance (store credit)", "Balance is store credit that works only on StreamX and cannot be withdrawn as cash. Customers add it in My account, Billing, either online (credited automatically) or by sending bKash, Nagad, Rocket, Upay or Tap money and entering the Transaction ID, which StreamX approves. At checkout choose Pay with balance."],
  ["Auto-renew", "Auto-renew is off until the customer switches it on for a plan in My account, Billing. On the plan's last day it renews from the balance if the balance covers the price. If the balance is too low the plan simply ends and nothing is charged. Without auto-renew a plan never renews by itself."],
  ["On-time renewal cashback", "Renewing a plan while it is still running (or on its last day) gives cashback as balance when you pay online or from your balance (not for manual bKash, Nagad or bank payments): 2% at Starter, 3% at Pro (from ৳5,000 spent in 365 days) and 5% at Elite (from ৳10,000 spent in 365 days). Your level is based on what you have spent in the last 365 days, new purchases and renewals alike, and money added to your balance; each payment counts for 365 days (paying from your balance is not counted again). There is no yearly reset. My account shows your level."],
  ["Edit profile", "In My account, Edit profile, customers can add their WhatsApp number (we never send an OTP to it), an optional WhatsApp username, and optional gender and birth date. The WhatsApp number is how the team reaches them for order and renewal updates."],
  ["Support", "The assistant answers instantly. For anything it cannot confirm, or for account problems, customers message the team on WhatsApp +880 1312-850241."],
  ["Gift cards and prepaid plans", "Gift cards are delivered as a code in My account. Prepaid plans show their monthly schedule in Billing."]
];
if (typeof module !== "undefined") module.exports = CHAT_KNOWLEDGE;
