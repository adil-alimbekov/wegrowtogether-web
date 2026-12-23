-- Сообщество по городам: у вопроса может быть город (null — «весь Кыргызстан»).
-- Новые функции *_v2; старые community_feed / community_post продолжают работать.

alter table public.community_posts add column if not exists city text;
do $$ begin
  alter table public.community_posts add constraint community_posts_city check (city is null or city in
    ('bishkek', 'osh', 'jalal-abad', 'karakol', 'tokmok', 'naryn', 'talas', 'batken', 'kara-balta', 'cholpon-ata', 'uzgen', 'kant'));
exception when duplicate_object then null; end $$;
create index if not exists community_posts_city on public.community_posts (city, created_at desc) where reply_to is null;

-- Лента: p_city null — все вопросы; иначе только вопросы этого города.
create or replace function public.community_feed_v2(p_stage text default null, p_city text default null, p_limit int default 50)
returns table (id uuid, nick text, stage text, topic text, body text, status text, created_at timestamptz, replies bigint, mine boolean, city text)
language sql security definer stable set search_path = '' as $$
  select p.id, p.nick, p.stage, p.topic, p.body, p.status, p.created_at,
    (select count(*) from public.community_posts r where r.reply_to = p.id and r.status = 'approved'),
    p.author = auth.uid(), p.city
  from public.community_posts p
  where auth.uid() is not null and p.reply_to is null
    and (p.status = 'approved' or p.author = auth.uid())
    and (p_stage is null or p.stage = p_stage or p.stage = 'all')
    and (p_city is null or p.city = p_city)
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100)
$$;

-- Вопрос с городом. Ответ наследует город вопроса.
create or replace function public.community_post_v2(p_nick text, p_stage text, p_topic text, p_body text, p_reply_to uuid default null, p_flags text[] default '{}', p_city text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid; c text;
begin
  new_id := public.community_post(p_nick, p_stage, p_topic, p_body, p_reply_to, p_flags);
  if p_reply_to is not null then select city into c from public.community_posts where id = p_reply_to; else c := nullif(p_city, ''); end if;
  update public.community_posts set city = c where id = new_id;
  return new_id;
end $$;

revoke all on function public.community_feed_v2(text, text, int), public.community_post_v2(text, text, text, text, uuid, text[], text) from public, anon;
grant execute on function public.community_feed_v2(text, text, int), public.community_post_v2(text, text, text, text, uuid, text[], text) to authenticated;
