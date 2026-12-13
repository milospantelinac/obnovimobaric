-- The folders in which the database expects files.
SELECT "storageKey" FROM "ProjectImage"
UNION ALL
SELECT "logoKey" FROM "Organization" WHERE "logoKey" IS NOT NULL;
