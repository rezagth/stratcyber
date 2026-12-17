CREATE TABLE "OrganizationAsset" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "assetType" TEXT NOT NULL DEFAULT 'Application',
  "environment" TEXT,
  "criticality" TEXT NOT NULL DEFAULT 'Moyenne',
  "owner" TEXT,
  "provider" TEXT,
  "dataClassification" TEXT,
  "internetExposed" BOOLEAN NOT NULL DEFAULT false,
  "status" TEXT NOT NULL DEFAULT 'Actif',
  "lastReviewedAt" TIMESTAMP(3),
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrganizationAsset_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OrganizationAsset_criticality_check" CHECK ("criticality" IN ('Faible', 'Moyenne', 'Haute', 'Critique')),
  CONSTRAINT "OrganizationAsset_status_check" CHECK ("status" IN ('Actif', 'Inactif', 'En projet'))
);
CREATE INDEX "OrganizationAsset_organizationId_status_idx" ON "OrganizationAsset"("organizationId", "status");
CREATE INDEX "OrganizationAsset_organizationId_criticality_idx" ON "OrganizationAsset"("organizationId", "criticality");
ALTER TABLE "OrganizationAsset" ADD CONSTRAINT "OrganizationAsset_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CriticalBusinessService" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "owner" TEXT,
  "criticality" TEXT NOT NULL DEFAULT 'Moyenne',
  "rtoHours" INTEGER,
  "rpoHours" INTEGER,
  "dependencies" TEXT,
  "recoveryProcedure" TEXT,
  "lastExerciseAt" TIMESTAMP(3),
  "nextExerciseAt" TIMESTAMP(3),
  "exerciseResult" TEXT,
  "status" TEXT NOT NULL DEFAULT 'Actif',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CriticalBusinessService_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CriticalBusinessService_criticality_check" CHECK ("criticality" IN ('Faible', 'Moyenne', 'Haute', 'Critique')),
  CONSTRAINT "CriticalBusinessService_status_check" CHECK ("status" IN ('Actif', 'Inactif')),
  CONSTRAINT "CriticalBusinessService_rtoHours_check" CHECK ("rtoHours" IS NULL OR "rtoHours" BETWEEN 0 AND 8760),
  CONSTRAINT "CriticalBusinessService_rpoHours_check" CHECK ("rpoHours" IS NULL OR "rpoHours" BETWEEN 0 AND 8760)
);
CREATE INDEX "CriticalBusinessService_organizationId_status_idx" ON "CriticalBusinessService"("organizationId", "status");
CREATE INDEX "CriticalBusinessService_organizationId_nextExerciseAt_idx" ON "CriticalBusinessService"("organizationId", "nextExerciseAt");
ALTER TABLE "CriticalBusinessService" ADD CONSTRAINT "CriticalBusinessService_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
