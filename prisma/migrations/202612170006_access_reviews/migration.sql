CREATE TABLE "AccessReview" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "systemName" TEXT NOT NULL,
  "identityProvider" TEXT,
  "owner" TEXT,
  "reviewDate" TIMESTAMP(3) NOT NULL,
  "nextReviewDate" TIMESTAMP(3),
  "reviewedAccounts" INTEGER,
  "privilegedAccounts" INTEGER,
  "inactiveAccounts" INTEGER,
  "mfaCoveragePercent" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'À traiter',
  "findings" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AccessReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AccessReview_reviewedAccounts_check" CHECK ("reviewedAccounts" IS NULL OR "reviewedAccounts" >= 0),
  CONSTRAINT "AccessReview_privilegedAccounts_check" CHECK ("privilegedAccounts" IS NULL OR "privilegedAccounts" >= 0),
  CONSTRAINT "AccessReview_inactiveAccounts_check" CHECK ("inactiveAccounts" IS NULL OR "inactiveAccounts" >= 0),
  CONSTRAINT "AccessReview_mfaCoveragePercent_check" CHECK ("mfaCoveragePercent" IS NULL OR "mfaCoveragePercent" BETWEEN 0 AND 100),
  CONSTRAINT "AccessReview_status_check" CHECK ("status" IN ('À traiter', 'En cours', 'Terminé'))
);
CREATE INDEX "AccessReview_organizationId_nextReviewDate_idx" ON "AccessReview"("organizationId", "nextReviewDate");
CREATE INDEX "AccessReview_organizationId_status_idx" ON "AccessReview"("organizationId", "status");
ALTER TABLE "AccessReview" ADD CONSTRAINT "AccessReview_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
