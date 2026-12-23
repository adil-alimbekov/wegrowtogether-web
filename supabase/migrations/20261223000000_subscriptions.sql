-- Тарифы на сервере. Подписка принадлежит семье: её видят все взрослые семьи
-- (во втором родителе и бабушках смысл тарифа). Клиент только читает свой тариф;
-- записывают оплата (Finik, позже — серверная функция с секретным ключом) и владелец вручную.

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  tier text not null check (tier in ('good', 'best')),
  starts_at timestamptz not null default now(),
  until timestamptz,                       -- null — бессрочно (например, доступ владельцу и модераторам)
  source text not null default 'manual' check (source in ('manual', 'finik')),
  paid_by uuid references auth.users on delete set null,
  payment_id text unique,                  -- номер платежа Finik, чтобы одно уведомление не продлило дважды
  note text,
  created_at timestamptz not null default now()
);
create index if not exists subscriptions_family on public.subscriptions (family_id, until);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from anon, authenticated;

-- Действующий тариф моей семьи: самый высокий из неистёкших.
create or replace function public.my_plan() returns table (tier text, until timestamptz)
language sql security definer stable set search_path = '' as $$
  select s.tier, s.until
  from public.subscriptions s
  join public.family_members m on m.family_id = s.family_id
  where m.user_id = auth.uid() and s.starts_at <= now() and (s.until is null or s.until > now())
  order by (s.tier = 'best') desc, s.until desc nulls first
  limit 1
$$;
revoke all on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- Открыть тариф вручную по почте (выполняет владелец в SQL Editor). days = null — бессрочно.
-- Пример: select public.grant_plan('mama@mail.kg', 'best', 30, 'тестер');
create or replace function public.grant_plan(p_email text, p_tier text, p_days int default null, p_note text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare uid uuid; fid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(btrim(p_email));
  if uid is null then return 'нет пользователя с такой почтой: пусть сначала войдёт на сайт'; end if;
  select family_id into fid from public.family_members where user_id = uid limit 1;
  if fid is null then return 'у пользователя ещё нет семьи: пусть войдёт на сайт и пройдёт первый шаг'; end if;
  insert into public.subscriptions (family_id, tier, until, source, paid_by, note)
  values (fid, p_tier, case when p_days is null then null else now() + make_interval(days => p_days) end, 'manual', uid, p_note);
  return 'готово: ' || p_tier || case when p_days is null then ' бессрочно' else ' на ' || p_days || ' дн.' end;
end $$;
-- Только для владельца проекта (SQL Editor работает от postgres), не для сайта.
revoke all on function public.grant_plan(text, text, int, text) from public, anon, authenticated;

-- Закрыть ручной доступ: select public.revoke_plan('mama@mail.kg');
create or replace function public.revoke_plan(p_email text) returns int
language sql security definer set search_path = '' as $$
  with u as (select id from auth.users where lower(email) = lower(btrim(p_email))),
       f as (select family_id from public.family_members where user_id in (select id from u)),
       x as (update public.subscriptions set until = now() where family_id in (select family_id from f) and source = 'manual' and (until is null or until > now()) returning 1)
  select count(*)::int from x
$$;
revoke all on function public.revoke_plan(text) from public, anon, authenticated;
