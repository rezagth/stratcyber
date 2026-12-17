CREATE TABLE "CisoServiceTask" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "category" TEXT NOT NULL DEFAULT 'Mission RSSI',
  "priority" TEXT NOT NULL DEFAULT 'Normale',
  "status" TEXT NOT NULL DEFAULT 'À faire',
  "owner" TEXT,
  "dueDate" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CisoServiceTask_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CisoServiceTask_priority_check" CHECK ("priority" IN ('Basse', 'Normale', 'Haute', 'Critique')),
  CONSTRAINT "CisoServiceTask_status_check" CHECK ("status" IN ('À faire', 'En cours', 'En attente', 'Terminé', 'Annulé')),
  CONSTRAINT "CisoServiceTask_category_check" CHECK ("category" IN ('Mission RSSI', 'Gouvernance', 'Risque', 'Conformité', 'Incident', 'Vulnérabilité', 'Fournisseur', 'Continuité', 'Identité', 'Livrable', 'Autre'))
);
CREATE INDEX "CisoServiceTask_organizationId_status_dueDate_idx" ON "CisoServiceTask"("organizationId", "status", "dueDate");
CREATE INDEX "CisoServiceTask_status_dueDate_idx" ON "CisoServiceTask"("status", "dueDate");
ALTER TABLE "CisoServiceTask" ADD CONSTRAINT "CisoServiceTask_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
