-- 010: Security fixes. Safe to run more than once.
-- 1. Registrations can only be written and read through the website's server (which checks
--    the security check, rate limit and course rules). Direct access with the public key is closed.
drop policy if exists "enquiries_public_insert" on public.enquiries;
drop policy if exists "enquiries_admin_read" on public.enquiries;
alter table public.enquiries enable row level security;

-- 2. Rate limit counter shared by every server instance and kept across deploys.
create table if not exists public.rate_hits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (key, window_start)
);
alter table public.rate_hits enable row level security;
create index if not exists rate_hits_window_idx on public.rate_hits (window_start);

create or replace function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  w timestamptz := date_bin(make_interval(secs => p_window_seconds), now(), timestamptz '1970-01-01 00:00:00+00');
  n int;
begin
  insert into public.rate_hits (key, window_start, hits) values (p_key, w, 1)
  on conflict (key, window_start) do update set hits = public.rate_hits.hits + 1
  returning hits into n;
  delete from public.rate_hits where window_start < now() - interval '2 days';
  return n <= p_limit;
end;
$$;

revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
