-- Trigram search, used by the searchText indexes below.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('FAMILY', 'DONOR', 'ORGANIZATION', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DELETION_REQUESTED');

-- CreateEnum
CREATE TYPE "TokenType" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'CHANGES_REQUESTED', 'PUBLISHED', 'IN_PROGRESS', 'COMPLETED', 'UNPUBLISHED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "DamageVerificationStatus" AS ENUM ('NOT_VERIFIED', 'VERIFIED');

-- CreateEnum
CREATE TYPE "SafetyAssessmentStatus" AS ENUM ('REQUIRED', 'UNSURE', 'REPORTED_DONE', 'REPORTED_NOT_NEEDED');

-- CreateEnum
CREATE TYPE "DamageType" AS ENUM ('EXPLOSION', 'FIRE', 'FLOOD', 'STORM', 'EARTHQUAKE', 'LANDSLIDE', 'INDUSTRIAL_ACCIDENT', 'OTHER');

-- CreateEnum
CREATE TYPE "RequirementType" AS ENUM ('MATERIAL', 'SERVICE');

-- CreateEnum
CREATE TYPE "RequirementStatus" AS ENUM ('OPEN', 'PARTIALLY_FULFILLED', 'FULFILLED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Priority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "UrgencyCriterion" AS ENUM ('EXPOSED_TO_WEATHER', 'CANNOT_BE_SECURED', 'NO_HEATING_POWER_OR_WATER', 'FAMILY_DISPLACED');

-- CreateEnum
CREATE TYPE "UrgencyStatus" AS ENUM ('NOT_REQUESTED', 'REQUESTED', 'APPROVED', 'DECLINED');

-- CreateEnum
CREATE TYPE "HelpGroup" AS ENUM ('MATERIAL', 'CRAFT', 'TRANSPORT', 'MACHINERY', 'EXPERT', 'VOLUNTEER');

-- CreateEnum
CREATE TYPE "MeasurementUnit" AS ENUM ('PIECE', 'METER', 'SQUARE_METER', 'CUBIC_METER', 'KILOGRAM', 'TON', 'BAG', 'PALLET', 'LITER', 'SET');

-- CreateEnum
CREATE TYPE "MaterialCondition" AS ENUM ('NEW_ONLY', 'NEW_OR_REUSABLE');

-- CreateEnum
CREATE TYPE "ContactMethod" AS ENUM ('PHONE_CALL', 'SMS', 'VIBER', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "ImageKind" AS ENUM ('BEFORE', 'PROGRESS', 'AFTER');

-- CreateEnum
CREATE TYPE "ProjectUpdateType" AS ENUM ('PROJECT_PUBLISHED', 'REQUIREMENT_ADDED', 'MATERIAL_RECEIVED', 'SERVICE_COMPLETED', 'FAMILY_UPDATE', 'PHOTOS_ADDED', 'WORK_STARTED', 'PROJECT_COMPLETED');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('SUBMITTED', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'SCHEDULED', 'FULFILLED');

-- CreateEnum
CREATE TYPE "ContributionStatus" AS ENUM ('CONFIRMED', 'VOIDED');

-- CreateEnum
CREATE TYPE "OrganizationStatus" AS ENUM ('PENDING_REVIEW', 'PUBLISHED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('MONEY_REQUEST', 'FALSE_INFORMATION', 'PRIVACY', 'INAPPROPRIATE_CONTENT', 'SAFETY', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ConsentType" AS ENUM ('PRIVACY_POLICY', 'TERMS_OF_USE', 'PUBLIC_PHONE', 'PUBLIC_PROJECT', 'COMPLETED_SHOWCASE', 'OFFER_CONTACT', 'PUBLIC_RECOGNITION');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ACCOUNT_VERIFICATION', 'PASSWORD_RESET', 'PASSWORD_CHANGED', 'PROJECT_APPROVED', 'PROJECT_CHANGES_REQUESTED', 'PROJECT_REJECTED', 'PROJECT_SUSPENDED', 'PROJECT_MODERATED', 'OFFER_RECEIVED', 'OFFER_CONFIRMATION', 'OFFER_ACCEPTED', 'OFFER_DECLINED', 'OFFER_CANCELLED', 'OFFER_NOT_NEEDED', 'ACCOUNT_DELETION_REQUESTED', 'ACCOUNT_DELETED');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "ModerationAction" AS ENUM ('APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'SUSPENDED', 'RESTORED', 'REVIEWED_AFTER_CHANGE', 'CONTENT_REDACTED', 'CONTACT_REMOVED', 'IMAGE_HIDDEN', 'IMAGE_RESTORED', 'UPDATE_HIDDEN', 'UPDATE_RESTORED', 'URGENCY_APPROVED', 'URGENCY_DECLINED', 'DAMAGE_VERIFIED', 'DAMAGE_VERIFICATION_REMOVED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "emailVerifiedAt" TIMESTAMP(3),
    "passwordHash" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "roles" "UserRole"[],
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "suspensionReason" TEXT,
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "deletionScheduledFor" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "previousTokenHash" TEXT,
    "rotatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userAgent" VARCHAR(200),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokedReason" VARCHAR(50),

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" "TokenType" NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FamilyProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "phone" VARCHAR(20),
    "contactHours" VARCHAR(80),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FamilyProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Organization" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "logoKey" UUID,
    "website" VARCHAR(210),
    "businessActivity" VARCHAR(150) NOT NULL,
    "description" VARCHAR(1500),
    "assistanceTypes" "HelpGroup"[],
    "contactPhone" VARCHAR(20),
    "contactEmail" VARCHAR(254),
    "contactPublic" BOOLEAN NOT NULL DEFAULT false,
    "recognitionConsent" BOOLEAN NOT NULL DEFAULT false,
    "status" "OrganizationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewNote" VARCHAR(500),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Initiative" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Initiative_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" UUID NOT NULL,
    "initiativeId" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReconstructionProject" (
    "id" UUID NOT NULL,
    "initiativeId" UUID NOT NULL,
    "settlementId" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "slug" VARCHAR(90) NOT NULL,
    "title" VARCHAR(90) NOT NULL,
    "description" VARCHAR(4000) NOT NULL DEFAULT '',
    "damageDescription" VARCHAR(2000),
    "assistanceSummary" VARCHAR(2000),
    "completedWorkSummary" VARCHAR(2000),
    "damageTypes" "DamageType"[],
    "approximateLocation" VARCHAR(80),
    "status" "ProjectStatus" NOT NULL DEFAULT 'DRAFT',
    "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
    "safetyAssessmentStatus" "SafetyAssessmentStatus" NOT NULL DEFAULT 'UNSURE',
    "moderationStatus" "ModerationStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
    "damageVerificationStatus" "DamageVerificationStatus" NOT NULL DEFAULT 'NOT_VERIFIED',
    "damageVerifiedAt" TIMESTAMP(3),
    "damageVerificationSource" VARCHAR(200),
    "statusBeforeHidden" "ProjectStatus",
    "showcaseConsent" BOOLEAN NOT NULL DEFAULT false,
    "searchText" TEXT NOT NULL DEFAULT '',
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "contentChangedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReconstructionProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectContact" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "displayName" VARCHAR(60) NOT NULL,
    "phone" VARCHAR(20),
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "preferredHours" VARCHAR(80),
    "preferredMethods" "ContactMethod"[],
    "consentedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectImage" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "storageKey" UUID NOT NULL,
    "kind" "ImageKind" NOT NULL DEFAULT 'BEFORE',
    "alt" VARCHAR(200),
    "caption" VARCHAR(200),
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "hiddenAt" TIMESTAMP(3),
    "hiddenReason" VARCHAR(500),
    "beforeImageId" UUID,
    "requirementId" UUID,
    "updateId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RequirementCategory" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "type" "RequirementType" NOT NULL,
    "group" "HelpGroup" NOT NULL,
    "defaultUnit" "MeasurementUnit",
    "safetyNote" VARCHAR(500),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RequirementCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Requirement" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "categoryId" UUID NOT NULL,
    "type" "RequirementType" NOT NULL,
    "title" VARCHAR(90) NOT NULL,
    "description" VARCHAR(1000),
    "requiredQuantity" DECIMAL(12,3),
    "confirmedQuantity" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "unit" "MeasurementUnit",
    "priority" "Priority" NOT NULL DEFAULT 'NORMAL',
    "urgencyStatus" "UrgencyStatus" NOT NULL DEFAULT 'NOT_REQUESTED',
    "urgencyCriterion" "UrgencyCriterion",
    "status" "RequirementStatus" NOT NULL DEFAULT 'OPEN',
    "searchText" TEXT NOT NULL DEFAULT '',
    "fulfilledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Requirement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MaterialDetail" (
    "requirementId" UUID NOT NULL,
    "dimensions" VARCHAR(120),
    "specifications" VARCHAR(1000),
    "condition" "MaterialCondition" NOT NULL DEFAULT 'NEW_OR_REUSABLE',

    CONSTRAINT "MaterialDetail_pkey" PRIMARY KEY ("requirementId")
);

-- CreateTable
CREATE TABLE "ServiceDetail" (
    "requirementId" UUID NOT NULL,
    "estimatedScope" VARCHAR(200),
    "estimatedDuration" VARCHAR(80),
    "workersNeeded" INTEGER,
    "requiredQualifications" VARCHAR(200),
    "safetyRestrictions" VARCHAR(500),

    CONSTRAINT "ServiceDetail_pkey" PRIMARY KEY ("requirementId")
);

-- CreateTable
CREATE TABLE "AssistanceOffer" (
    "id" UUID NOT NULL,
    "requirementId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "donorUserId" UUID,
    "organizationId" UUID,
    "donorName" VARCHAR(120) NOT NULL,
    "donorPhone" VARCHAR(20),
    "donorEmail" VARCHAR(254),
    "quantity" DECIMAL(12,3),
    "description" VARCHAR(1000) NOT NULL,
    "availability" VARCHAR(200),
    "message" VARCHAR(1000),
    "status" "OfferStatus" NOT NULL DEFAULT 'SUBMITTED',
    "declineReason" VARCHAR(500),
    "scheduledFor" VARCHAR(120),
    "cancelTokenHash" TEXT,
    "anonymizedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssistanceOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contribution" (
    "id" UUID NOT NULL,
    "requirementId" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "donorUserId" UUID,
    "organizationId" UUID,
    "offerId" UUID,
    "quantity" DECIMAL(12,3),
    "completedScope" VARCHAR(200),
    "completesRequirement" BOOLEAN NOT NULL DEFAULT false,
    "status" "ContributionStatus" NOT NULL DEFAULT 'CONFIRMED',
    "donorLabel" VARCHAR(120),
    "note" VARCHAR(500),
    "idempotencyKey" UUID NOT NULL,
    "confirmedById" UUID,
    "confirmedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voidedAt" TIMESTAMP(3),
    "voidReason" VARCHAR(300),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectUpdate" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "type" "ProjectUpdateType" NOT NULL,
    "title" VARCHAR(200),
    "body" VARCHAR(2000),
    "requirementId" UUID,
    "contributionId" UUID,
    "hiddenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentRecord" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "projectId" UUID,
    "offerId" UUID,
    "type" "ConsentType" NOT NULL,
    "version" VARCHAR(20) NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMP(3),

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AbuseReport" (
    "id" UUID NOT NULL,
    "projectId" UUID,
    "organizationId" UUID,
    "reason" "ReportReason" NOT NULL,
    "description" VARCHAR(2000) NOT NULL,
    "reporterContact" VARCHAR(150),
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "resolution" VARCHAR(1000),
    "handledById" UUID,
    "handledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AbuseReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationRecord" (
    "id" UUID NOT NULL,
    "projectId" UUID NOT NULL,
    "moderatorId" UUID,
    "action" "ModerationAction" NOT NULL,
    "reason" VARCHAR(1000),
    "internalNote" VARCHAR(1000),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "recipientEmail" VARCHAR(254) NOT NULL,
    "type" "NotificationType" NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastError" VARCHAR(500),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" BIGSERIAL NOT NULL,
    "actorId" UUID,
    "action" VARCHAR(80) NOT NULL,
    "entityType" VARCHAR(40) NOT NULL,
    "entityId" UUID,
    "metadata" JSONB,
    "requestId" VARCHAR(64),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_status_deletionScheduledFor_idx" ON "User"("status", "deletionScheduledFor");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Session_refreshTokenHash_key" ON "Session"("refreshTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "Session_previousTokenHash_key" ON "Session"("previousTokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_revokedAt_idx" ON "Session"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserToken_tokenHash_key" ON "UserToken"("tokenHash");

-- CreateIndex
CREATE INDEX "UserToken_userId_type_idx" ON "UserToken"("userId", "type");

-- CreateIndex
CREATE INDEX "UserToken_expiresAt_idx" ON "UserToken"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "FamilyProfile_userId_key" ON "FamilyProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_ownerId_key" ON "Organization"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_slug_key" ON "Organization"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Organization_logoKey_key" ON "Organization"("logoKey");

-- CreateIndex
CREATE INDEX "Organization_status_name_idx" ON "Organization"("status", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Initiative_slug_key" ON "Initiative"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Settlement_initiativeId_slug_key" ON "Settlement"("initiativeId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "ReconstructionProject_slug_key" ON "ReconstructionProject"("slug");

-- CreateIndex
CREATE INDEX "ReconstructionProject_status_publishedAt_idx" ON "ReconstructionProject"("status", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "ReconstructionProject_status_priority_publishedAt_idx" ON "ReconstructionProject"("status", "priority" DESC, "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "ReconstructionProject_status_lastActivityAt_idx" ON "ReconstructionProject"("status", "lastActivityAt" DESC);

-- CreateIndex
CREATE INDEX "ReconstructionProject_ownerId_idx" ON "ReconstructionProject"("ownerId");

-- CreateIndex
CREATE INDEX "ReconstructionProject_settlementId_idx" ON "ReconstructionProject"("settlementId");

-- CreateIndex
CREATE INDEX "ReconstructionProject_searchText_trgm" ON "ReconstructionProject" USING GIN ("searchText" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectContact_projectId_key" ON "ProjectContact"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectImage_storageKey_key" ON "ProjectImage"("storageKey");

-- CreateIndex
CREATE INDEX "ProjectImage_projectId_sortOrder_idx" ON "ProjectImage"("projectId", "sortOrder");

-- CreateIndex
CREATE INDEX "ProjectImage_requirementId_idx" ON "ProjectImage"("requirementId");

-- CreateIndex
CREATE INDEX "ProjectImage_updateId_idx" ON "ProjectImage"("updateId");

-- CreateIndex
CREATE UNIQUE INDEX "RequirementCategory_slug_key" ON "RequirementCategory"("slug");

-- CreateIndex
CREATE INDEX "RequirementCategory_type_isActive_sortOrder_idx" ON "RequirementCategory"("type", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "Requirement_projectId_type_status_idx" ON "Requirement"("projectId", "type", "status");

-- CreateIndex
CREATE INDEX "Requirement_type_status_categoryId_idx" ON "Requirement"("type", "status", "categoryId");

-- CreateIndex
CREATE INDEX "Requirement_status_priority_createdAt_idx" ON "Requirement"("status", "priority" DESC, "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Requirement_urgencyStatus_idx" ON "Requirement"("urgencyStatus");

-- CreateIndex
CREATE INDEX "Requirement_searchText_trgm" ON "Requirement" USING GIN ("searchText" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "AssistanceOffer_cancelTokenHash_key" ON "AssistanceOffer"("cancelTokenHash");

-- CreateIndex
CREATE INDEX "AssistanceOffer_projectId_status_createdAt_idx" ON "AssistanceOffer"("projectId", "status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AssistanceOffer_requirementId_status_idx" ON "AssistanceOffer"("requirementId", "status");

-- CreateIndex
CREATE INDEX "AssistanceOffer_donorUserId_createdAt_idx" ON "AssistanceOffer"("donorUserId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AssistanceOffer_closedAt_anonymizedAt_idx" ON "AssistanceOffer"("closedAt", "anonymizedAt");

-- CreateIndex
CREATE INDEX "Contribution_requirementId_status_idx" ON "Contribution"("requirementId", "status");

-- CreateIndex
CREATE INDEX "Contribution_projectId_confirmedAt_idx" ON "Contribution"("projectId", "confirmedAt" DESC);

-- CreateIndex
CREATE INDEX "Contribution_organizationId_status_idx" ON "Contribution"("organizationId", "status");

-- CreateIndex
CREATE INDEX "Contribution_donorUserId_idx" ON "Contribution"("donorUserId");

-- CreateIndex
CREATE INDEX "Contribution_offerId_idx" ON "Contribution"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "Contribution_requirementId_idempotencyKey_key" ON "Contribution"("requirementId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "ProjectUpdate_projectId_createdAt_idx" ON "ProjectUpdate"("projectId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ProjectUpdate_requirementId_idx" ON "ProjectUpdate"("requirementId");

-- CreateIndex
CREATE INDEX "ProjectUpdate_contributionId_idx" ON "ProjectUpdate"("contributionId");

-- CreateIndex
CREATE INDEX "ConsentRecord_userId_type_idx" ON "ConsentRecord"("userId", "type");

-- CreateIndex
CREATE INDEX "ConsentRecord_projectId_type_withdrawnAt_idx" ON "ConsentRecord"("projectId", "type", "withdrawnAt");

-- CreateIndex
CREATE INDEX "AbuseReport_status_createdAt_idx" ON "AbuseReport"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AbuseReport_projectId_status_idx" ON "AbuseReport"("projectId", "status");

-- CreateIndex
CREATE INDEX "ModerationRecord_projectId_createdAt_idx" ON "ModerationRecord"("projectId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "ModerationRecord_action_createdAt_idx" ON "ModerationRecord"("action", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Notification_status_nextAttemptAt_idx" ON "Notification"("status", "nextAttemptAt");

-- CreateIndex
CREATE INDEX "Notification_userId_type_createdAt_idx" ON "Notification"("userId", "type", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt" DESC);

-- CreateIndex
CREATE INDEX "AuditLog_entityId_idx" ON "AuditLog"("entityId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_idx" ON "AuditLog"("actorId");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserToken" ADD CONSTRAINT "UserToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FamilyProfile" ADD CONSTRAINT "FamilyProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_initiativeId_fkey" FOREIGN KEY ("initiativeId") REFERENCES "Initiative"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconstructionProject" ADD CONSTRAINT "ReconstructionProject_initiativeId_fkey" FOREIGN KEY ("initiativeId") REFERENCES "Initiative"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconstructionProject" ADD CONSTRAINT "ReconstructionProject_settlementId_fkey" FOREIGN KEY ("settlementId") REFERENCES "Settlement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReconstructionProject" ADD CONSTRAINT "ReconstructionProject_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectContact" ADD CONSTRAINT "ProjectContact_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectImage" ADD CONSTRAINT "ProjectImage_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectImage" ADD CONSTRAINT "ProjectImage_beforeImageId_fkey" FOREIGN KEY ("beforeImageId") REFERENCES "ProjectImage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectImage" ADD CONSTRAINT "ProjectImage_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectImage" ADD CONSTRAINT "ProjectImage_updateId_fkey" FOREIGN KEY ("updateId") REFERENCES "ProjectUpdate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Requirement" ADD CONSTRAINT "Requirement_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Requirement" ADD CONSTRAINT "Requirement_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "RequirementCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MaterialDetail" ADD CONSTRAINT "MaterialDetail_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDetail" ADD CONSTRAINT "ServiceDetail_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistanceOffer" ADD CONSTRAINT "AssistanceOffer_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistanceOffer" ADD CONSTRAINT "AssistanceOffer_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistanceOffer" ADD CONSTRAINT "AssistanceOffer_donorUserId_fkey" FOREIGN KEY ("donorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssistanceOffer" ADD CONSTRAINT "AssistanceOffer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_donorUserId_fkey" FOREIGN KEY ("donorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "AssistanceOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contribution" ADD CONSTRAINT "Contribution_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectUpdate" ADD CONSTRAINT "ProjectUpdate_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectUpdate" ADD CONSTRAINT "ProjectUpdate_requirementId_fkey" FOREIGN KEY ("requirementId") REFERENCES "Requirement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectUpdate" ADD CONSTRAINT "ProjectUpdate_contributionId_fkey" FOREIGN KEY ("contributionId") REFERENCES "Contribution"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "AssistanceOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseReport" ADD CONSTRAINT "AbuseReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseReport" ADD CONSTRAINT "AbuseReport_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseReport" ADD CONSTRAINT "AbuseReport_handledById_fkey" FOREIGN KEY ("handledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationRecord" ADD CONSTRAINT "ModerationRecord_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "ReconstructionProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationRecord" ADD CONSTRAINT "ModerationRecord_moderatorId_fkey" FOREIGN KEY ("moderatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

