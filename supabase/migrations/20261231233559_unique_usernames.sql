begin;

create schema gamelog_accounts;
revoke all on schema gamelog_accounts from public;
grant usage on schema gamelog_accounts to anon, authenticated;

create table gamelog_accounts.usernames (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text collate "C" not null check (username ~ '^[A-Za-z0-9_]{3,24}$')
);
create unique index gamelog_username_unique on gamelog_accounts.usernames (lower(username));
alter table gamelog_accounts.usernames enable row level security;
revoke all on gamelog_accounts.usernames from public, anon, authenticated;

-- Reserve the name in the same transaction as the account, even for direct Auth requests.
create function gamelog_accounts.reserve_username() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(new.raw_user_meta_data -> 'username') is distinct from 'string' then
    raise exception 'Username required';
  end if;
  insert into gamelog_accounts.usernames (user_id, username)
    values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$;
revoke all on function gamelog_accounts.reserve_username() from public, anon, authenticated;
create trigger gamelog_reserve_username after insert on auth.users
  for each row execute function gamelog_accounts.reserve_username();

-- Expose only an exact availability check, never the owner or their email.
create function gamelog_accounts.available(candidate text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(candidate collate "C" ~ '^[A-Za-z0-9_]{3,24}$', false)
    and not exists (select from gamelog_accounts.usernames
                    where lower(username) = lower(candidate collate "C"));
$$;
create function public.username_available(candidate text) returns boolean
language sql stable security invoker set search_path = '' as $$
  select gamelog_accounts.available(candidate);
$$;
revoke all on function gamelog_accounts.available(text), public.username_available(text) from public;
grant execute on function gamelog_accounts.available(text), public.username_available(text) to anon, authenticated;

commit;
