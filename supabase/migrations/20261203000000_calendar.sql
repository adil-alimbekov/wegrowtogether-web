-- Семейный календарь и время с ребёнком.
-- Точная дата (например, день рождения) хранится только здесь и только если родитель сам её добавил.

create table public.family_events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families on delete cascade,
  child_id uuid references public.children on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  day date not null,
  at_time text check (at_time ~ '^\d{2}:\d{2}$'),
  kind text not null check (kind in ('birthday', 'activity', 'doctor', 'school', 'family', 'other')),
  repeat text not null default 'none' check (repeat in ('none', 'weekly', 'yearly')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
create index on public.family_events (family_id);

-- Сколько времени взрослый провёл с детьми без телефона за день.
create table public.time_log (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  minutes int not null check (minutes between 0 and 1440),
  what jsonb not null default '[]',
  primary key (user_id, day)
);

alter table public.family_events enable row level security;
alter table public.time_log enable row level security;
create policy "events: family" on public.family_events for all to authenticated using (public.is_member(family_id)) with check (public.is_member(family_id));
create policy "time: own" on public.time_log for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.family_events, public.time_log to authenticated;
revoke all on public.family_events, public.time_log from anon;
