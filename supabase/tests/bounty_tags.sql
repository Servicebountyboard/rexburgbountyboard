\set ON_ERROR_STOP on
-- Run only in a disposable, empty PostgreSQL database.
create role anon;
create role authenticated;
create schema auth;
create schema rbb_private;
grant usage on schema rbb_private to authenticated;
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;

create table public.bounties (
  bounty_id bigint generated always as identity primary key,
  poster_id uuid not null,
  title text not null,
  posted boolean not null default true
);
create table public.service_tags (
  tag_id bigint primary key,
  tag_name varchar not null,
  tag_slug varchar not null,
  icon_name varchar,
  color varchar
);
create table public.bounty_tags (
  bounty_id bigint references public.bounties,
  tag_id bigint references public.service_tags,
  created_at timestamptz not null default now(),
  primary key (bounty_id, tag_id)
);

alter table public.bounties enable row level security;
grant select on public.bounties to authenticated;
create policy visible_bounties on public.bounties for select to authenticated
  using (posted or poster_id = auth.uid());

create function rbb_private.create_bounty(
  p_title text, p_description text, p_materials text,
  p_estimated_minutes integer, p_address text
) returns bigint language sql security definer set search_path = '' as $$
  insert into public.bounties (poster_id, title) values (auth.uid(), p_title) returning bounty_id;
$$;

insert into public.service_tags values
  (1, 'Outdoor work', 'outdoor-work', null, null),
  (2, 'Recycling', 'recycling', null, null);

\if :{?hosted_policies}
  alter table public.service_tags enable row level security;
  alter table public.bounty_tags enable row level security;
  grant select on public.bounty_tags, public.service_tags to authenticated;
  create policy rbb_service_tags_catalog_read on public.service_tags
    for select to authenticated using ((select auth.uid()) is not null);
  create policy rbb_bounty_tags_read on public.bounty_tags
    for select to authenticated using (true);
  create policy rbb_bounty_tags_require_visible_bounty on public.bounty_tags
    as restrictive for select to anon, authenticated using (
      (select auth.uid()) is not null and
      exists (select 1 from public.bounties b where b.bounty_id = bounty_tags.bounty_id) and
      exists (select 1 from public.service_tags t where t.tag_id = bounty_tags.tag_id)
    );
\else
  grant references, trigger, truncate on public.bounty_tags, public.service_tags to anon, authenticated;
\endif

create temporary table existing_tag_policies as
select oid, polname, polpermissive, polcmd, polroles, polqual::text, polwithcheck::text
from pg_policy where polrelid in ('public.bounty_tags'::regclass, 'public.service_tags'::regclass);

\ir ../migrations/20261203091140_create_bounty_with_tags.sql
\ir ../migrations/20261203091140_create_bounty_with_tags.sql

do $$
begin
  if exists (
    select * from existing_tag_policies
    except
    select oid, polname, polpermissive, polcmd, polroles, polqual::text, polwithcheck::text
    from pg_policy where polrelid in ('public.bounty_tags'::regclass, 'public.service_tags'::regclass)
  ) then
    raise exception 'An existing tag policy changed';
  end if;
  if exists (
    select from (values ('anon'), ('authenticated')) as roles(role_name)
    cross join (values ('public.bounty_tags'), ('public.service_tags')) as tables(table_name)
    where has_table_privilege(role_name, table_name, 'REFERENCES,TRIGGER,TRUNCATE')
  ) then
    raise exception 'A client role still has non-read table privileges';
  end if;
  if exists (select from existing_tag_policies)
    and not (
      has_table_privilege('authenticated', 'public.bounty_tags', 'SELECT')
      and has_table_privilege('authenticated', 'public.service_tags', 'SELECT')
    )
  then
    raise exception 'Existing table-level read grants changed';
  end if;
  if (select prosecdef from pg_proc where oid =
    'public.create_bounty_with_tags(text,text,text,integer,text,bigint[])'::regprocedure)
    or not (select prosecdef from pg_proc where oid =
      'rbb_private.create_bounty_with_tags(text,text,text,integer,text,bigint[])'::regprocedure)
  then
    raise exception 'Unexpected privilege context for bounty creation';
  end if;
end;
$$;

-- Force an association failure after the parent insert to test atomicity.
create function public.reject_test_association() returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.bounties where bounty_id = new.bounty_id and title = 'Fail association') then
    raise check_violation;
  end if;
  return new;
end;
$$;
create trigger reject_test_association before insert on public.bounty_tags
  for each row execute function public.reject_test_association();

set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';

do $$
declare
  v_empty bigint;
  v_single bigint;
  v_multiple bigint;
  v_invalid bigint[];
begin
  v_empty := public.create_bounty_with_tags('Untagged', 'Test', null, 5, null, '{}');
  v_single := public.create_bounty_with_tags('Single tag', 'Test', null, 5, null, '{1}');
  v_multiple := public.create_bounty_with_tags('Multiple tags', 'Test', null, 5, null, '{1,2}');
  if exists (select from public.bounty_tags where bounty_id = v_empty)
    or (select array_agg(tag_id order by tag_id) from public.bounty_tags where bounty_id = v_single) is distinct from array[1::bigint]
    or (select array_agg(tag_id order by tag_id) from public.bounty_tags where bounty_id = v_multiple) is distinct from array[1::bigint, 2::bigint]
  then
    raise exception 'Unexpected associations';
  end if;

  for v_invalid in select ids from (values
    (null::bigint[]), ('{1,1}'::bigint[]), ('{0}'::bigint[]), ('{null}'::bigint[]), ('{999}'::bigint[]), ('{{1,2}}'::bigint[])
  ) as cases(ids) loop
    begin
      perform public.create_bounty_with_tags('Invalid tags', 'Test', null, 5, null, v_invalid);
      raise exception 'Invalid tags accepted: %', v_invalid;
    exception when invalid_parameter_value then null;
    end;
  end loop;

  begin
    perform public.create_bounty_with_tags('Invalid address', 'Test', null, 5, repeat('a', 256), '{}');
    raise exception 'Oversized address was accepted';
  exception when invalid_parameter_value then null;
  end;

  begin
    perform public.create_bounty_with_tags('Fail association', 'Test', null, 5, null, '{1}');
    raise exception 'Unexpected success after association failure';
  exception when check_violation then null;
  end;
  if exists (select from public.bounties where title in ('Invalid tags', 'Invalid address', 'Fail association')) then
    raise exception 'Failed creation left a parent row';
  end if;

  begin
    insert into public.bounty_tags values (v_empty, 1);
    raise exception 'Direct association write succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
update public.bounties set posted = false where title = 'Single tag';
set role authenticated;
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';

do $$
begin
  if (select count(*) from public.service_tags) <> 2 or (select count(*) from public.bounty_tags) <> 2 then
    raise exception 'Another account could not see public tags or could see a hidden bounty association';
  end if;
end;
$$;

reset request.jwt.claim.sub;
set role anon;

do $$
begin
  begin
    perform public.create_bounty_with_tags('Signed out', 'Test', null, 5, null, '{}');
    raise exception 'Anonymous creation succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;
