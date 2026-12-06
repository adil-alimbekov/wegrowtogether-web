-- «Семья вместе»: приглашение второго родителя, бабушки, няни по ссылке.
-- Все взрослые семьи видят детей, календарь и беременность (RLS по is_member уже есть).
create table if not exists public.family_invites (
  code text primary key check (code ~ '^[a-z0-9]{10}$'),
  family_id uuid not null references public.families on delete cascade,
  created_by uuid not null references auth.users on delete cascade,
  role text not null default 'parent' check (role in ('parent', 'caregiver')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users on delete set null,
  used_at timestamptz
);
create index if not exists family_invites_family on public.family_invites (family_id);
alter table public.family_invites enable row level security;
-- читать/удалять приглашения своей семьи; создание и принятие — только через функции ниже
create policy "invites: family read" on public.family_invites for select to authenticated using (public.is_member(family_id));
create policy "invites: family delete" on public.family_invites for delete to authenticated using (public.is_member(family_id));
revoke all on public.family_invites from anon, authenticated;
grant select, delete on public.family_invites to authenticated;

-- Создать приглашение (не больше 5 действующих на семью). Возвращает код.
create or replace function public.create_family_invite(p_role text default 'parent') returns text
language plpgsql security definer set search_path = '' as $$
declare fid uuid; c text;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_role not in ('parent', 'caregiver') then raise exception 'bad role'; end if;
  select family_id into fid from public.family_members where user_id = auth.uid() limit 1;
  if fid is null then raise exception 'no family'; end if;
  if (select count(*) from public.family_invites where family_id = fid and used_at is null and expires_at > now()) >= 5 then
    raise exception 'too many invites';
  end if;
  c := substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 10);
  insert into public.family_invites (code, family_id, created_by, role) values (c, fid, auth.uid(), p_role);
  return c;
end $$;

-- Что за приглашение (до входа можно показать только имя пригласившего и роль).
create or replace function public.peek_family_invite(p_code text) returns table (inviter text, role text, valid boolean)
language sql security definer stable set search_path = '' as $$
  select coalesce(p.display_name, ''), i.role, (i.used_at is null and i.expires_at > now())
  from public.family_invites i left join public.profiles p on p.user_id = i.created_by
  where i.code = lower(p_code)
$$;

-- Принять приглашение. Если у человека уже есть своя пустая семья (без детей и беременности,
-- без других взрослых) — она удаляется. Семью с данными молча не сливаем: ошибка own_family_has_data.
create or replace function public.accept_family_invite(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.family_invites; old uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into inv from public.family_invites where code = lower(p_code) for update;
  if inv.code is null or inv.expires_at <= now() then raise exception 'invite_invalid'; end if;
  if exists (select 1 from public.family_members where family_id = inv.family_id and user_id = auth.uid()) then
    return inv.family_id; -- уже в этой семье
  end if;
  if inv.used_at is not null then raise exception 'invite_used'; end if;
  select family_id into old from public.family_members where user_id = auth.uid() limit 1;
  if old is not null then
    if exists (select 1 from public.children where family_id = old)
       or exists (select 1 from public.pregnancies where family_id = old)
       or exists (select 1 from public.family_events where family_id = old)
       or exists (select 1 from public.family_members where family_id = old and user_id <> auth.uid()) then
      raise exception 'own_family_has_data';
    end if;
    delete from public.families where id = old;
  end if;
  insert into public.family_members (family_id, user_id, role) values (inv.family_id, auth.uid(), inv.role);
  insert into public.profiles (user_id, family_id) values (auth.uid(), inv.family_id)
    on conflict (user_id) do update set family_id = excluded.family_id;
  update public.family_invites set used_by = auth.uid(), used_at = now() where code = inv.code;
  return inv.family_id;
end $$;

-- Взрослые моей семьи: имя, роль, я ли это (профили других напрямую не читаются).
create or replace function public.my_family_members() returns table (user_id uuid, name text, role text, is_me boolean, since timestamptz)
language sql security definer stable set search_path = '' as $$
  select m.user_id, coalesce(p.display_name, ''), m.role, m.user_id = auth.uid(), m.created_at
  from public.family_members m left join public.profiles p on p.user_id = m.user_id
  where m.family_id = (select family_id from public.family_members where user_id = auth.uid() limit 1)
  order by m.created_at
$$;

-- Выйти из семьи (данные семьи остаются у остальных). Последний взрослый выйти не может — для этого «удалить аккаунт».
create or replace function public.leave_family() returns void
language plpgsql security definer set search_path = '' as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select family_id into fid from public.family_members where user_id = auth.uid() limit 1;
  if fid is null then return; end if;
  if not exists (select 1 from public.family_members where family_id = fid and user_id <> auth.uid()) then raise exception 'last_member'; end if;
  delete from public.family_members where family_id = fid and user_id = auth.uid();
  update public.profiles set family_id = null where user_id = auth.uid();
end $$;

revoke execute on function public.create_family_invite(text), public.accept_family_invite(text), public.my_family_members(), public.leave_family() from public, anon;
grant execute on function public.create_family_invite(text), public.accept_family_invite(text), public.my_family_members(), public.leave_family() to authenticated;
revoke execute on function public.peek_family_invite(text) from public;
grant execute on function public.peek_family_invite(text) to anon, authenticated;
