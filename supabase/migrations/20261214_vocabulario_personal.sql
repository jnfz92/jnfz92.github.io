create table if not exists public.vocabulario_personal (
 user_id uuid not null references auth.users(id) on delete cascade,
 term_key text not null check(char_length(term_key) between 1 and 160),
 en text not null check(char_length(en) between 1 and 160),
 es text not null check(char_length(es) between 1 and 400),
 example text not null default '' check(char_length(example)<=700),
 article_slug text check(char_length(article_slug)<=200),
 created_at timestamptz not null default now(),
 next_review_at timestamptz not null default now(),
 streak integer not null default 0 check(streak>=0),
 last_grade integer check(last_grade between 0 and 2),
 first_seen_day date,
 primary key(user_id,term_key)
);
alter table public.vocabulario_personal enable row level security;
revoke all on public.vocabulario_personal from public,anon;
grant select,insert,update,delete on public.vocabulario_personal to authenticated;
create policy "Personal vocabulary owner" on public.vocabulario_personal for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create index if not exists vocabulario_personal_due_idx on public.vocabulario_personal(user_id,next_review_at);
