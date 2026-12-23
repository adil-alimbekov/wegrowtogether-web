-- Панель владельца (/admin): сводка, отзывы, оплаты, ручная выдача тарифа.
-- Доступ — только тем, кто в app_admins. Первыми админами становятся модераторы сообщества.

create table if not exists public.app_admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;
insert into public.app_admins (user_id) select user_id from public.community_moderators on conflict do nothing;

create or replace function public.admin_is() returns boolean
language sql security definer stable set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.app_admins where user_id = auth.uid())
$$;

create or replace function public.admin_stats() returns jsonb
language plpgsql security definer stable set search_path = '' as $$
begin
  if not public.admin_is() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'users_7d', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'onboarded', (select count(*) from public.profiles where onboarded),
    'families', (select count(*) from public.families),
    'children', (select count(*) from public.children),
    'pregnancies', (select count(*) from public.pregnancies),
    'plans_good', (select count(distinct family_id) from public.subscriptions where tier = 'good' and (until is null or until > now())),
    'plans_best', (select count(distinct family_id) from public.subscriptions where tier = 'best' and (until is null or until > now())),
    'paid_30d', (select coalesce(sum(amount), 0) from public.payments where status = 'paid' and paid_at > now() - interval '30 days'),
    'feedback', (select count(*) from public.beta_feedback),
    'feedback_7d', (select count(*) from public.beta_feedback where created_at > now() - interval '7 days'),
    'community_pending', (select count(*) from public.community_posts where status = 'pending')
  );
end $$;

create or replace function public.admin_feedback(p_limit int default 100)
returns table (created_at timestamptz, kind text, message text, page text, contact text, lang text, email text)
language plpgsql security definer stable set search_path = '' as $$
begin
  if not public.admin_is() then raise exception 'forbidden'; end if;
  return query select f.created_at, f.kind, f.message, f.page, f.contact, f.lang, u.email::text
    from public.beta_feedback f left join auth.users u on u.id = f.user_id
    order by f.created_at desc limit least(greatest(p_limit, 1), 500);
end $$;

create or replace function public.admin_payments(p_limit int default 100)
returns table (created_at timestamptz, tier text, period text, amount int, status text, paid_at timestamptz, email text)
language plpgsql security definer stable set search_path = '' as $$
begin
  if not public.admin_is() then raise exception 'forbidden'; end if;
  return query select p.created_at, p.tier, p.period, p.amount, p.status, p.paid_at, u.email::text
    from public.payments p left join auth.users u on u.id = p.user_id
    order by p.created_at desc limit least(greatest(p_limit, 1), 500);
end $$;

-- Действующие тарифы: одна строка на подписку, почты взрослых семьи через запятую.
create or replace function public.admin_subscriptions()
returns table (tier text, starts_at timestamptz, until timestamptz, source text, note text, emails text)
language plpgsql security definer stable set search_path = '' as $$
begin
  if not public.admin_is() then raise exception 'forbidden'; end if;
  return query select s.tier, s.starts_at, s.until, s.source, s.note,
      (select string_agg(u.email::text, ', ') from public.family_members m join auth.users u on u.id = m.user_id where m.family_id = s.family_id)
    from public.subscriptions s where s.until is null or s.until > now()
    order by s.starts_at desc;
end $$;

create or replace function public.admin_grant(p_email text, p_tier text, p_days int default null, p_note text default null) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not public.admin_is() then raise exception 'forbidden'; end if;
  if p_tier not in ('good', 'best') then raise exception 'bad tier'; end if;
  if p_days is not null and (p_days < 1 or p_days > 3660) then raise exception 'bad days'; end if;
  return public.grant_plan(p_email, p_tier, p_days, coalesce(p_note, 'выдано в панели'));
end $$;

create or replace function public.admin_revoke(p_email text) returns int
language plpgsql security definer set search_path = '' as $$
begin
  if not public.admin_is() then raise exception 'forbidden'; end if;
  return public.revoke_plan(p_email);
end $$;

do $$ declare f text; begin
  foreach f in array array['admin_is()', 'admin_stats()', 'admin_feedback(int)', 'admin_payments(int)', 'admin_subscriptions()', 'admin_grant(text, text, int, text)', 'admin_revoke(text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
