-- One line for each table: its name, the number of rows and a checksum of everything in them. The order
-- of the rows doesn't matter.
SELECT c.relname || ' ' || (xpath('/row/result/text()', query_to_xml(format(
  'SELECT count(*) || '' '' || coalesce(sum(hashtextextended(t::text, 0)), 0) AS result FROM %s AS t',
  c.oid::regclass
), false, true, '')))[1]::text
FROM pg_class c
WHERE c.relkind = 'r' AND c.relnamespace = 'public'::regnamespace
ORDER BY c.relname COLLATE "C";
