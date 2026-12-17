ALTER TABLE "Organization"
  ADD COLUMN "serviceStatus" TEXT NOT NULL DEFAULT 'À cadrer',
  ADD COLUMN "serviceCadenceDays" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "serviceLead" TEXT;

ALTER TABLE "Organization"
  ADD CONSTRAINT "Organization_serviceCadenceDays_check"
  CHECK ("serviceCadenceDays" IN (7, 14, 30, 90));
