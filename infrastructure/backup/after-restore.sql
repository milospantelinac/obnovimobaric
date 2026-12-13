-- Things in a backup that must not come back to life, whatever the reason for restoring.
BEGIN;

-- Links from e-mails that were used since then would work a second time.
DELETE FROM "UserToken";

-- Everybody signs in again. Sessions that were ended since then would otherwise be open again.
DELETE FROM "Session";

-- These were sent shortly after the backup was made.
DELETE FROM "Notification" WHERE "status" = 'PENDING';

-- The log has a gap now. This explains it.
INSERT INTO "AuditLog" ("action", "entityType", "metadata")
VALUES ('BACKUP_RESTORED_ON_SERVER', 'Database', jsonb_build_object('backup', :'name'));

COMMIT;
