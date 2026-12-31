-- Extend the status allowlist without rewriting stored games or changing grants.
create or replace function gamelog_private.valid_library(owner_id uuid, games jsonb, profile jsonb, version integer)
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
      and g->>'status' in ('playing','played','completed','planned','paused','dropped')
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
