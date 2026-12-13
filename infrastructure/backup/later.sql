-- A backup is the past. Since then somebody may have hidden their phone number, removed a photograph of
-- their children or erased their account, and restoring must not undo that.
--
-- The schema "later" holds what the present database says. Only things that it really knows are used:
-- in an empty database on a new server there is nothing, so nothing changes. "taken" is the moment in
-- which the backup was made.
SET client_min_messages = warning;
BEGIN;

-- Accounts that were suspended or asked to be deleted.
WITH changed AS (
  UPDATE "User" u
  SET "status" = l.status::"UserStatus",
      "suspensionReason" = l.reason,
      "deletionScheduledFor" = l.erase_at
  FROM later.account l
  WHERE u.id = l.id AND l.status <> 'ACTIVE' AND u."status" = 'ACTIVE'
  RETURNING 1
)
SELECT 'accounts suspended or closed again: ' || count(*) FROM changed;

-- Accounts that were already erased. The API erases them once more within an hour, together with all
-- that belongs to them. Until then nothing of theirs is public.
WITH changed AS (
  UPDATE "User" u
  SET "status" = 'DELETION_REQUESTED', "deletionScheduledFor" = now() AT TIME ZONE 'UTC'
  FROM later.erased l
  WHERE u.id = l.id
  RETURNING 1
)
SELECT 'accounts to be erased again: ' || count(*) FROM changed;

-- Somebody who has changed a stolen password must not get the old one back.
UPDATE "User" u
SET "passwordHash" = l.password
FROM later.account l
WHERE u.id = l.id AND u."passwordHash" <> l.password;

-- Phone numbers. If a project has a different number now, the old one may already belong to somebody
-- else.
WITH changed AS (
  UPDATE "ProjectContact" c
  SET "phone" = NULL, "isPublic" = false, "consentedAt" = NULL
  FROM later.contact l
  WHERE c."projectId" = l.project_id AND c."isPublic" AND l.phone IS NULL
  RETURNING c."projectId"
), withdrawn AS (
  UPDATE "ConsentRecord" r
  SET "withdrawnAt" = now() AT TIME ZONE 'UTC'
  FROM changed
  WHERE r."projectId" = changed."projectId" AND r."type" = 'PUBLIC_PHONE' AND r."withdrawnAt" IS NULL
)
SELECT 'phone numbers hidden again: ' || count(*) FROM changed;

UPDATE "ProjectContact" c
SET "phone" = l.phone
FROM later.contact l
WHERE c."projectId" = l.project_id AND c."isPublic" AND l.phone IS NOT NULL;

-- Projects that an administrator has taken off the site. Also those from whose text an administrator
-- has removed something: it stands in the backup again, so that has to be repeated before the project
-- returns.
WITH decision AS (
  SELECT DISTINCT ON (l.id)
    l.id,
    CASE WHEN l.moderation = 'SUSPENDED' THEN d.reason
      ELSE 'Posle vraćanja rezervne kopije administrator mora ponovo da ukloni deo teksta.'
    END AS reason
  FROM later.project l
  LEFT JOIN later.decision d ON d.project_id = l.id
    AND d.action IN ('SUSPENDED', 'CONTENT_REDACTED') AND d.created_at > :'taken'
  WHERE l.moderation = 'SUSPENDED' OR d.action = 'CONTENT_REDACTED'
  ORDER BY l.id, d.action = 'SUSPENDED' DESC, d.created_at DESC
), changed AS (
  UPDATE "ReconstructionProject" p
  SET "statusBeforeHidden" = p."status", "status" = 'UNPUBLISHED', "moderationStatus" = 'SUSPENDED'
  FROM decision
  WHERE p.id = decision.id AND p."status" IN ('PUBLISHED', 'IN_PROGRESS', 'COMPLETED')
  RETURNING p.id, decision.reason
), explained AS (
  INSERT INTO "ModerationRecord" ("id", "projectId", "action", "reason")
  SELECT gen_random_uuid(), changed.id, 'SUSPENDED', changed.reason FROM changed
)
SELECT 'projects suspended again: ' || count(*) FROM changed;

-- Projects that the family itself has hidden or archived. The family can show them again at any time.
WITH changed AS (
  UPDATE "ReconstructionProject" p
  SET "statusBeforeHidden" = p."status", "status" = 'UNPUBLISHED'
  FROM later.project l
  WHERE p.id = l.id
    AND p."status" IN ('PUBLISHED', 'IN_PROGRESS', 'COMPLETED')
    AND l.status NOT IN ('PUBLISHED', 'IN_PROGRESS', 'COMPLETED')
  RETURNING 1
)
SELECT 'projects hidden again: ' || count(*) FROM changed;

-- Photographs and posts that were deleted or hidden. Posts about deliveries aren't counted: they
-- disappear together with a need, so a missing one may be just what was lost.
WITH changed AS (
  DELETE FROM "ProjectImage" i
  USING later.project p
  WHERE i."projectId" = p.id AND NOT EXISTS (SELECT 1 FROM later.image l WHERE l.id = i.id)
  RETURNING 1
)
SELECT 'photographs removed again: ' || count(*) FROM changed;

UPDATE "ProjectImage" i
SET "hiddenAt" = l.hidden_at, "hiddenReason" = l.reason, "isCover" = false
FROM later.image l
WHERE i.id = l.id AND i."hiddenAt" IS NULL AND l.hidden_at IS NOT NULL;

DELETE FROM "ProjectUpdate" u
USING later.project p
WHERE u."projectId" = p.id AND u."type" = 'FAMILY_UPDATE'
  AND NOT EXISTS (SELECT 1 FROM later.post l WHERE l.id = u.id);

UPDATE "ProjectUpdate" u
SET "hiddenAt" = l.hidden_at
FROM later.post l
WHERE u.id = l.id AND u."hiddenAt" IS NULL AND l.hidden_at IS NOT NULL;

-- Organizations that no longer want to be named, or may not be.
UPDATE "Organization" o
SET "recognitionConsent" = o."recognitionConsent" AND l.recognition,
    "contactPublic" = o."contactPublic" AND l.contact,
    "status" = CASE WHEN l.status = 'HIDDEN' THEN 'HIDDEN'::"OrganizationStatus" ELSE o."status" END
FROM later.organization l
WHERE o.id = l.id;

-- Backups from before 13 December 2026 don't have this table yet.
SELECT to_regclass('"HelpProvider"') IS NOT NULL AS has_providers \gset
\if :has_providers

-- Offers of help whose owner has deleted them since, together with the phone number.
WITH changed AS (
  DELETE FROM "HelpProvider" h
  USING later.account a
  WHERE h."ownerId" = a.id AND NOT EXISTS (SELECT 1 FROM later.provider l WHERE l.id = h.id)
  RETURNING h."ownerId"
), withdrawn AS (
  UPDATE "ConsentRecord" r
  SET "withdrawnAt" = now() AT TIME ZONE 'UTC'
  FROM changed
  WHERE r."userId" = changed."ownerId" AND r."type" = 'PUBLIC_PROVIDER' AND r."withdrawnAt" IS NULL
)
SELECT 'offers of help removed again: ' || count(*) FROM changed;

UPDATE "HelpProvider" h
SET "isActive" = h."isActive" AND l.active,
    "status" = CASE WHEN l.status = 'HIDDEN' THEN 'HIDDEN'::"OrganizationStatus" ELSE h."status" END
FROM later.provider l
WHERE h.id = l.id;

\endif

DROP SCHEMA later CASCADE;
COMMIT;
