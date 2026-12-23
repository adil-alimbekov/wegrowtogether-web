-- Оплата через Finik. Цены живут здесь, на сервере: сайт не может прислать свою сумму.
-- Поток: сайт → start_payment() (заказ) → /api/pay (ссылка Finik) → оплата по QR →
-- вебхук Finik → /api/finik проверяет подпись → finik_paid() продлевает тариф семьи.

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  user_id uuid references auth.users on delete set null,
  tier text not null check (tier in ('good', 'best')),
  period text not null check (period in ('month', 'year')),
  amount int not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'short')),
  transaction_id text unique,
  paid_amount numeric,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_user on public.payments (user_id, created_at);
alter table public.payments enable row level security;
revoke all on public.payments from anon, authenticated;

-- Закрытые настройки (секрет вебхука). Никому, кроме функций ниже.
create table if not exists public.app_config (key text primary key, value text not null);
alter table public.app_config enable row level security;
revoke all on public.app_config from anon, authenticated;

create or replace function public.plan_price(p_tier text, p_period text) returns int
language sql immutable set search_path = '' as $$
  select case p_tier || ':' || p_period
    when 'good:month' then 968 when 'good:year' then 9680
    when 'best:month' then 1936 when 'best:year' then 19360 end
$$;

-- Новый заказ от вошедшего пользователя. Не больше 10 заказов в час.
create or replace function public.start_payment(p_tier text, p_period text)
returns table (id uuid, amount int)
language plpgsql security definer set search_path = '' as $$
declare fid uuid; price int; pid uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  price := public.plan_price(p_tier, p_period);
  if price is null then raise exception 'bad plan'; end if;
  select m.family_id into fid from public.family_members m where m.user_id = auth.uid() limit 1;
  if fid is null then raise exception 'no family'; end if;
  if (select count(*) from public.payments p where p.user_id = auth.uid() and p.created_at > now() - interval '1 hour') >= 10 then
    raise exception 'too many payments';
  end if;
  insert into public.payments (family_id, user_id, tier, period, amount)
  values (fid, auth.uid(), p_tier, p_period, price) returning payments.id into pid;
  return query select pid, price;
end $$;
revoke all on function public.start_payment(text, text) from public, anon;
grant execute on function public.start_payment(text, text) to authenticated;

-- Статус своего заказа (страница после оплаты ждёт, пока придёт вебхук).
create or replace function public.payment_status(p_id uuid) returns text
language sql security definer stable set search_path = '' as $$
  select p.status from public.payments p where p.id = p_id and p.user_id = auth.uid()
$$;
revoke all on function public.payment_status(uuid) from public, anon;
grant execute on function public.payment_status(uuid) to authenticated;

-- Вызывает только /api/finik после проверки подписи Finik. Секрет знает только сервер сайта.
-- Повтор одного вебхука ничего не меняет. Продление идёт от конца текущего тарифа той же ступени.
create or replace function public.finik_paid(p_secret text, p_payment_id uuid, p_transaction_id text, p_amount numeric)
returns text language plpgsql security definer set search_path = '' as $$
declare s text; p public.payments; base timestamptz;
begin
  select value into s from public.app_config where key = 'finik_webhook_secret';
  if s is null or length(s) < 32 or p_secret is distinct from s then raise exception 'forbidden'; end if;
  select * into p from public.payments where id = p_payment_id for update;
  if not found then return 'unknown'; end if;
  if p.status <> 'pending' then return 'already'; end if;
  if p_amount is null or p_amount < p.amount then
    update public.payments set status = 'short', transaction_id = p_transaction_id, paid_amount = p_amount, paid_at = now() where id = p.id;
    return 'short';
  end if;
  select greatest(now(), coalesce(max(until), now())) into base
  from public.subscriptions where family_id = p.family_id and tier = p.tier and until is not null and until > now();
  insert into public.subscriptions (family_id, tier, starts_at, until, source, paid_by, payment_id, note)
  values (p.family_id, p.tier, now(), coalesce(base, now()) + case p.period when 'year' then interval '1 year' else interval '1 month' end,
          'finik', p.user_id, p_transaction_id, p.period);
  update public.payments set status = 'paid', transaction_id = p_transaction_id, paid_amount = p_amount, paid_at = now() where id = p.id;
  return 'paid';
end $$;
revoke all on function public.finik_paid(text, uuid, text, numeric) from public;
grant execute on function public.finik_paid(text, uuid, text, numeric) to anon;

-- Секрет вебхука создаётся один раз; его значение нужно вставить в Vercel как FINIK_WEBHOOK_SECRET:
--   select value from public.app_config where key = 'finik_webhook_secret';
insert into public.app_config (key, value)
values ('finik_webhook_secret', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (key) do nothing;
