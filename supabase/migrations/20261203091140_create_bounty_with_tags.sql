-- The deployed project keeps privileged bounty operations in rbb_private.
begin;

alter table public.service_tags enable row level security;
alter table public.bounty_tags enable row level security;

-- Keep any existing read policies in force. Only define default read access
-- for installations without a read policy on the corresponding table.
do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_policies
    where schemaname = 'public' and tablename = 'service_tags'
      and permissive = 'PERMISSIVE' and cmd in ('SELECT', 'ALL')
  ) then
    create policy rbb_service_tags_catalog_read on public.service_tags
      for select to authenticated using ((select auth.uid()) is not null);
  end if;

  if not exists (
    select 1 from pg_catalog.pg_policies
    where schemaname = 'public' and tablename = 'bounty_tags'
      and permissive = 'PERMISSIVE' and cmd in ('SELECT', 'ALL')
  ) then
    create policy rbb_bounty_tags_read on public.bounty_tags
      for select to authenticated using (true);
  end if;

  -- Both lookups run with the caller's existing read permissions and RLS.
  -- The hosted project already has this restrictive policy.
  if not exists (
    select 1 from pg_catalog.pg_policies
    where schemaname = 'public' and tablename = 'bounty_tags'
      and policyname = 'rbb_bounty_tags_require_visible_bounty'
  ) then
    create policy rbb_bounty_tags_require_visible_bounty on public.bounty_tags
      as restrictive for select to anon, authenticated using (
        (select auth.uid()) is not null and
        exists (select 1 from public.bounties as bounty where bounty.bounty_id = bounty_tags.bounty_id) and
        exists (select 1 from public.service_tags as tag where tag.tag_id = bounty_tags.tag_id)
      );
  end if;

  if not pg_catalog.has_table_privilege('authenticated', 'public.service_tags', 'SELECT') then
    grant select (tag_id, tag_name, tag_slug, icon_name, color) on public.service_tags to authenticated;
  end if;
  if not pg_catalog.has_table_privilege('authenticated', 'public.bounty_tags', 'SELECT') then
    grant select (bounty_id, tag_id) on public.bounty_tags to authenticated;
  end if;
end $$;

revoke references, trigger, truncate on public.bounty_tags, public.service_tags from anon, authenticated;

-- Preserve the trusted creation path. The wrapper only writes associations
-- for a bounty that create_bounty just returned for the authenticated caller.
create or replace function rbb_private.create_bounty_with_tags(
  p_title text,
  p_description text,
  p_materials text,
  p_estimated_minutes integer,
  p_address text,
  p_tag_ids bigint[]
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_bounty_id bigint;
begin
  if v_user_id is null then
    raise exception 'Sign in to post a bounty.' using errcode = '42501';
  end if;

  if pg_catalog.char_length(pg_catalog.btrim(p_address)) > 255 then
    raise exception 'Meeting address must be 255 characters or fewer.' using errcode = '22023';
  end if;

  if p_tag_ids is null
    or pg_catalog.array_ndims(p_tag_ids) > 1
    or exists (select 1 from pg_catalog.unnest(p_tag_ids) as tag(id) where id is null or id <= 0)
    or pg_catalog.cardinality(p_tag_ids) <> (select count(distinct id) from pg_catalog.unnest(p_tag_ids) as tag(id))
  then
    raise exception 'Select distinct, valid service tags.' using errcode = '22023';
  end if;

  if (select count(*) from public.service_tags where tag_id = any(p_tag_ids)) <> pg_catalog.cardinality(p_tag_ids) then
    raise exception 'A selected service tag is no longer available.' using errcode = '22023';
  end if;

  v_bounty_id := rbb_private.create_bounty(
    p_title => p_title,
    p_description => p_description,
    p_materials => p_materials,
    p_estimated_minutes => p_estimated_minutes,
    p_address => p_address
  );

  if not exists (
    select 1 from public.bounties
    where bounty_id = v_bounty_id and poster_id = v_user_id
  ) then
    raise exception 'No bounty was created for the current account.' using errcode = '42501';
  end if;

  insert into public.bounty_tags (bounty_id, tag_id)
  select v_bounty_id, id from pg_catalog.unnest(p_tag_ids) as tag(id);

  return v_bounty_id;
end;
$$;

revoke all on function rbb_private.create_bounty_with_tags(text, text, text, integer, text, bigint[]) from public, anon, authenticated;
grant execute on function rbb_private.create_bounty_with_tags(text, text, text, integer, text, bigint[]) to authenticated;

create or replace function public.create_bounty_with_tags(
  p_title text,
  p_description text,
  p_materials text,
  p_estimated_minutes integer,
  p_address text,
  p_tag_ids bigint[]
)
returns bigint
language sql
security invoker
set search_path = ''
as $$
  select rbb_private.create_bounty_with_tags(
    p_title, p_description, p_materials, p_estimated_minutes, p_address, p_tag_ids
  );
$$;

revoke all on function public.create_bounty_with_tags(text, text, text, integer, text, bigint[]) from public, anon, authenticated;
grant execute on function public.create_bounty_with_tags(text, text, text, integer, text, bigint[]) to authenticated;
notify pgrst, 'reload schema';

commit;
