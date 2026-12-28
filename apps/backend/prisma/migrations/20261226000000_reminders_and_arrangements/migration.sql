-- Reminders for families, the label "Dogovoreno" and offers for several needs at once.
-- Only additions: the previous version of the site keeps working with these tables.

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'OFFERS_RECEIVED';
ALTER TYPE "NotificationType" ADD VALUE 'OFFERS_SENT';
ALTER TYPE "NotificationType" ADD VALUE 'OFFERS_WAITING';
ALTER TYPE "NotificationType" ADD VALUE 'HELP_CHECK';
ALTER TYPE "NotificationType" ADD VALUE 'DRAFT_REMINDER';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "remindersEnabled" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "ReconstructionProject" ADD COLUMN     "draftRemindedAt" TIMESTAMP(3),
ADD COLUMN     "helpAskedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Requirement" ADD COLUMN     "arrangedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "AssistanceOffer" ADD COLUMN     "remindedAt" TIMESTAMP(3);
