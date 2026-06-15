-- ================================================================
--  SheriffTips — Supabase Database Setup
--  Run this in the Supabase SQL Editor:
--  https://supabase.com/dashboard/project/fyvbcdqhimjdzegkpttn/sql
-- ================================================================

-- 1. TIPS TABLE
-- ----------------------------------------------------------------
create table if not exists tips (
  id          bigserial primary key,
  created_at  timestamptz default now() not null,
  date        date        not null,
  time        text        default '00:00',
  home        text        not null,
  away        text        not null,
  league      text        not null,
  league_flag text        default '⚽',
  pick        text        not null,
  market      text        default '1X2',
  odds        numeric(5,2) default 1.80,
  confidence  int          default 70 check (confidence between 1 and 99),
  result      text         default 'pending' check (result in ('pending','win','loss')),
  score       text,
  analysis    text,
  is_free     boolean     default false,
  is_jackpot  boolean     default false
);

-- 2. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------
-- Enable RLS on the table
alter table tips enable row level security;

-- Allow anyone (including unauthenticated visitors) to READ tips
create policy "Public read access"
  on tips for select
  using (true);

-- Allow only authenticated admins to INSERT, UPDATE, DELETE
create policy "Authenticated users can insert"
  on tips for insert
  to authenticated
  with check (true);

create policy "Authenticated users can update"
  on tips for update
  to authenticated
  using (true);

create policy "Authenticated users can delete"
  on tips for delete
  to authenticated
  using (true);

-- 3. TRANSACTIONS TABLE
-- ----------------------------------------------------------------
create table if not exists transactions (
  id          bigint      primary key,
  created_at  timestamptz default now() not null,
  phone       text,
  name        text,
  mpesa       text        unique not null,
  amount      numeric     not null,
  package     text,
  date        date        not null,
  time        text        default '00:00',
  notes       text,
  source      text        default 'manual'
);

-- Enable RLS
alter table transactions enable row level security;

-- Allow only authenticated users (admins) to access transactions
create policy "Authenticated users can manage transactions"
  on transactions for all
  to authenticated
  using (true)
  with check (true);

-- 4. PAYMENT LOGS TABLE
-- ----------------------------------------------------------------
create table if not exists payment_logs (
  id           bigint      primary key,
  timestamp    timestamptz default now() not null,
  path         text,
  method       text        default 'POST',
  ip           text,
  content_type text,
  raw_body     text,
  parsed       jsonb,
  status       text,
  error        text,
  result       text
);

-- Enable RLS
alter table payment_logs enable row level security;

-- Allow only authenticated users (admins) to access payment_logs
create policy "Authenticated users can manage payment_logs"
  on payment_logs for all
  to authenticated
  using (true)
  with check (true);

-- 5. MSISDN DECODE CACHE TABLE
-- ----------------------------------------------------------------
create table if not exists msisdn_cache (
  hash       text        primary key,
  msisdn     text        not null
);

-- Enable RLS
alter table msisdn_cache enable row level security;

-- Allow only authenticated users (admins) to access msisdn_cache
create policy "Authenticated users can manage msisdn_cache"
  on msisdn_cache for all
  to authenticated
  using (true)
  with check (true);

-- 6. (OPTIONAL) Add a realtime subscription to the tips table
-- This lets the public pages auto-update without a page refresh
-- (Enable via Supabase Dashboard > Database > Replication > tips ✓)

-- 7. VERIFY
select * from tips limit 5;
select * from transactions limit 5;
select * from payment_logs limit 5;
select * from msisdn_cache limit 5;

