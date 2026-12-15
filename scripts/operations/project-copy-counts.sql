-- Row counts of every public table and of the auth tables the project copy
-- keeps, as one JSON object. Used by .github/workflows/copy-project-data.yml on
-- both sides of the copy. Read-only.
select coalesce(jsonb_object_agg(t.name, t.row_count), '{}'::jsonb)
from (
  select
    table_schema || '.' || table_name as name,
    (xpath(
      '/row/c/text()',
      query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')
    ))[1]::text::bigint as row_count
  from information_schema.tables
  where table_type = 'BASE TABLE'
    and (
      table_schema = 'public'
      or (table_schema = 'auth' and table_name in ('users', 'identities'))
    )
) t;
