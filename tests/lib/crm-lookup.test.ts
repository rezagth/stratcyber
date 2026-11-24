// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lookupCrmOrganization } from '@/lib/integrations/crm-lookup';
import type { AuthedUser } from '@/lib/auth/api-auth';

const admin: AuthedUser = { id: 'u1', role: 'admin', email: 'admin@test.local' };
const orgs: Record<string, string> = { 'crm-acme': 'org-1' };
const find = async (crmId: string) => (orgs[crmId] ? { id: orgs[crmId] } : null);

describe('lookupCrmOrganization', () => {
  it("ouvre le dossier de l'organisation liée à l'identifiant CRM", async () => {
    expect(await lookupCrmOrganization(admin, 'crm-acme', find)).toEqual({ kind: 'redirect', organizationId: 'org-1' });
  });

  it('signale un client pas encore synchronisé', async () => {
    expect(await lookupCrmOrganization(admin, 'crm-inconnu', find)).toEqual({ kind: 'not-found' });
  });

  it('refuse un identifiant mal formé sans interroger la base', async () => {
    let called = false;
    const spy = async () => { called = true; return null; };
    expect(await lookupCrmOrganization(admin, '../x y', spy)).toEqual({ kind: 'invalid' });
    expect(await lookupCrmOrganization(admin, '', spy)).toEqual({ kind: 'invalid' });
    expect(called).toBe(false);
  });

  it("réservé à l'administrateur : un compte client ou interne ne voit rien", async () => {
    const client: AuthedUser = { id: 'u2', role: 'client', email: 'c@test.local', organizationId: 'org-1' };
    const internal: AuthedUser = { id: 'u3', role: 'user', email: 'u@test.local' };
    expect(await lookupCrmOrganization(client, 'crm-acme', find)).toEqual({ kind: 'forbidden' });
    expect(await lookupCrmOrganization(internal, 'crm-acme', find)).toEqual({ kind: 'forbidden' });
  });

  it('sans session : renvoie vers la connexion', async () => {
    expect(await lookupCrmOrganization(null, 'crm-acme', find)).toEqual({ kind: 'login' });
  });
});
