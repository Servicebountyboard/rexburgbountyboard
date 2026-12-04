-- Read-only metadata inspection for docs/development/DATABASE_SECURITY.md.
-- Run in the SQL Editor of project hnqqbclzrxypukgmdajx as an administrator.
-- Confirm the selected project in the dashboard; the database name alone
-- cannot identify a hosted Supabase project.
--
-- Returns one JSON document. It does not read application records, invoke
-- application functions, change grants, or alter database objects.
-- This is an inspection query, not a migration or a test suite.
-- Review function bodies before sharing output; do not commit secrets or
-- sensitive function literals if the deployed definitions contain any.
--
-- Catalog dependencies do not capture all PL/pgSQL/dynamic SQL references.
-- Review function definitions alongside the recorded dependencies.
-- Auth leaked-password protection, project plan, exposed API schemas, and
-- a refreshed Security Advisor report must be inspected separately.

with
  inspected_roles as (
    select oid, rolname, rolsuper, rolinherit, rolbypassrls
    from pg_catalog.pg_roles
    where rolname in ('anon', 'authenticated', 'authenticator', 'service_role', 'postgres')
  ),
  inspected_functions as (
    select p.oid, p.pronamespace, p.proowner, p.proname, p.prosecdef,
      p.proconfig, p.proacl, n.nspname,
      pg_catalog.pg_get_function_identity_arguments(p.oid) as identity_arguments,
      pg_catalog.pg_get_function_result(p.oid) as result_type,
      pg_catalog.pg_get_functiondef(p.oid) as definition
    from pg_catalog.pg_proc as p
    join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
    where n.nspname in ('public', 'rbb_private')
      and p.prokind = 'f'
      and not exists (
        select 1 from pg_catalog.pg_depend as d
        where d.classid = 'pg_catalog.pg_proc'::regclass
          and d.objid = p.oid and d.deptype = 'e'
      )
  ),
  inspected_relations as (
    select c.oid, c.relowner, c.relname, c.relkind, c.relacl,
      c.relrowsecurity, c.relforcerowsecurity, n.nspname
    from pg_catalog.pg_class as c
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where n.nspname in ('public', 'rbb_private')
      and c.relkind in ('r', 'p', 'v', 'm', 'f')
  )
select pg_catalog.jsonb_build_object(
  'snapshot', pg_catalog.jsonb_build_object(
    'observed_at', pg_catalog.statement_timestamp(),
    'database', pg_catalog.current_database(),
    'current_role', current_user,
    'server_version', pg_catalog.current_setting('server_version')
  ),
  'functions', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'schema', f.nspname, 'name', f.proname,
      'identity_arguments', f.identity_arguments, 'result_type', f.result_type,
      'owner', pg_catalog.pg_get_userbyid(f.proowner),
      'security_definer', f.prosecdef, 'configuration', f.proconfig,
      'definition', f.definition, 'definition_md5', pg_catalog.md5(f.definition),
      'grants', (
        select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'grantor', pg_catalog.pg_get_userbyid(a.grantor),
          'grantee', case when a.grantee = 0 then 'PUBLIC'
            else pg_catalog.pg_get_userbyid(a.grantee) end,
          'privilege', a.privilege_type, 'grantable', a.is_grantable
        )), '[]'::jsonb)
        from pg_catalog.aclexplode(coalesce(
          f.proacl, pg_catalog.acldefault('f', f.proowner)
        )) as a
      ),
      'effective_execute', (
        select coalesce(pg_catalog.jsonb_object_agg(
          r.rolname, pg_catalog.has_function_privilege(r.oid, f.oid, 'EXECUTE')
        ), '{}'::jsonb) from inspected_roles as r
      )
    ) order by f.nspname, f.proname, f.identity_arguments), '[]'::jsonb)
    from inspected_functions as f
  ),
  'schemas', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'schema', n.nspname, 'owner', pg_catalog.pg_get_userbyid(n.nspowner),
      'acl', n.nspacl,
      'effective_access', (
        select coalesce(pg_catalog.jsonb_object_agg(r.rolname,
          pg_catalog.jsonb_build_object(
            'usage', pg_catalog.has_schema_privilege(r.oid, n.oid, 'USAGE'),
            'create', pg_catalog.has_schema_privilege(r.oid, n.oid, 'CREATE')
          )), '{}'::jsonb) from inspected_roles as r
      )
    ) order by n.nspname), '[]'::jsonb)
    from pg_catalog.pg_namespace as n
    where n.nspname in ('public', 'rbb_private')
  ),
  'relations', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'schema', t.nspname, 'name', t.relname, 'kind', t.relkind,
      'owner', pg_catalog.pg_get_userbyid(t.relowner),
      'rls_enabled', t.relrowsecurity, 'rls_forced', t.relforcerowsecurity,
      'view_definition', case when t.relkind in ('v', 'm')
        then pg_catalog.pg_get_viewdef(t.oid, true) else null end,
      'grants', (
        select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'grantor', pg_catalog.pg_get_userbyid(a.grantor),
          'grantee', case when a.grantee = 0 then 'PUBLIC'
            else pg_catalog.pg_get_userbyid(a.grantee) end,
          'privilege', a.privilege_type, 'grantable', a.is_grantable
        )), '[]'::jsonb)
        from pg_catalog.aclexplode(coalesce(
          t.relacl, pg_catalog.acldefault('r', t.relowner)
        )) as a
      ),
      'columns', (
        select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'name', a.attname, 'type', pg_catalog.format_type(a.atttypid, a.atttypmod),
          'not_null', a.attnotnull, 'identity', a.attidentity,
          'generated', a.attgenerated, 'column_acl', a.attacl,
          'default', pg_catalog.pg_get_expr(d.adbin, d.adrelid)
        ) order by a.attnum), '[]'::jsonb)
        from pg_catalog.pg_attribute as a
        left join pg_catalog.pg_attrdef as d
          on d.adrelid = a.attrelid and d.adnum = a.attnum
        where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
      ),
      'constraints', (
        select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'name', c.conname, 'definition', pg_catalog.pg_get_constraintdef(c.oid, true),
          'validated', c.convalidated
        ) order by c.conname), '[]'::jsonb)
        from pg_catalog.pg_constraint as c where c.conrelid = t.oid
      ),
      'indexes', (
        select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
          'definition', pg_catalog.pg_get_indexdef(i.indexrelid),
          'valid', i.indisvalid, 'unique', i.indisunique
        ) order by i.indexrelid), '[]'::jsonb)
        from pg_catalog.pg_index as i where i.indrelid = t.oid
      )
    ) order by t.nspname, t.relname), '[]'::jsonb)
    from inspected_relations as t
  ),
  'policies', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(p)
      order by p.schemaname, p.tablename, p.policyname), '[]'::jsonb)
    from pg_catalog.pg_policies as p
    where p.schemaname in ('public', 'rbb_private')
  ),
  'triggers', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'schema', n.nspname, 'relation', c.relname, 'name', t.tgname,
      'enabled', t.tgenabled, 'definition', pg_catalog.pg_get_triggerdef(t.oid, true),
      'function', t.tgfoid::regprocedure::text
    ) order by n.nspname, c.relname, t.tgname), '[]'::jsonb)
    from pg_catalog.pg_trigger as t
    join pg_catalog.pg_class as c on c.oid = t.tgrelid
    join pg_catalog.pg_namespace as n on n.oid = c.relnamespace
    where not t.tgisinternal and (
      n.nspname in ('public', 'rbb_private')
      or t.tgfoid in (select f.oid from inspected_functions as f)
    )
  ),
  'catalog_function_dependencies', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'dependent', pg_catalog.pg_describe_object(d.classid, d.objid, d.objsubid),
      'referenced', pg_catalog.pg_describe_object(d.refclassid, d.refobjid, d.refobjsubid),
      'type', d.deptype
    )), '[]'::jsonb)
    from pg_catalog.pg_depend as d
    where (d.classid = 'pg_catalog.pg_proc'::regclass
        and d.objid in (select f.oid from inspected_functions as f))
      or (d.refclassid = 'pg_catalog.pg_proc'::regclass
        and d.refobjid in (select f.oid from inspected_functions as f))
  ),
  'default_privileges', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'owner', pg_catalog.pg_get_userbyid(d.defaclrole),
      'schema', coalesce(n.nspname, '(all schemas)'), 'object_type', d.defaclobjtype,
      'grantee', case when a.grantee = 0 then 'PUBLIC'
        else pg_catalog.pg_get_userbyid(a.grantee) end,
      'privilege', a.privilege_type, 'grantable', a.is_grantable
    )), '[]'::jsonb)
    from pg_catalog.pg_default_acl as d
    left join pg_catalog.pg_namespace as n on n.oid = d.defaclnamespace
    cross join lateral pg_catalog.aclexplode(d.defaclacl) as a
    where d.defaclnamespace = 0 or n.nspname in ('public', 'rbb_private')
  ),
  'roles', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(r)
      order by r.rolname), '[]'::jsonb) from inspected_roles as r
  ),
  'role_memberships', (
    select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
      'role', pg_catalog.pg_get_userbyid(m.roleid),
      'member', pg_catalog.pg_get_userbyid(m.member), 'admin_option', m.admin_option
    )), '[]'::jsonb)
    from pg_catalog.pg_auth_members as m
  )
) as security_advisor_preflight;
