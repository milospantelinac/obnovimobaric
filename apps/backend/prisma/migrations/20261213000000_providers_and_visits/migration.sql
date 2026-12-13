-- The public list of those who offer help, and the record of visits.

-- CreateEnum
CREATE TYPE "ProviderKind" AS ENUM ('PERSON', 'COMPANY');

-- CreateEnum
CREATE TYPE "VisitDevice" AS ENUM ('MOBILE', 'TABLET', 'DESKTOP');

-- CreateEnum
CREATE TYPE "VisitSource" AS ENUM ('DIRECT', 'GOOGLE', 'OTHER_SEARCH', 'FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'VIBER', 'WHATSAPP', 'X', 'YOUTUBE', 'OTHER');

-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'PROVIDER' BEFORE 'ADMIN';

-- AlterEnum
ALTER TYPE "ConsentType" ADD VALUE 'PUBLIC_PROVIDER';

-- AlterTable
ALTER TABLE "AbuseReport" ADD COLUMN     "providerId" UUID;

-- CreateTable
CREATE TABLE "HelpProvider" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "kind" "ProviderKind" NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "assistanceTypes" "HelpGroup"[],
    "description" VARCHAR(1000) NOT NULL,
    "area" VARCHAR(80) NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "contactHours" VARCHAR(80),
    "contactMethods" "ContactMethod"[],
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "status" "OrganizationStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "reviewNote" VARCHAR(500),
    "searchText" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HelpProvider_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Visit" (
    "id" BIGSERIAL NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ipAddress" VARCHAR(45) NOT NULL,
    "country" CHAR(2),
    "device" "VisitDevice" NOT NULL,
    "browser" VARCHAR(40) NOT NULL,
    "system" VARCHAR(40) NOT NULL,
    "source" "VisitSource" NOT NULL,
    "referrer" VARCHAR(253),
    "landingPath" VARCHAR(300) NOT NULL,
    "pageViews" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "Visit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HelpProvider_ownerId_key" ON "HelpProvider"("ownerId");

-- CreateIndex
CREATE INDEX "HelpProvider_status_isActive_name_idx" ON "HelpProvider"("status", "isActive", "name");

-- CreateIndex
CREATE INDEX "Visit_startedAt_idx" ON "Visit"("startedAt" DESC);

-- CreateIndex
CREATE INDEX "Visit_ipAddress_lastSeenAt_idx" ON "Visit"("ipAddress", "lastSeenAt" DESC);

-- AddForeignKey
ALTER TABLE "HelpProvider" ADD CONSTRAINT "HelpProvider_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AbuseReport" ADD CONSTRAINT "AbuseReport_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "HelpProvider"("id") ON DELETE SET NULL ON UPDATE CASCADE;

