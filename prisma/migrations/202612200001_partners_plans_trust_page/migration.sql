-- V2 : partenaires revendeurs (marque blanche), offre souscrite et page de confiance publique.
-- Purement additive : aucune colonne existante n'est modifiée, les clients actuels restent
-- des clients directs (partnerId nul) sans offre (plan = 'aucun') et sans page publiée.

CREATE TABLE "Partner" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "kind" TEXT NOT NULL DEFAULT 'Expert-comptable',
  "status" TEXT NOT NULL DEFAULT 'Actif',
  "brandName" TEXT,
  "logoUrl" TEXT,
  "primaryColor" TEXT,
  "contactEmail" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Partner_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Partner_kind_check" CHECK ("kind" IN ('Expert-comptable', 'Infogérant', 'Courtier', 'Autre')),
  CONSTRAINT "Partner_status_check" CHECK ("status" IN ('Actif', 'Suspendu')),
  CONSTRAINT "Partner_primaryColor_check" CHECK ("primaryColor" IS NULL OR "primaryColor" ~ '^#[0-9A-Fa-f]{6}$')
);
CREATE UNIQUE INDEX "Partner_slug_key" ON "Partner"("slug");

ALTER TABLE "User" ADD COLUMN "partnerId" TEXT;
CREATE INDEX "User_partnerId_idx" ON "User"("partnerId");
ALTER TABLE "User" ADD CONSTRAINT "User_partnerId_fkey"
  FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Organization" ADD COLUMN "partnerId" TEXT;
ALTER TABLE "Organization" ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'aucun';
ALTER TABLE "Organization" ADD COLUMN "trustPagePublished" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Organization" ADD COLUMN "trustPageSlug" TEXT;
ALTER TABLE "Organization" ADD COLUMN "trustPageIntro" TEXT;
ALTER TABLE "Organization" ADD COLUMN "trustPagePublishedAt" TIMESTAMP(3);
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_plan_check" CHECK ("plan" IN ('aucun', 'essentiel', 'pro', 'rssi'));
CREATE UNIQUE INDEX "Organization_trustPageSlug_key" ON "Organization"("trustPageSlug");
CREATE INDEX "Organization_partnerId_idx" ON "Organization"("partnerId");
ALTER TABLE "Organization" ADD CONSTRAINT "Organization_partnerId_fkey"
  FOREIGN KEY ("partnerId") REFERENCES "Partner"("id") ON DELETE SET NULL ON UPDATE CASCADE;
