-- Rules the database enforces on its own, whatever the application code does.
-- Each one protects a promise the platform makes to families, donors or visitors.

-- ------------------------------------------------------------------ needs

-- A material has a quantity and a unit. A service has neither.
ALTER TABLE "Requirement" ADD CONSTRAINT "Requirement_quantity_matches_type" CHECK (
  ("type" = 'MATERIAL' AND "requiredQuantity" IS NOT NULL AND "unit" IS NOT NULL)
  OR
  ("type" = 'SERVICE' AND "requiredQuantity" IS NULL AND "unit" IS NULL AND "confirmedQuantity" = 0)
);

ALTER TABLE "Requirement" ADD CONSTRAINT "Requirement_quantity_positive" CHECK (
  "requiredQuantity" IS NULL OR "requiredQuantity" > 0
);

-- Nobody can receive more than was asked for, not even through two simultaneous confirmations.
ALTER TABLE "Requirement" ADD CONSTRAINT "Requirement_confirmed_within_required" CHECK (
  "confirmedQuantity" >= 0
  AND ("requiredQuantity" IS NULL OR "confirmedQuantity" <= "requiredQuantity")
);

-- There is no half of a window.
ALTER TABLE "Requirement" ADD CONSTRAINT "Requirement_whole_units" CHECK (
  "unit" IS NULL
  OR "unit" NOT IN ('PIECE', 'BAG', 'PALLET', 'SET')
  OR ("requiredQuantity" = trunc("requiredQuantity") AND "confirmedQuantity" = trunc("confirmedQuantity"))
);

-- "Urgent" always means that somebody reviewed a stated reason.
ALTER TABLE "Requirement" ADD CONSTRAINT "Requirement_urgent_is_approved" CHECK (
  "priority" <> 'URGENT' OR ("urgencyStatus" = 'APPROVED' AND "urgencyCriterion" IS NOT NULL)
);

-- --------------------------------------------------------------- projects

-- Nothing becomes public without an administrative review.
ALTER TABLE "ReconstructionProject" ADD CONSTRAINT "ReconstructionProject_public_is_reviewed" CHECK (
  "status" NOT IN ('PUBLISHED', 'IN_PROGRESS', 'COMPLETED')
  OR ("moderationStatus" = 'APPROVED' AND "publishedAt" IS NOT NULL)
);

ALTER TABLE "ReconstructionProject" ADD CONSTRAINT "ReconstructionProject_completed_has_date" CHECK (
  "status" <> 'COMPLETED' OR "completedAt" IS NOT NULL
);

-- "Independently verified" is never shown without saying by whom and when.
ALTER TABLE "ReconstructionProject" ADD CONSTRAINT "ReconstructionProject_verification_has_source" CHECK (
  "damageVerificationStatus" = 'NOT_VERIFIED'
  OR ("damageVerificationSource" IS NOT NULL AND "damageVerifiedAt" IS NOT NULL)
);

-- A digit in the location is a house number.
ALTER TABLE "ReconstructionProject" ADD CONSTRAINT "ReconstructionProject_location_is_approximate" CHECK (
  "approximateLocation" IS NULL OR "approximateLocation" !~ '[0-9]'
);

-- ---------------------------------------------------------------- contact

-- The number exists in this table only while its owner agrees to it being public.
ALTER TABLE "ProjectContact" ADD CONSTRAINT "ProjectContact_phone_only_with_consent" CHECK (
  ("isPublic" AND "phone" IS NOT NULL AND "consentedAt" IS NOT NULL)
  OR
  (NOT "isPublic" AND "phone" IS NULL AND "consentedAt" IS NULL)
);

-- ------------------------------------------------- offers, contributions

ALTER TABLE "AssistanceOffer" ADD CONSTRAINT "AssistanceOffer_quantity_positive" CHECK (
  "quantity" IS NULL OR "quantity" > 0
);

ALTER TABLE "AssistanceOffer" ADD CONSTRAINT "AssistanceOffer_can_be_answered" CHECK (
  "donorPhone" IS NOT NULL OR "donorEmail" IS NOT NULL OR "anonymizedAt" IS NOT NULL
);

ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_has_content" CHECK (
  ("quantity" IS NOT NULL AND "quantity" > 0) OR "completedScope" IS NOT NULL
);

ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_void_is_explained" CHECK (
  ("status" = 'VOIDED') = ("voidedAt" IS NOT NULL)
);

-- ----------------------------------------------------------------- images

-- One cover photograph per project.
CREATE UNIQUE INDEX "ProjectImage_one_cover_per_project" ON "ProjectImage" ("projectId") WHERE "isCover";

-- -------------------------------------------------------------- audit log

CREATE FUNCTION "refuse_audit_log_change"() RETURNS trigger
  LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'AuditLog is append-only';
END;
$$;

CREATE TRIGGER "AuditLog_is_append_only"
  BEFORE UPDATE OR DELETE OR TRUNCATE ON "AuditLog"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_audit_log_change"();
