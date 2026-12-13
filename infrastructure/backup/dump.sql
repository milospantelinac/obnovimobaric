-- pg_dump and the checksums see the database in the same moment. So the checksums can prove later that
-- nothing is missing, although people use the site during the backup.
\getenv target TARGET

BEGIN ISOLATION LEVEL REPEATABLE READ, READ ONLY;
SELECT pg_export_snapshot() AS snapshot \gset
\setenv SNAPSHOT :snapshot
\! pg_dump --snapshot="$SNAPSHOT" --format=custom --no-owner --no-privileges --file="$TARGET/database.dump" || touch "$TARGET/failed"
\ir rows.sql
COMMIT;
