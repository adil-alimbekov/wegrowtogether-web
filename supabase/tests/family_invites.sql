-- Сценарий «Семья вместе» на локальном Postgres с заглушкой auth (см. supabase/tests/README).
-- A — мама с ребёнком, B — папа (новый), C — бабушка со своей семьёй и данными, D — посторонний.
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c'), ('00000000-0000-0000-0000-00000000000d');
set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000a';
select public.ensure_family() as fam_a \gset
insert into public.children (family_id, display_name, birth_year, birth_month) values (:'fam_a', 'Алина', 2020, 5);
update public.profiles set display_name = 'Айгуль' where user_id = auth.uid();
select public.create_family_invite('parent') as code_b \gset
select public.create_family_invite('caregiver') as code_c \gset
-- аноним видит только имя пригласившего и роль
reset role; set role anon; set request.uid = '';
select inviter, role, valid from public.peek_family_invite(:'code_b');
-- B входит впервые (ensure_family создаёт пустую семью), принимает
set role authenticated; set request.uid = '00000000-0000-0000-0000-00000000000b';
select public.ensure_family() is not null as b_own_family;
select public.accept_family_invite(:'code_b') = :'fam_a' as b_joined;
select count(*) = 1 as b_sees_child from public.children;
select string_agg(name || ':' || role || ':' || is_me, ', ') as members from public.my_family_members();
select count(*) as families_total from public.families; -- пустая семья B удалена → видна только своя
-- повторное использование кода другим
set request.uid = '00000000-0000-0000-0000-00000000000d';
select public.ensure_family() is not null;
do $$ begin perform public.accept_family_invite(current_setting('my.code_b', true)); exception when others then raise notice 'D reuse: %', sqlerrm; end $$;
-- C с собственными данными не может молча слиться
set request.uid = '00000000-0000-0000-0000-00000000000c';
select public.ensure_family() as fam_c \gset
insert into public.children (family_id, display_name, birth_year, birth_month) values (:'fam_c', 'Внук', 2015, 1);
