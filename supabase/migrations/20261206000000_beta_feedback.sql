-- Отзывы тестеров: можно оставить без входа. Читать могут только владельцы проекта
-- (через панель Supabase / service role), из браузера — только вставка.
create table if not exists public.beta_feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid default auth.uid() references auth.users on delete set null,
  kind text not null check (kind in ('bug', 'idea', 'like', 'content')),
  message text not null check (char_length(message) between 3 and 2000),
  page text check (char_length(page) <= 200),
  contact text check (char_length(contact) <= 200),
  lang text check (lang in ('ru', 'kg')),
  device text check (char_length(device) <= 300)
);
alter table public.beta_feedback enable row level security;
create policy "feedback: anyone can send" on public.beta_feedback for insert to anon, authenticated
  with check (user_id is null or user_id = auth.uid());
revoke all on public.beta_feedback from anon, authenticated;
grant insert on public.beta_feedback to anon, authenticated;
