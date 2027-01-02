-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Row Level Security is ON and there are NO public policies, so only the server (service key) can read or write.

create table if not exists public.subscriptions (
  id          bigint generated always as identity primary key,
  email       text not null,
  name        text,
  phone       text,
  service     text not null,
  plan        text not null,
  months      int  not null check (months between 1 and 60),
  start_date  date not null,
  end_date    date not null,
  source      text not null default 'admin',   -- 'admin' or 'online'
  order_ref   text,
  line_idx    int,
  notes       text,
  created_at  timestamptz not null default now(),
  unique (order_ref, line_idx)
);
-- Login details of the delivered account (password is stored encrypted by the server)
alter table public.subscriptions add column if not exists acct_email text;
alter table public.subscriptions add column if not exists acct_pass  text;
alter table public.subscriptions add column if not exists acct_otp   boolean not null default false;
alter table public.subscriptions add column if not exists acct_profile text;
alter table public.subscriptions add column if not exists acct_pin     text;
alter table public.subscriptions add column if not exists acct_mode    text;
alter table public.subscriptions add column if not exists acct_phone   text;
alter table public.subscriptions add column if not exists acct_family  text;
alter table public.subscriptions add column if not exists vpn_required boolean not null default false;
alter table public.subscriptions add column if not exists vpn_country  text;
alter table public.subscriptions add column if not exists gift_code    text;
alter table public.subscriptions add column if not exists gift_region  text;
alter table public.subscriptions add column if not exists gift_amount  text;
alter table public.subscriptions add column if not exists acct_devices    jsonb;
alter table public.subscriptions add column if not exists acct_changed_at timestamptz;
alter table public.subscriptions add column if not exists acct_change     text;
alter table public.subscriptions add column if not exists acct_seen_at    timestamptz;
create index if not exists subscriptions_email_idx on public.subscriptions (email);

create table if not exists public.orders (
  mtid        text primary key,
  email       text not null,
  name        text,
  phone       text,
  lines       jsonb not null,
  paid        boolean not null default false,
  paid_at     timestamptz,
  delivery    text not null default 'pending',
  delivered_at timestamptz,
  created_at  timestamptz not null default now()
);
-- For projects created before delivery tracking:
alter table public.orders add column if not exists paid boolean not null default false;
alter table public.orders add column if not exists paid_at timestamptz;
alter table public.orders add column if not exists delivery text not null default 'pending';
alter table public.orders add column if not exists delivered_at timestamptz;

create table if not exists public.login_links (
  email       text primary key,
  sent_at     timestamptz not null default now()
);

-- One-time sign-in codes (6 digits, stored only as a keyed hash).
create table if not exists public.login_codes (
  email       text primary key,
  code_hash   text not null,
  expires_at  timestamptz not null,
  tries       int  not null default 0,
  sent_at     timestamptz not null default now()
);

alter table public.subscriptions enable row level security;
alter table public.orders        enable row level security;
alter table public.login_links   enable row level security;
alter table public.login_codes   enable row level security;

-- Let the server (service_role) use these tables. Needed because "Grant API access to new tables automatically" was off.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.subscriptions, public.orders, public.login_links, public.login_codes to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Notice board (admin announcements shown to every customer; only raises the bell count, never pops up)
create table if not exists public.notices (
  id         bigint generated always as identity primary key,
  title      text not null,
  message    text not null default '',
  kind       text not null default 'info',   -- info | offer | maintenance | important
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notices enable row level security;
grant select, insert, update, delete on public.notices to service_role;
grant usage, select on all sequences in schema public to service_role;

-- Customer profile (display name and photo) edited from My account.
create table if not exists public.profiles (
  email      text primary key,
  name       text,
  picture    text,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security; -- no policies: only the server (service key) can read or write
grant select, insert, update, delete on public.profiles to service_role;

-- Wishlist and watched titles (one status per title per customer). Run this once in the Supabase SQL Editor.
create table if not exists public.watchlist (
  email text not null,
  kind text not null check (kind in ('movie','tv')),
  tmdb_id integer not null,
  status text not null check (status in ('wish','watched')),
  title text,
  poster text,
  year text,
  rating numeric,
  added_at timestamptz not null default now(),
  primary key (email, kind, tmdb_id)
);
create index if not exists watchlist_email_idx on public.watchlist (email, added_at desc);
alter table public.watchlist enable row level security; -- no policies: only the server (service key) can read or write
grant select, insert, update, delete on public.watchlist to service_role;
notify pgrst, 'reload schema';

-- Sign-in log (one row per successful sign-in). Run once in the Supabase SQL Editor.
create table if not exists public.login_events (
  id bigint generated always as identity primary key,
  email text not null,
  method text not null,
  created_at timestamptz not null default now()
);
create index if not exists login_events_email_idx on public.login_events (email, created_at desc);
alter table public.login_events enable row level security; -- no policies: only the server (service key) can read or write
grant select, insert on public.login_events to service_role;
grant usage, select on all sequences in schema public to service_role;
notify pgrst, 'reload schema';

alter table public.login_events add column if not exists name text;
notify pgrst, 'reload schema';

-- Payment details for purchases the admin adds by hand (shown in the customer's Orders tab). Run once.
alter table public.subscriptions add column if not exists price numeric;
alter table public.subscriptions add column if not exists pay_method text;
alter table public.subscriptions add column if not exists txn_id text;
notify pgrst, 'reload schema';

-- Where an admin-added purchase came from (WhatsApp, Facebook, Instagram...). Run once.
alter table public.subscriptions add column if not exists channel text;
notify pgrst, 'reload schema';

-- Customer mobile number on the profile (required when an account is first set up).
alter table public.profiles add column if not exists phone text;
notify pgrst, 'reload schema';

-- Customer reviews (managed from Admin → Reviews). The 8 demo reviews are inserted once so you can delete them from the admin page.
create table if not exists public.reviews (
  id         bigint generated always as identity primary key,
  name       text not null,
  role       text not null default '',
  company    text not null default '',
  loc        text not null default '',
  services   jsonb not null default '[]',
  rating     int  not null default 5,
  body       text not null,
  photo      text not null default '',
  proof_kind text not null default '',   -- '' | 'image' | 'link'  (the "View original review" proof)
  proof_url  text not null default '',   -- link to the original review (kind = link)
  proof_img  text not null default '',   -- screenshot of the original review, stored as a small JPEG data URL (kind = image)
  has_img    boolean not null default false,
  popular    boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
grant select, insert, update, delete on public.reviews to service_role;
grant usage, select on all sequences in schema public to service_role;
insert into public.reviews (name, role, company, loc, services, rating, body, popular)
select * from (values
  ('Rafiq Hasan','Software Engineer','CodeNest Technologies','Dhaka','["Netflix","Spotify"]'::jsonb,5,'Got my Netflix in 5 minutes. Very fast and honest service. Highly recommended!',true),
  ('Tania Akter','University Student','','Chattogram','["Spotify"]'::jsonb,5,'Spotify price is great and support replied quickly on WhatsApp. Smooth payment with bKash.',false),
  ('Sabbir Mahmud','Video Editor','FrameLab Studio','Dhaka','["YouTube Premium","CapCut"]'::jsonb,5,'YouTube Premium works perfectly. I renewed for 12 months and saved a lot.',true),
  ('Nusrat Jahan','Medical Student','','Sylhet','["ChatGPT"]'::jsonb,5,'Bought ChatGPT for my studies. Delivery was instant and the team is very polite.',true),
  ('Imran Khan','Business Owner','Khan Traders','Dhaka','["Entertainment Combo"]'::jsonb,4,'Good prices and clear process. Had a small issue, they replaced it within minutes.',false),
  ('Mehjabin Sultana','Boutique Owner','Mehjabin''s Boutique','Khulna','["Canva"]'::jsonb,5,'Canva for my small business. Trusted seller, 24/7 support is real.',true),
  ('Fahim Rahman','Graphic Designer','Studio Fahim','Rajshahi','["CapCut","Canva"]'::jsonb,5,'Bought Canva and CapCut together. Genuine service and very fair price.',false),
  ('Sadia Islam','Digital Marketer','GrowMore Agency','Dhaka','["Disney+"]'::jsonb,5,'Fast reply even late at night. My Disney+ account was ready in minutes.',false)
) as d(name, role, company, loc, services, rating, body, popular)
where not exists (select 1 from public.reviews);

-- Public notice board (/notices/): more types, pinned posts and an optional link
alter table public.notices add column if not exists pinned     boolean not null default false;
alter table public.notices add column if not exists link       text    not null default '';
alter table public.notices add column if not exists link_label text    not null default '';

-- Coupon codes (managed from Admin → Coupons). The discount is calculated on the server at checkout.
create table if not exists public.coupons (
  id           bigint generated always as identity primary key,
  code         text not null unique,                 -- stored in capitals, e.g. EID10
  kind         text not null default 'percent',      -- percent | fixed
  value        int  not null,                        -- percent (1-100) or taka off
  max_discount int  not null default 0,              -- cap for percent coupons (0 = no cap)
  min_order    int  not null default 0,              -- minimum cart subtotal in taka (0 = none)
  max_uses     int  not null default 0,              -- total paid uses allowed (0 = unlimited)
  per_email    boolean not null default true,        -- one use per customer email
  services     jsonb not null default '[]',          -- limit to these services (empty = whole cart)
  expires_at   timestamptz,
  active       boolean not null default true,
  note         text not null default '',
  created_at   timestamptz not null default now()
);
alter table public.coupons enable row level security;
grant select, insert, update, delete on public.coupons to service_role;
grant usage, select on all sequences in schema public to service_role;
alter table public.orders add column if not exists coupon   text;
alter table public.orders add column if not exists discount int not null default 0;

-- Reviews: student / institution, country, expatriate and an uploaded customer photo
alter table public.reviews add column if not exists kind        text    not null default 'pro';   -- pro | student
alter table public.reviews add column if not exists institution text    not null default '';
alter table public.reviews add column if not exists country     text    not null default '';      -- 2-letter code, e.g. BD, GB, AE
alter table public.reviews add column if not exists expat       boolean not null default false;   -- Bangladeshi living abroad
alter table public.reviews add column if not exists photo_img   text    not null default '';      -- uploaded customer photo (small JPEG data URL)
alter table public.reviews add column if not exists has_photo   boolean not null default false;

-- Manual IDs (1, 2, 3, ...) for purchases added by hand with "Add subscription". Run once in the Supabase SQL Editor.
alter table public.subscriptions add column if not exists manual_id text;
create unique index if not exists subscriptions_manual_id_key on public.subscriptions (manual_id) where manual_id is not null;
with n as (select id, row_number() over (order by id) rn from public.subscriptions where source = 'admin' and manual_id is null)
update public.subscriptions s set manual_id = ((select coalesce(max(manual_id::int), 0) from public.subscriptions where manual_id is not null) + n.rn)::text from n where s.id = n.id;

-- Partial refunds after delivery (admin records the amount returned to the customer)
alter table public.subscriptions add column if not exists refund_amount numeric(12,2);
alter table public.subscriptions add column if not exists refund_method text;
alter table public.subscriptions add column if not exists refund_note   text;
alter table public.subscriptions add column if not exists refunded_at   timestamptz;

-- Admin login limiter: remembers wrong admin-key attempts per address (8 in 15 minutes locks that address out)
create table if not exists public.admin_attempts (
  ip       text primary key,
  n        int  not null default 1,
  first_at timestamptz not null default now()
);
alter table public.admin_attempts enable row level security;
grant select, insert, update, delete on public.admin_attempts to service_role;

-- Reviews sent from the website: they wait for approval in Admin → Reviews and only then appear (and count toward the star rating).
alter table public.reviews add column if not exists source   text    not null default 'admin';   -- 'admin' = posted by you | 'site' = sent by a visitor
alter table public.reviews add column if not exists approved boolean not null default true;      -- visitor reviews are saved as false until you approve them
alter table public.reviews add column if not exists contact  text    not null default '';        -- optional phone / email, private, only for you to check the purchase
notify pgrst, 'reload schema';

-- ── Balance (store credit) ───────────────────────────────────────────────────────────────────────────
-- Run this block once in the Supabase SQL Editor. Balance can only be spent on StreamX; every change is one row in wallet_ledger.
create table if not exists public.wallet_ledger (
  id         bigserial primary key,
  email      text not null,
  amount     numeric(12,2) not null,           -- taka, to the paisa: + added, - spent
  kind       text not null,                    -- topup | spend | refund | adjust | cashback
  ref        text not null default '',         -- order number or request id, so the same payment can never be counted twice
  note       text not null default '',
  created_at timestamptz not null default now()
);
create unique index if not exists wallet_ledger_ref on public.wallet_ledger (kind, ref) where ref <> '';
create index if not exists wallet_ledger_email on public.wallet_ledger (email, id desc);

create table if not exists public.wallet_requests (   -- "I paid you manually" requests, waiting for your approval in Admin → Balance
  id          bigserial primary key,
  email       text not null,
  amount      integer not null,
  method      text not null default '',
  trx_id      text not null,
  from_number text not null default '',
  status      text not null default 'pending',        -- pending | approved | rejected
  note        text not null default '',
  created_at  timestamptz not null default now(),
  decided_at  timestamptz
);
create unique index if not exists wallet_requests_trx on public.wallet_requests (lower(trx_id)) where status <> 'rejected';
alter table public.wallet_ledger   enable row level security;   -- no policies: only the server (service key) can read or write
alter table public.wallet_requests enable row level security;
grant select, insert, update, delete on public.wallet_ledger, public.wallet_requests to service_role;
grant usage, select on sequence public.wallet_ledger_id_seq, public.wallet_requests_id_seq to service_role;

create or replace function public.wallet_balance(p_email text) returns numeric
language sql stable as $$ select coalesce(sum(amount), 0)::numeric from public.wallet_ledger where email = lower(p_email) $$;

-- Adds or spends in one safe step: locks the customer's balance, refuses to go below zero, and ignores a repeated ref.
create or replace function public.wallet_post(p_email text, p_amount numeric, p_kind text, p_ref text, p_note text) returns jsonb
language plpgsql as $$
declare e text := lower(p_email); bal numeric;
begin
  perform pg_advisory_xact_lock(hashtext('wallet:' || e));
  bal := public.wallet_balance(e);
  if p_ref <> '' and exists (select 1 from public.wallet_ledger where kind = p_kind and ref = p_ref) then
    return jsonb_build_object('ok', true, 'dup', true, 'balance', bal);
  end if;
  if p_amount < 0 and bal + p_amount < 0 then
    return jsonb_build_object('ok', false, 'balance', bal);
  end if;
  insert into public.wallet_ledger (email, amount, kind, ref, note) values (e, p_amount, p_kind, coalesce(p_ref, ''), coalesce(p_note, ''));
  return jsonb_build_object('ok', true, 'balance', bal + p_amount);
end $$;
revoke execute on function public.wallet_balance(text), public.wallet_post(text, numeric, text, text, text) from public, anon, authenticated;
grant execute on function public.wallet_balance(text), public.wallet_post(text, numeric, text, text, text) to service_role;

-- Balances of many customers in one call (the Reminders list used one call per customer).
create or replace function public.wallet_balances(p_emails text[]) returns table(email text, bal numeric)
language sql stable as $$ select l.email, sum(l.amount)::numeric from public.wallet_ledger l where l.email = any (select lower(x) from unnest(p_emails) x) group by l.email $$;
revoke execute on function public.wallet_balances(text[]) from public, anon, authenticated;
grant execute on function public.wallet_balances(text[]) to service_role;

alter table public.orders add column if not exists paid_with text;   -- 'balance' when the customer paid from their balance
notify pgrst, 'reload schema';

-- Auto-renew from balance: the customer switches it on per subscription; a daily job renews it on its last day if the balance covers the price.
alter table public.subscriptions add column if not exists auto_renew boolean not null default false;
notify pgrst, 'reload schema';

-- Admin fingerprint (passkey) sign-in: one row per registered device. Only a public key is stored.
create table if not exists public.admin_passkeys (
  id text primary key,
  pub text not null,
  name text,
  created_at timestamptz not null default now()
);
alter table public.admin_passkeys enable row level security;
revoke all on public.admin_passkeys from anon, authenticated;
grant all on public.admin_passkeys to service_role;
notify pgrst, 'reload schema';

-- Product overrides edited from Admin > Products (price, on/off, badge). The catalog file stays the default.
create table if not exists public.catalog_overrides (
  key text primary key,            -- "Product|Variant|Plan" for a plan, "Product|Variant|*" for a variant badge
  price integer,                   -- BDT, null = use the catalog price
  off boolean not null default false,
  badge text,
  updated_at timestamptz not null default now()
);
alter table public.catalog_overrides enable row level security;
revoke all on public.catalog_overrides from anon, authenticated;
grant all on public.catalog_overrides to service_role;
notify pgrst, 'reload schema';

-- Renewal reminders (Admin > Reminders): edited message texts and what was already sent
create table if not exists public.reminder_templates (
  stage      text primary key,                 -- d7 | d1 | d0 | dm1 (older: d3)
  body       text not null,
  updated_at timestamptz not null default now()
);
create table if not exists public.reminder_log (
  key        text not null,                    -- email|expiry date|stage
  channel    text not null,                    -- wa | email | bell
  email      text not null default '',
  end_date   date,
  stage      text not null default '',
  services   text not null default '',
  price      numeric,
  sent_at    timestamptz not null default now(),
  primary key (key, channel)
);
create index if not exists reminder_log_email on public.reminder_log (email, channel);
alter table public.reminder_templates enable row level security;
alter table public.reminder_log enable row level security;
grant select, insert, update, delete on public.reminder_templates to service_role;
grant select, insert, update, delete on public.reminder_log to service_role;

-- First slot (the customer who gets the OTP for a shared account), marked in Admin > Active Users
alter table public.subscriptions add column if not exists first_slot boolean not null default false;

-- Replace account: history of account replacements (date, reason, old and new account with the middle hidden; never a password or PIN)
create table if not exists public.replacements (
  id          bigint generated always as identity primary key,
  sub_id      bigint,
  email       text not null,               -- the customer
  service     text not null default '',
  plan        text,
  reason      text,
  note        text,
  old_account text,                        -- masked, e.g. fr***@fldubai.com
  new_account text,                        -- masked
  by_admin    text,
  created_at  timestamptz not null default now()
);
create index if not exists replacements_email on public.replacements (email, service);
alter table public.replacements enable row level security;
grant select, insert, update, delete on public.replacements to service_role;
grant usage, select on all sequences in schema public to service_role;

-- WhatsApp profile name of a customer, entered by the admin (never shown to the customer).
alter table public.profiles add column if not exists wa_name text;

-- Chat channels a customer chose in My account: Facebook / Instagram usernames and the channel they prefer (whatsapp, messenger, instagram).
alter table public.profiles add column if not exists fb_name text;
alter table public.profiles add column if not exists ig_name text;
alter table public.profiles add column if not exists chat_pref text;

-- Staff-only flag (watch / problem) and note about a customer, entered by the admin (never shown to the customer).
alter table public.profiles add column if not exists admin_flag text;
alter table public.profiles add column if not exists admin_note text;
alter table public.profiles add column if not exists admin_note_at timestamptz;

-- Account vault: single-slot accounts (e.g. Netflix Single Slot) waiting for their next customer.
-- needs_password = just returned, change the password on the service then enter it in Admin > Vault; ready = delivered automatically to the next buyer; used = with a customer.
create table if not exists public.vault_accounts (
  id             bigint generated always as identity primary key,
  service        text not null default 'Netflix',
  plan           text not null default 'Single Slot',
  acct_email     text not null,
  acct_pass      text,                         -- encrypted by the server
  acct_pin       text,                         -- encrypted by the server
  acct_profile   text,
  status         text not null default 'needs_password' check (status in ('needs_password','ready','used')),
  note           text,
  prev_customer  text,
  assigned_email text,
  assigned_order text,
  assigned_sub   bigint,
  assigned_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists vault_accounts_acct on public.vault_accounts (service, lower(acct_email));
-- Per-account switch: false = held back from automatic delivery (can still be given by hand). Added 2027-01-01.
alter table public.vault_accounts add column if not exists auto_deliver boolean not null default true;
create index if not exists vault_accounts_ready on public.vault_accounts (status, updated_at);
alter table public.vault_accounts enable row level security;
grant select, insert, update, delete on public.vault_accounts to service_role;

-- Share Profile accounts: one Netflix account serves up to `slots` customers (same profile name and PIN for all); used slots are counted from running subscriptions
create table if not exists public.share_accounts (
  id           bigint generated always as identity primary key,
  service      text not null default 'Netflix',
  acct_email   text not null,
  acct_pass    text,                         -- encrypted by the server
  acct_pin     text,                         -- encrypted by the server
  acct_profile text,
  slots        int  not null default 6,
  active       boolean not null default true,
  note         text,
  created_at   timestamptz not null default now()
);
create unique index if not exists share_accounts_acct on public.share_accounts (service, lower(acct_email));
alter table public.share_accounts enable row level security;
grant select, insert, update, delete on public.share_accounts to service_role;

-- Pay later: access is given now, the customer pays by the due date
alter table public.subscriptions add column if not exists unpaid  boolean not null default false;
alter table public.subscriptions add column if not exists pay_due date;
-- Amount still to be paid (pay later). When empty on an unpaid row, the whole price is due.
alter table public.subscriptions add column if not exists due_amount numeric;

-- Admin activity log: what was changed from the admin panel (never passwords, PINs or codes)
create table if not exists public.admin_activity (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  action  text not null,
  email   text,
  name    text,
  service text,
  sub_id  bigint,
  detail  text
);
create index if not exists admin_activity_at on public.admin_activity (at desc);
create index if not exists admin_activity_email on public.admin_activity (lower(email));
alter table public.admin_activity enable row level security;
grant select, insert, update, delete on public.admin_activity to service_role;
grant usage, select on sequence public.admin_activity_id_seq to service_role;

-- Part months (Zoom Pro 14 days = 0.5, 1 week = 0.25): months can hold 0.25 / 0.5 as well as whole months. Safe to run more than once.
alter table subscriptions drop constraint if exists subscriptions_months_check;
alter table subscriptions alter column months type numeric(5,2);
alter table subscriptions add constraint subscriptions_months_check check (months > 0 and months <= 60);

-- ============ Resellers ============
-- A reseller is a normal account flagged by you in Admin → Resellers. Their subscriptions keep the price you sold at (subscriptions.price) and renew at it.
alter table public.profiles      add column if not exists reseller boolean not null default false;
alter table public.subscriptions add column if not exists reseller_email text;
create table if not exists public.reseller_prices (
  email      text not null default '',            -- '' = the list for all resellers; an email = that reseller's own price
  service    text not null,
  plan       text not null,                       -- plan text as stored on a subscription, e.g. "Private · 1 Month"
  price      numeric(10,2) not null check (price > 0),
  updated_at timestamptz not null default now(),
  primary key (email, service, plan)
);
alter table public.reseller_prices enable row level security;   -- no policies: only the server (service key) can read or write
grant select, insert, update, delete on public.reseller_prices to service_role;
create index if not exists subscriptions_reseller_idx on public.subscriptions (reseller_email) where reseller_email is not null;

-- Profile: optional gender and birth date (customer's Edit profile)
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists birth_date date;

-- Passkeys: fingerprint / Face ID / screen-lock sign-in on the customer's own devices
create table if not exists public.passkeys (
  id text primary key,                       -- WebAuthn credential id (base64url)
  email text not null,
  public_key text not null,                  -- public key as JWK (no secret is stored)
  alg int not null default -7,
  counter bigint not null default 0,
  name text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index if not exists passkeys_email_idx on public.passkeys (email);
alter table public.passkeys enable row level security;
grant select, insert, update, delete on public.passkeys to service_role;

-- Supplier (admin-only, JioHotstar): where the account came from
alter table public.subscriptions add column if not exists supplier text;

-- Rewards (run once): review links waiting for approval, referral codes, and who referred whom
create table if not exists public.reward_claims (
  id bigserial primary key,
  email text not null,
  kind text not null check (kind in ('fb_review','video_review')),
  link text not null,
  status text not null default 'pending',   -- pending | approved | rejected
  amount numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists reward_claims_one on public.reward_claims (email, kind) where status <> 'rejected';
create table if not exists public.reward_codes (
  email text primary key,
  code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.referrals (
  friend_email text primary key,            -- a customer can be referred once
  referrer_email text not null,
  code text,
  paid boolean not null default false,
  reward numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists referrals_referrer on public.referrals (referrer_email);
alter table public.reward_claims enable row level security;
alter table public.reward_codes enable row level security;
alter table public.referrals enable row level security;
revoke all on public.reward_claims, public.reward_codes, public.referrals from anon, authenticated;
grant select, insert, update, delete on public.reward_claims, public.reward_codes, public.referrals to service_role;
grant usage, select on sequence public.reward_claims_id_seq to service_role;


-- Renewal streak (Rewards): one-month renewals paid on time, in a row, per customer and service. 12 in a row pays 50% of one month's price and restarts the count.
create table if not exists public.renewal_streaks (
  email       text not null,
  service     text not null,
  streak      int  not null default 0,
  last_ref    text,
  last_end    date,
  updated_at  timestamptz not null default now(),
  primary key (email, service)
);
alter table public.renewal_streaks enable row level security;
grant select, insert, update, delete on public.renewal_streaks to service_role;

-- Plan change notice: shown to the customer in My account when StreamX moves them to another plan
alter table public.subscriptions add column if not exists plan_was text;
alter table public.subscriptions add column if not exists plan_changed_at timestamptz;
alter table public.subscriptions add column if not exists plan_change_paid numeric;

-- Featured reviews: the order shown in the spotlight (set by dragging in Admin > Reviews; empty = after the ordered ones)
alter table public.reviews add column if not exists feat_order integer;
notify pgrst, 'reload schema';

-- Plans added from Admin > Products (on top of the catalog file). status: draft (admin only) | live (sold) | hidden (not sold, still priced for renewals)
create table if not exists public.custom_plans (
  id bigint generated always as identity primary key,
  product text not null,
  name text not null,
  tag text not null default '',
  line text not null default '',
  features jsonb not null default '[]'::jsonb,
  notes jsonb not null default '[]'::jsonb,
  prices jsonb not null default '{}'::jsonb,          -- {"1": 250, "6": 1200}  months -> BDT
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint custom_plans_status check (status in ('draft','live','hidden'))
);
create unique index if not exists custom_plans_pn on public.custom_plans (lower(product), lower(name));
alter table public.custom_plans enable row level security;
revoke all on public.custom_plans from anon, authenticated;
grant all on public.custom_plans to service_role;
notify pgrst, 'reload schema';

-- Gifts: a customer pays for a plan, gets a private link, and the person they send it to claims it in their own account.
-- status: pending (waiting for payment) | ready (paid, share the link) | claimed | cancelled
create table if not exists public.gifts (
  code text primary key,                               -- unguessable, shown in the link /gift/?c=CODE
  order_ref text not null,                             -- orders.mtid of the buyer's payment
  buyer_email text not null,
  buyer_name text not null default '',
  service text not null,
  plan text not null,
  months int not null default 1,
  price numeric not null default 0,
  occasion text not null default 'gift',
  message text not null default '',
  to_name text not null default '',
  send_on date,                                        -- claimable from this day (Dhaka); null = right away
  status text not null default 'pending',
  claimed_by text,
  claimed_at timestamptz,
  sub_id bigint,
  created_at timestamptz not null default now(),
  constraint gifts_status check (status in ('pending','ready','claimed','cancelled'))
);
create index if not exists gifts_buyer on public.gifts (lower(buyer_email));
create index if not exists gifts_order on public.gifts (order_ref);
alter table public.gifts enable row level security;
revoke all on public.gifts from anon, authenticated;
grant all on public.gifts to service_role;
notify pgrst, 'reload schema';

-- Optional password sign-in for customers (the email code, passkey, Google and Microsoft keep working). Only a salted scrypt hash is stored, never the password.
create table if not exists public.customer_passwords (
  email       text primary key,
  pw_hash     text not null,
  updated_at  timestamptz not null default now()
);
alter table public.customer_passwords enable row level security; -- no policies: only the server (service key) can read or write
grant select, insert, update, delete on public.customer_passwords to service_role;
notify pgrst, 'reload schema';

-- Online receipts: payment method and EPS transaction id, saved when the payment is confirmed
alter table public.orders add column if not exists pay_method text;
alter table public.orders add column if not exists eps_txn text;

-- A customer can hide an active plan from their own list (a JSON list of "service|plan" keys). Cosmetic only. Run once.
alter table public.profiles add column if not exists hidden_plans text;

-- Family: one person (payer) can pay renewals for another (member). Either side invites, the other accepts, either side can remove it.
-- The member chooses which plans the payer can see (profiles.hidden_plans above is now "hidden from family").
create table if not exists public.family_links (
  id           bigserial primary key,
  payer_email  text not null,
  member_email text not null,
  invited_by   text not null,
  status       text not null default 'pending',
  created_at   timestamptz not null default now(),
  accepted_at  timestamptz,
  constraint family_links_pair unique (payer_email, member_email),
  constraint family_links_status check (status in ('pending','active')),
  constraint family_links_self check (payer_email <> member_email)
);
create index if not exists family_links_member on public.family_links (member_email);
alter table public.family_links enable row level security;
revoke all on public.family_links from anon, authenticated;
grant all on public.family_links to service_role;
grant usage, select on sequence public.family_links_id_seq to service_role;
notify pgrst, 'reload schema';


-- Rewards you claim yourself (renewal streak, birthday gift, top top-up prize). Stored as open until the customer taps Claim in My account; kept 3 months.
create table if not exists public.reward_vouchers (
  id bigserial primary key,
  email text not null,
  kind text not null,
  amount numeric(12,2) not null default 0,
  ref text not null unique,
  label text not null default '',
  status text not null default 'open',   -- open | claimed | expired
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz
);
create index if not exists reward_vouchers_email on public.reward_vouchers (email, status);
alter table public.reward_vouchers enable row level security;
revoke all on public.reward_vouchers from anon, authenticated;
grant select, insert, update, delete on public.reward_vouchers to service_role;
grant usage, select on sequence public.reward_vouchers_id_seq to service_role;
alter table public.reward_vouchers add column if not exists reminded boolean not null default false;

-- Bin: a copy of every customer or vault account deleted in Admin, so it can be restored (see Admin > Bin). Cleared automatically after 60 days.
create table if not exists public.admin_bin (
  id bigserial primary key,
  kind text not null,
  label text not null default '',
  sub_label text not null default '',
  data jsonb not null,
  deleted_at timestamptz not null default now()
);
create index if not exists admin_bin_deleted on public.admin_bin (deleted_at desc);
alter table public.admin_bin enable row level security;

-- Pin search_path on the wallet functions (Supabase linter: function_search_path_mutable). Safe to re-run.
alter function public.wallet_balance(text) set search_path = public, pg_temp;
alter function public.wallet_balances(text[]) set search_path = public, pg_temp;
alter function public.wallet_post(text, numeric, text, text, text) set search_path = public, pg_temp;

-- Account tracker (Admin > Account log): accounts you own, their password (encrypted by the server), supplier, cost, expiry and the replace history. Safe to re-run.
create table if not exists public.account_ledger (
  id bigserial primary key,
  service text not null,
  acct_email text not null,
  acct_pass text not null default '',
  acct_pin text not null default '',
  supplier text not null default '',
  cost numeric not null default 0,
  bought_at date,
  expires_at date,
  warranty_until date,
  status text not null default 'active',
  replaces bigint,
  replaced_by bigint,
  replace_reason text not null default '',
  replaced_at timestamptz,
  note text not null default '',
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists account_ledger_service on public.account_ledger (service);
create index if not exists account_ledger_email on public.account_ledger (lower(acct_email));
create index if not exists account_ledger_status on public.account_ledger (status);
alter table public.account_ledger enable row level security;
grant select, insert, update, delete on public.account_ledger to service_role;
grant usage, select on sequence public.account_ledger_id_seq to service_role;

-- Bell notices sent to one customer (e.g. "your login was updated"); shown in My account for 30 days. Safe to re-run.
create table if not exists public.customer_alerts (
  id bigserial primary key,
  email text not null,
  title text not null,
  message text not null default '',
  kind text not null default 'important',
  created_at timestamptz not null default now()
);
create index if not exists customer_alerts_email on public.customer_alerts (lower(email), created_at desc);
alter table public.customer_alerts enable row level security;
grant select, insert, update, delete on public.customer_alerts to service_role;
grant usage, select on sequence public.customer_alerts_id_seq to service_role;
