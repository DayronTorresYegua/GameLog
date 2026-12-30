begin;
create table public.gamelog_libraries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  games jsonb not null default '[]' check (jsonb_typeof(games) = 'array'),
  profile jsonb not null default '{}' check (jsonb_typeof(profile) = 'object')
);
alter table public.gamelog_libraries enable row level security;
revoke all on public.gamelog_libraries from public, anon, authenticated;
grant select, insert, update on public.gamelog_libraries to authenticated;
create policy own_library on public.gamelog_libraries
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
commit;
