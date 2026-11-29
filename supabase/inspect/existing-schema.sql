-- =====================================================================
-- READ-ONLY inspection of the existing Supabase project's schema.
--
-- How to run: Supabase Dashboard → SQL Editor → New query → paste all of
-- this → Run. It returns ONE cell of JSON. Copy that cell and send it.
--
-- It only reads catalogue information (structure, constraints, policies,
-- functions, grants) plus the seeded categories/configuration. It returns
-- no customer data and no keys, and it changes nothing. (The helper
-- below is a temporary function: it vanishes when the session ends.)
-- =====================================================================
create or replace function pg_temp.rows_or_note(q text)
returns jsonb language plpgsql as $f$
declare r jsonb;
begin
  execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (%s) x', q) into r;
  return r;
exception when others then
  return to_jsonb('not available: ' || sqlerrm);
end;
$f$;

with
tbl as (
  select c.oid, c.relname as name, c.relkind as kind, c.relrowsecurity as rls, c.relforcerowsecurity as force_rls,
         coalesce(s.n_live_tup, 0) as approx_rows
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  left join pg_stat_user_tables s on s.relid = c.oid
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm')
),
cols as (
  select table_name, jsonb_agg(jsonb_build_object(
    'column', column_name, 'type', case when data_type = 'USER-DEFINED' then udt_name else data_type end,
    'nullable', is_nullable = 'YES', 'default', column_default, 'generated', nullif(generation_expression, '')
  ) order by ordinal_position) as columns
  from information_schema.columns where table_schema = 'public' group by table_name
),
cons as (
  select conrelid::regclass::text as table_name,
         jsonb_agg(jsonb_build_object('name', conname, 'type', contype, 'definition', pg_get_constraintdef(oid)) order by conname) as constraints
  from pg_constraint where connamespace = 'public'::regnamespace and conrelid <> 0 group by 1
),
idx as (
  select tablename as table_name, jsonb_agg(indexdef order by indexname) as indexes
  from pg_indexes where schemaname = 'public' group by 1
),
trg as (
  select event_object_table as table_name,
         jsonb_agg(distinct jsonb_build_object('name', trigger_name, 'timing', action_timing, 'statement', action_statement)) as triggers
  from information_schema.triggers where trigger_schema = 'public' group by 1
),
pol as (
  select tablename as table_name, jsonb_agg(jsonb_build_object(
    'name', policyname, 'command', cmd, 'roles', roles, 'permissive', permissive, 'using', qual, 'with_check', with_check
  ) order by policyname) as policies
  from pg_policies where schemaname = 'public' group by 1
),
grants as (
  select table_name, jsonb_agg(distinct grantee || ':' || privilege_type) as api_grants
  from information_schema.role_table_grants
  where table_schema = 'public' and grantee in ('anon', 'authenticated')
  group by 1
)
select jsonb_pretty(jsonb_build_object(
  'postgres_version', current_setting('server_version'),
  'schemas', (select jsonb_agg(nspname order by nspname) from pg_namespace
              where nspname not like 'pg_%' and nspname not in ('information_schema')),
  'extensions', (select jsonb_agg(extname || ' ' || extversion order by extname) from pg_extension),
  'enums', (select jsonb_object_agg(t.typname, (select jsonb_agg(e.enumlabel order by e.enumsortorder) from pg_enum e where e.enumtypid = t.oid))
            from pg_type t where t.typtype = 'e' and t.typnamespace = 'public'::regnamespace),
  'tables', (select jsonb_agg(jsonb_build_object(
      'table', t.name, 'kind', t.kind, 'rls_enabled', t.rls, 'rls_forced', t.force_rls, 'approx_rows', t.approx_rows,
      'columns', c.columns, 'constraints', k.constraints, 'indexes', i.indexes,
      'triggers', g.triggers, 'policies', p.policies, 'api_grants', gr.api_grants
    ) order by t.name)
    from tbl t
    left join cols c on c.table_name = t.name
    left join cons k on k.table_name in (t.name, 'public.' || t.name)
    left join idx i on i.table_name = t.name
    left join trg g on g.table_name = t.name
    left join pol p on p.table_name = t.name
    left join grants gr on gr.table_name = t.name),
  'functions', (select jsonb_agg(jsonb_build_object(
      'schema', n.nspname, 'name', p.proname, 'args', pg_get_function_identity_arguments(p.oid),
      'returns', pg_get_function_result(p.oid), 'security_definer', p.prosecdef,
      'definition', pg_get_functiondef(p.oid)
    ) order by n.nspname, p.proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname not in ('pg_catalog', 'information_schema', 'extensions', 'auth', 'storage', 'realtime',
                            'graphql', 'graphql_public', 'vault', 'pgsodium', 'pgsodium_masks', 'net',
                            'supabase_functions', 'supabase_migrations', 'cron', 'pgbouncer', 'pgmq', 'pgtle', 'tiger', 'topology')
      and p.prokind in ('f', 'p')
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')),
  'migrations_applied', pg_temp.rows_or_note('select version, name from supabase_migrations.schema_migrations order by version'),
  'cron_jobs', pg_temp.rows_or_note('select jobname, schedule, command from cron.job'),
  'seed_apartment_categories', pg_temp.rows_or_note('select * from public.apartment_categories'),
  'seed_booking_configuration', pg_temp.rows_or_note('select * from public.booking_configuration')
)) as elicris_schema;
