-- Сообщество родителей: вопросы и ответы под псевдонимом, с премодерацией.
-- Всё, что пишут родители, сначала видит модератор; публикуется только одобренное.
-- Таблицы закрыты от клиентов, работа идёт через функции ниже (без раскрытия id авторов).

create table if not exists public.community_moderators (
  user_id uuid primary key references auth.users on delete cascade,
  added_at timestamptz not null default now()
);

create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references auth.users on delete cascade,
  reply_to uuid references public.community_posts on delete cascade,
  nick text not null check (char_length(nick) between 2 and 30),
  stage text not null check (stage in ('prenatal', 's0_3', 's3_7', 's7_12', 's12_18', 'all')),
  topic text not null check (char_length(topic) between 2 and 20),
  body text not null check (char_length(body) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  flags text[] not null default '{}',
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by uuid references auth.users on delete set null
);
create index if not exists community_posts_feed on public.community_posts (status, created_at desc) where reply_to is null;
create index if not exists community_posts_thread on public.community_posts (reply_to, created_at);
create index if not exists community_posts_author on public.community_posts (author, created_at desc);

create table if not exists public.community_reports (
  post_id uuid not null references public.community_posts on delete cascade,
  reporter uuid not null references auth.users on delete cascade,
  reason text not null check (reason in ('rude', 'unsafe', 'ads', 'personal', 'other')),
  created_at timestamptz not null default now(),
  primary key (post_id, reporter)
);

alter table public.community_moderators enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_reports enable row level security;
revoke all on public.community_moderators, public.community_posts, public.community_reports from anon, authenticated;

create or replace function public.community_is_moderator() returns boolean
language sql security definer stable set search_path = '' as $$
  select auth.uid() is not null and exists (select 1 from public.community_moderators where user_id = auth.uid())
$$;

-- Лента вопросов: одобренные + свои (на проверке или отклонённые).
create or replace function public.community_feed(p_stage text default null, p_limit int default 50)
returns table (id uuid, nick text, stage text, topic text, body text, status text, created_at timestamptz, replies bigint, mine boolean)
language sql security definer stable set search_path = '' as $$
  select p.id, p.nick, p.stage, p.topic, p.body, p.status, p.created_at,
    (select count(*) from public.community_posts r where r.reply_to = p.id and r.status = 'approved'),
    p.author = auth.uid()
  from public.community_posts p
  where auth.uid() is not null and p.reply_to is null
    and (p.status = 'approved' or p.author = auth.uid())
    and (p_stage is null or p.stage = p_stage or p.stage = 'all')
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

-- Вопрос и ответы к нему.
create or replace function public.community_thread(p_id uuid)
returns table (id uuid, reply_to uuid, nick text, stage text, topic text, body text, status text, created_at timestamptz, mine boolean)
language sql security definer stable set search_path = '' as $$
  select p.id, p.reply_to, p.nick, p.stage, p.topic, p.body, p.status, p.created_at, p.author = auth.uid()
  from public.community_posts p
  where auth.uid() is not null and (p.id = p_id or p.reply_to = p_id)
    and (p.status = 'approved' or p.author = auth.uid() or public.community_is_moderator())
  order by p.reply_to nulls first, p.created_at
$$;

-- Написать вопрос или ответ. Всегда уходит на проверку. Не больше 5 сообщений в час.
create or replace function public.community_post(p_nick text, p_stage text, p_topic text, p_body text, p_reply_to uuid default null, p_flags text[] default '{}')
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid; root public.community_posts;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if (select count(*) from public.community_posts where author = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'rate_limited';
  end if;
  if p_reply_to is not null then
    select * into root from public.community_posts where id = p_reply_to;
    if root.id is null or root.reply_to is not null or root.status <> 'approved' then raise exception 'thread_closed'; end if;
  end if;
  insert into public.community_posts (author, reply_to, nick, stage, topic, body, flags)
  values (auth.uid(), p_reply_to, btrim(p_nick), p_stage, p_topic, btrim(p_body), coalesce(p_flags, '{}'))
  returning id into new_id;
  return new_id;
end $$;

-- Пожаловаться. После 3 жалоб сообщение снимается до решения модератора.
create or replace function public.community_report(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into public.community_reports (post_id, reporter, reason) values (p_id, auth.uid(), p_reason)
  on conflict (post_id, reporter) do nothing;
  if (select count(*) from public.community_reports where post_id = p_id) >= 3 then
    update public.community_posts set status = 'pending' where id = p_id and status = 'approved';
  end if;
end $$;

-- Удалить своё сообщение (модератор — любое).
create or replace function public.community_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.community_posts where id = p_id and (author = auth.uid() or public.community_is_moderator());
end $$;

-- Очередь модератора: всё на проверке и одобренное с жалобами.
create or replace function public.community_queue()
returns table (id uuid, reply_to uuid, root_body text, nick text, stage text, topic text, body text, status text, flags text[], reports bigint, created_at timestamptz)
language plpgsql security definer stable set search_path = '' as $$
begin
  if not public.community_is_moderator() then raise exception 'not_moderator'; end if;
  return query
  select p.id, p.reply_to, r.body, p.nick, p.stage, p.topic, p.body, p.status, p.flags,
    (select count(*) from public.community_reports x where x.post_id = p.id), p.created_at
  from public.community_posts p left join public.community_posts r on r.id = p.reply_to
  where p.status = 'pending' or (p.status = 'approved' and exists (select 1 from public.community_reports x where x.post_id = p.id))
  order by p.created_at;
end $$;

create or replace function public.community_moderate(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.community_is_moderator() then raise exception 'not_moderator'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'bad status'; end if;
  update public.community_posts set status = p_status, moderated_at = now(), moderated_by = auth.uid() where id = p_id;
  if p_status = 'approved' then delete from public.community_reports where post_id = p_id; end if;
end $$;

revoke all on function public.community_is_moderator(), public.community_feed(text, int), public.community_thread(uuid),
  public.community_post(text, text, text, text, uuid, text[]), public.community_report(uuid, text), public.community_delete(uuid),
  public.community_queue(), public.community_moderate(uuid, text) from public, anon;
grant execute on function public.community_is_moderator(), public.community_feed(text, int), public.community_thread(uuid),
  public.community_post(text, text, text, text, uuid, text[]), public.community_report(uuid, text), public.community_delete(uuid),
  public.community_queue(), public.community_moderate(uuid, text) to authenticated;

-- Назначить модератора (выполнить отдельно, подставив свою почту):
-- insert into public.community_moderators (user_id) select id from auth.users where email = 'ВАША_ПОЧТА';
