begin;

-- Keep the original rows intact. Existing clients can still read v1 for recovery.
alter table public.gamelog_libraries add column schema_version smallint not null default 1;

create table public.gamelog_images (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  content text not null,
  primary key (user_id, id),
  byte_count integer generated always as (octet_length(decode(split_part(content, ',', 2), 'base64'))) stored,
  constraint image_size check (octet_length(content) <= 13981040),
  constraint image_format check (
    content ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$'
    and byte_count between 24 and 10485760
    and (content like 'data:image/jpeg;base64,/9j/%'
      or content like 'data:image/png;base64,iVBORw0KGgo%'
      or (content like 'data:image/webp;base64,UklGR%' and
        substring(decode(split_part(content, ',', 2), 'base64') from 9 for 4) = 'WEBP'::bytea))
  ),
  constraint image_id check (id = encode(sha256(convert_to(content, 'UTF8')), 'hex'))
);
alter table public.gamelog_images enable row level security;
revoke all on public.gamelog_images from public, anon, authenticated;
grant select, insert on public.gamelog_images to authenticated;
create policy read_own_images on public.gamelog_images for select to authenticated
  using (user_id = (select auth.uid()));
create policy add_own_images on public.gamelog_images for insert to authenticated
  with check (user_id = (select auth.uid()));

create schema if not exists gamelog_private;
revoke all on schema gamelog_private from public, anon;
grant usage on schema gamelog_private to authenticated;

create function gamelog_private.valid_library(owner_id uuid, games jsonb, profile jsonb, version integer)
returns boolean language plpgsql stable security invoker set search_path = '' as $$
declare
  g jsonb;
  crop jsonb;
  field text;
  src text;
  bytes bigint := octet_length('{"version":1,"games":[]}');
  image_bytes int;
  keys int;
begin
  if version not in (1,2) or jsonb_typeof(games) <> 'array' or jsonb_typeof(profile) <> 'object'
      or jsonb_array_length(games) > 10000 or octet_length(games::text) > 35000000
      or octet_length(profile::text) > 28000000 then return false; end if;
  if (profile - array['name','avatar','background','avatarCrop','backgroundCrop']) <> '{}'::jsonb
      or (profile ? 'name' and (jsonb_typeof(profile->'name') <> 'string' or length(profile->>'name') > 32))
      then return false; end if;
  foreach field in array array['avatar','background'] loop
    src := profile->>field;
    if profile ? field and (jsonb_typeof(profile->field) <> 'string' or not (
      src = '' or (version = 1 and src ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$'
        and octet_length(decode(split_part(src, ',', 2), 'base64')) <= 10485760)
      or (version = 2 and src ~ '^image:[0-9a-f]{64}$' and exists (
        select from public.gamelog_images where user_id = owner_id and id = substr(src, 7)
      ))
    )) then return false; end if;
    crop := profile->(field || 'Crop');
    if crop is not null and (
      coalesce(src, '') <> '' and jsonb_typeof(crop) = 'object'
      and crop - array['x','y','zoom'] = '{}'::jsonb
      and jsonb_typeof(crop->'x') = 'number' and (crop->>'x')::numeric between 0 and 1
      and jsonb_typeof(crop->'y') = 'number' and (crop->>'y')::numeric between 0 and 1
      and jsonb_typeof(crop->'zoom') = 'number' and (crop->>'zoom')::numeric between 1 and 4
    ) is not true then return false; end if;
  end loop;

  if (select count(distinct value->>'id') from jsonb_array_elements(games)) <> jsonb_array_length(games)
    then return false; end if;
  for g in select value from jsonb_array_elements(games) loop
    if (
      jsonb_typeof(g) = 'object' and g - array['id','title','original','status','platform','genre','updated',
        'notes','year','score','hours','cover','startDate','endDate','example','favorite','platforms'] = '{}'::jsonb
      and jsonb_typeof(g->'id') = 'string' and g->>'id' ~ '^[A-Za-z0-9_-]{1,128}$'
      and jsonb_typeof(g->'title') = 'string' and length(g->>'title') <= 200 and g->>'title' ~ '[^[:space:]]'
      and jsonb_typeof(g->'notes') = 'string' and length(g->>'notes') <= 5000
      and jsonb_typeof(g->'platform') = 'string' and length(g->>'platform') between 1 and 128
      and jsonb_typeof(g->'genre') = 'string' and length(g->>'genre') <= 64
      and (not g ? 'original' or (jsonb_typeof(g->'original') = 'string' and length(g->>'original') <= 200))
      and g->>'status' in ('playing','completed','planned','paused','dropped')
      and jsonb_typeof(g->'favorite') = 'boolean' and (not g ? 'example' or g->'example' = 'false'::jsonb)
      and jsonb_typeof(g->'updated') = 'number' and abs((g->>'updated')::numeric) <= 9007199254740991
      and mod((g->>'updated')::numeric, 1) = 0
      and (g->'year' = 'null'::jsonb or (jsonb_typeof(g->'year') = 'number'
        and (g->>'year')::numeric between 1900 and 2200 and mod((g->>'year')::numeric, 1) = 0))
      and (g->'score' = 'null'::jsonb or (jsonb_typeof(g->'score') = 'number'
        and (g->>'score')::numeric between 0 and 10 and mod((g->>'score')::numeric, 0.1) = 0))
      and (not g ? 'hours' or (jsonb_typeof(g->'hours') = 'number'
        and (g->>'hours')::numeric between 0 and 999999 and mod((g->>'hours')::numeric, 0.1) = 0))
      and jsonb_typeof(g->'cover') = 'string'
    ) is not true then return false; end if;

    foreach field in array array['startDate','endDate'] loop
      if g ? field and (jsonb_typeof(g->field) <> 'string' or (g->>field <> '' and
        (g->>field !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' or to_char((g->>field)::date,'YYYY-MM-DD') <> g->>field)))
        then return false; end if;
    end loop;
    if g->>'endDate' <> '' and g->>'startDate' > g->>'endDate' then return false; end if;
    if g ? 'platforms' then
      if jsonb_typeof(g->'platforms') <> 'array' or jsonb_array_length(g->'platforms') > 256 or exists (
        select from jsonb_array_elements(g->'platforms') where jsonb_typeof(value) <> 'string'
          or length(value #>> '{}') not between 1 and 128
      ) then return false; end if;
      bytes := bytes - greatest(jsonb_array_length(g->'platforms') - 1, 0);
    end if;
    -- Exclude the spaces added by jsonb and count the full portable image per occurrence.
    select count(*) into keys from jsonb_object_keys(g);
    bytes := bytes + octet_length(g::text) - (2 * keys - 1) + 1;
    src := g->>'cover';
    if version = 2 and src ~ '^image:[0-9a-f]{64}$' then
      select octet_length(content) into image_bytes from public.gamelog_images
        where user_id = owner_id and id = substr(src, 7)
        and byte_count <= 5242880;
      if not found then return false; end if;
      bytes := bytes + image_bytes - length(src);
    elsif version = 1 and src ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$' then
      if octet_length(decode(split_part(src, ',', 2),'base64')) > 5242880 then return false; end if;
    elsif src <> '' and (length(src) > 512 or not (
      src ~ '^/covers/[a-zA-Z0-9_-]+\.(jpg|webp)$'
      or src ~* '^https://images\.launchbox-app\.com/(r2_)?[a-f0-9-]+\.(jpg|jpeg|png)$'
      or src ~ '^https://shared\.fastly\.steamstatic\.com/store_item_assets/steam/apps/[a-zA-Z0-9_./-]+$'
    )) then return false; end if;
    if bytes - 1 > 33554432 then return false; end if;
  end loop;
  return true;
exception when data_exception then return false;
end;
$$;
revoke all on function gamelog_private.valid_library from public, anon;
grant execute on function gamelog_private.valid_library to authenticated;

-- Preflight is diagnostic only. Do not rewrite or discard incompatible snapshots.
do $$
declare incompatible bigint;
begin
  select count(*) into incompatible from public.gamelog_libraries
    where not gamelog_private.valid_library(user_id, games, profile, schema_version);
  raise notice 'Filas antiguas para revisar antes de validar: %', incompatible;
end;
$$;

alter table public.gamelog_libraries alter column schema_version set default 2;
alter table public.gamelog_libraries add constraint library_v2
  check (schema_version = 2 and gamelog_private.valid_library(user_id, games, profile, schema_version)) not valid;
-- No legacy records need conversion on an empty installation.
do $$
begin
  if not exists (select from public.gamelog_libraries where schema_version <> 2) then
    alter table public.gamelog_libraries validate constraint library_v2;
  end if;
end;
$$;
commit;
