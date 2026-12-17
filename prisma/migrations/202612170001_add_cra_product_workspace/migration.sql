CREATE TABLE "CRAProduct" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "version" TEXT,
  "productRole" TEXT NOT NULL DEFAULT 'Fabricant',
  "description" TEXT,
  "intendedPurpose" TEXT,
  "marketStatus" TEXT NOT NULL DEFAULT 'Préparation',
  "applicability" TEXT NOT NULL DEFAULT 'À déterminer',
  "applicabilityRationale" TEXT,
  "productClass" TEXT NOT NULL DEFAULT 'À déterminer',
  "conformityRoute" TEXT,
  "supportEndDate" TIMESTAMP(3),
  "sbomReference" TEXT,
  "technicalFileReference" TEXT,
  "declarationReference" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CRAProduct_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CRAProduct_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CRAProduct_organizationId_idx" ON "CRAProduct"("organizationId");
CREATE INDEX "CRAProduct_organizationId_applicability_idx" ON "CRAProduct"("organizationId", "applicability");

CREATE TABLE "CRAProductRequirement" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "article" TEXT NOT NULL,
  "group" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'À évaluer',
  "owner" TEXT,
  "dueDate" TIMESTAMP(3),
  "notes" TEXT,
  "evidenceLabel" TEXT,
  "evidenceSource" TEXT,
  "evidenceUrl" TEXT,
  "evidenceDate" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CRAProductRequirement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CRAProductRequirement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CRAProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CRAProductRequirement_productId_code_key" ON "CRAProductRequirement"("productId", "code");
CREATE INDEX "CRAProductRequirement_productId_status_idx" ON "CRAProductRequirement"("productId", "status");
