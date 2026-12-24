create extension if not exists pgcrypto;

create table if not exists public.products (
  id text primary key,
  name text not null check (char_length(name) between 2 and 48),
  company_name text not null check (char_length(company_name) between 2 and 36),
  tagline text not null check (char_length(tagline) between 5 and 72),
  initials text not null check (char_length(initials) between 1 and 2),
  theme text not null,
  current_bid integer not null default 10 check (current_bid >= 10),
  current_holder_id uuid,
  website text,
  category text not null default 'Not provided',
  description text not null default '',
  logo_path text,
  screenshot_paths text[] not null default '{}',
  status text not null default 'pending_review' check (status in ('pending_review', 'active', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists products_public_board_idx on public.products (status, current_bid desc, created_at asc);

create table if not exists public.product_submissions (
  id uuid primary key default gen_random_uuid(),
  idempotency_hash text not null unique check (char_length(idempotency_hash) = 64),
  target_product_id text references public.products(id) on delete set null,
  product_name text not null check (char_length(product_name) between 2 and 48),
  company_name text not null check (char_length(company_name) between 2 and 36),
  contact_email text not null,
  tagline text not null check (char_length(tagline) between 5 and 72),
  website text,
  category text not null,
  description text not null default '',
  opening_bid integer not null check (opening_bid >= 10),
  logo_path text,
  screenshot_paths text[] not null check (cardinality(screenshot_paths) between 3 and 5),
  status text not null default 'pending_review' check (status in ('pending_review', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewer_id uuid
);

create index if not exists product_submissions_review_idx on public.product_submissions (status, created_at desc);
create index if not exists product_submissions_target_idx on public.product_submissions (target_product_id, created_at desc);

create table if not exists public.submission_rate_limits (
  ip_hash text primary key check (char_length(ip_hash) = 64),
  window_started_at timestamptz not null,
  request_count integer not null check (request_count >= 0)
);
create index if not exists submission_rate_limits_expiry_idx on public.submission_rate_limits (window_started_at);

create or replace function public.reserve_product_submission(p_ip_hash text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_count integer;
begin
  if random() < 0.01 then
    delete from public.submission_rate_limits
    where window_started_at < now() - interval '1 day';
  end if;
  insert into public.submission_rate_limits (ip_hash, window_started_at, request_count)
  values (p_ip_hash, now(), 1)
  on conflict (ip_hash) do update
    set window_started_at = case
          when public.submission_rate_limits.window_started_at < now() - interval '15 minutes' then now()
          else public.submission_rate_limits.window_started_at
        end,
        request_count = case
          when public.submission_rate_limits.window_started_at < now() - interval '15 minutes' then 1
          else public.submission_rate_limits.request_count + 1
        end
  returning request_count into current_count;
  return current_count <= 5;
end;
$$;

revoke all on public.products, public.product_submissions, public.submission_rate_limits from anon, authenticated;
revoke all on function public.reserve_product_submission(text) from public, anon, authenticated;
grant execute on function public.reserve_product_submission(text) to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-media', 'product-media', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

insert into public.products (id, name, company_name, tagline, initials, theme, current_bid, description, status)
values
('kinfield','KINFIELD','KINFIELD','Care for the outdoors','K','kinfield',96,'Care for the outdoors','active'),
('morrow','Morrow','Morrow','Make mornings yours','m','morrow',78,'Make mornings yours','active'),
('form-field','form & field','form & field','Objects with intention','f','form-field',64,'Objects with intention','active'),
('goodside','Goodside','Goodside','A brighter daily ritual','g','goodside',53,'A brighter daily ritual','active'),
('roam','roam','roam','Find your outside','r','roam',46,'Find your outside','active'),
('common-hours','Common Hours','Common Hours','Coffee for the long way','c','common-hours',39,'Coffee for the long way','active'),
('sunroom','SUNROOM','SUNROOM','A little light, every day','s','sunroom',34,'A little light, every day','active'),
('moss-studio','Moss Studio','Moss Studio','Small things, well made','m','moss',29,'Small things, well made','active'),
('saturday-supply','Saturday Supply','Saturday Supply','Made for the weekend','S','saturday',24,'Made for the weekend','active'),
('little-lune','little lune','little lune','Little moments, softly made','l','lune',22,'Little moments, softly made','active'),
('terra','TERRA','TERRA','Everyday, more grounded','T','terra',20,'Everyday, more grounded','active'),
('elsewhere','Elsewhere','Elsewhere','Take the scenic route','e','elsewhere',19,'Take the scenic route','active'),
('fieldnote','Fieldnote','Fieldnote','Keep a little wonder','F','fieldnote',18,'Keep a little wonder','active'),
('good-form','Good Form','Good Form','Made to feel like you','G','good-form',17,'Made to feel like you','active'),
('pollen','Pollen','Pollen','A fresh start, daily','P','pollen',16,'A fresh start, daily','active'),
('sunday-club','Sunday Club','Sunday Club','Make time for outside','S','sunday',15,'Make time for outside','active'),
('soft-current','Soft Current','Soft Current','Move at your own pace','S','current',14,'Move at your own pace','active'),
('brightland','Brightland','Brightland','A table worth gathering','B','brightland',13,'A table worth gathering','active'),
('north-pine','North & Pine','North & Pine','Find your way home','N','north-pine',12,'Find your way home','active'),
('mellow','Mellow','Mellow','Good days, made easy','M','mellow',11,'Good days, made easy','active'),
('kin-studio','KIN Studio','KIN Studio','Wear what moves you','K','kin-studio',10,'Wear what moves you','active'),
('daybreak','Daybreak','Daybreak','A better kind of morning','D','daybreak',10,'A better kind of morning','active'),
('wilder-goods','Wilder Goods','Wilder Goods','Leave it a little wilder','W','wilder',10,'Leave it a little wilder','active'),
('small-hours','Small Hours','Small Hours','For the in between','S','small-hours',10,'For the in between','active'),
('kindred','Kindred','Kindred','Find your people','K','kindred',10,'Find your people','active'),
('open-house','Open House','Open House','Come on in','O','open-house',10,'Come on in','active'),
('blue-hour','Blue Hour','Blue Hour','Stay a little longer','B','blue-hour',10,'Stay a little longer','active'),
('good-ritual','Good Ritual','Good Ritual','A moment for yourself','G','good-ritual',10,'A moment for yourself','active'),
('slowmade','Slowmade','Slowmade','Made with time','S','slowmade',10,'Made with time','active'),
('new-leaf','New Leaf','New Leaf','A little room to grow','N','new-leaf',10,'A little room to grow','active')
on conflict (id) do nothing;
