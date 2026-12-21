/**
 * Mini-Prisma en mémoire pour les tests d'API.
 *
 * Objectif : que les tests prouvent l'ISOLEMENT entre utilisateurs. Le faux client applique donc
 * réellement les filtres `where` (égalité, AND/OR/NOT, startsWith, null, filtres de relation) :
 * une requête qui oublie `userId` renvoie bien la ressource d'un autre utilisateur, et le test échoue.
 * Comme Prisma, une valeur `undefined` dans un `where` est IGNORÉE (piège classique).
 * Tout opérateur non géré lève une erreur plutôt que de passer silencieusement.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const TABLES = [
  'user',
  'organization',
  'partner',
  'billingEvent',
  'actionStatus',
  'activityLog',
  'audit',
  'auditResponse',
  'report',
  'strategicAction',
  'complianceScore',
  'ebook',
  'ebookQuiz',
  'readingSession',
  'actionPlanItem',
  'actionReminder',
  'contact',
  'decisionLogEntry',
  'internalNote',
  'control',
  'evidence',
  'risk',
  'incidentCase',
  'incidentLogEntry',
  'incidentChecklistItem',
  'clientVulnerability',
  'scanCampaign',
  'scanTarget',
  'scanFinding',
  'policyTemplate',
  'clientPolicyDocument',
  'securityAnswer',
  'governanceMeeting',
  'leadershipTraining',
  'supplier',
  'supplierEvidence',
  'budgetEnvelope',
  'budgetExpense',
  'ebookQuizAttempt',
  'emailLog',
  'loginAttempt',
  'session',
  'chatHistory',
  'courseEnrollment',
  'learningProgress',
  'quizAttempt',
  'certification',
  'roadmapQuarter',
  'organizationAsset',
  'criticalBusinessService',
  'accessReview',
  'cisoServiceTask',
] as const;
type Table = (typeof TABLES)[number];

const advisoryLocks = new Map<string, Promise<unknown>>();
const releasers = new Map<string, () => void>();

// Colonnes @unique : une seconde insertion échoue comme en base (P2002)
const UNIQUE: Partial<Record<Table, string[]>> = { emailLog: ['key'], partner: ['slug'] };

const db: Record<Table, Row[]> = Object.fromEntries(TABLES.map((t) => [t, []])) as any;

// Relation « appartient à » (filtre where imbriqué + include)
const BELONGS_TO: Partial<Record<Table, Record<string, { table: Table; fk: string }>>> = {
  auditResponse: { audit: { table: 'audit', fk: 'auditId' } },
  report: { audit: { table: 'audit', fk: 'auditId' } },
  ebookQuiz: { ebook: { table: 'ebook', fk: 'ebookId' } },
  readingSession: { ebook: { table: 'ebook', fk: 'ebookId' } },
  ebookQuizAttempt: { quiz: { table: 'ebookQuiz', fk: 'quizId' } },
  evidence: { control: { table: 'control', fk: 'controlId' } },
  supplierEvidence: { supplier: { table: 'supplier', fk: 'supplierId' } },
};
// Relation « a plusieurs » (include)
const HAS_MANY: Partial<Record<Table, Record<string, { table: Table; fk: string }>>> = {
  audit: {
    responses: { table: 'auditResponse', fk: 'auditId' },
    strategicActions: { table: 'strategicAction', fk: 'auditId' },
    complianceScores: { table: 'complianceScore', fk: 'auditId' },
  },
  organization: {
    contacts: { table: 'contact', fk: 'organizationId' },
    decisions: { table: 'decisionLogEntry', fk: 'organizationId' },
    internalNotes: { table: 'internalNote', fk: 'organizationId' },
    controls: { table: 'control', fk: 'organizationId' },
    suppliers: { table: 'supplier', fk: 'organizationId' },
  },
  control: {
    evidences: { table: 'evidence', fk: 'controlId' },
  },
  supplier: {
    evidences: { table: 'supplierEvidence', fk: 'supplierId' },
  },
  ebook: {
    readingSessions: { table: 'readingSession', fk: 'ebookId' },
    quizzes: { table: 'ebookQuiz', fk: 'ebookId' },
  },
  actionPlanItem: {
    reminders: { table: 'actionReminder', fk: 'actionPlanItemId' },
  },
  user: {
    readingSessions: { table: 'readingSession', fk: 'userId' },
    ebookQuizAttempts: { table: 'ebookQuizAttempt', fk: 'userId' },
  },
};

let counter = 0;
const newId = (prefix: string) => `${prefix}-${++counter}`;

function matches(table: Table, row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true; // comportement Prisma
    if (key === 'AND') return ([] as Row[]).concat(cond).every((w) => matches(table, row, w));
    if (key === 'OR') return ([] as Row[]).concat(cond).some((w) => matches(table, row, w));
    if (key === 'NOT') return !([] as Row[]).concat(cond).some((w) => matches(table, row, w));

    const rel = BELONGS_TO[table]?.[key];
    if (rel) {
      const related = db[rel.table].find((r) => r.id === row[rel.fk]);
      return !!related && matches(rel.table, related, cond);
    }

    if (cond === null) return row[key] == null;
    if (typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) {
        return Array.isArray(cond.in) && cond.in.includes(row[key]);
      }
      if ('startsWith' in cond) {
        return typeof row[key] === 'string' && row[key].startsWith(cond.startsWith);
      }
      if ('gte' in cond || 'lte' in cond || 'gt' in cond || 'lt' in cond) {
        const value = row[key];
        if (value == null) return false;
        const num = (v: unknown) => (v instanceof Date ? +v : (v as number));
        if ('gte' in cond && !(num(value) >= num(cond.gte))) return false;
        if ('lte' in cond && !(num(value) <= num(cond.lte))) return false;
        if ('gt' in cond && !(num(value) > num(cond.gt))) return false;
        if ('lt' in cond && !(num(value) < num(cond.lt))) return false;
        return true;
      }
      if ('not' in cond) {
        return cond.not === null ? row[key] != null : row[key] !== cond.not;
      }
      throw new Error(`fake-prisma : opérateur non géré sur ${table}.${key} : ${JSON.stringify(cond)}`);
    }
    return row[key] === cond;
  });
}

/** Résout une relation (HAS_MANY ou BELONGS_TO) qu'elle soit déclarée via `select` ou `include` :
 * Prisma accepte les deux (`select: { responses: { select: {...} } }` fonctionne tout autant
 * qu'`include: { responses: {...} }`), donc le faux client doit traiter les deux pareil. */
function resolveRelation(table: Table, row: Row, key: string, opts: unknown): unknown {
  const many = HAS_MANY[table]?.[key];
  const one = BELONGS_TO[table]?.[key];
  const o = opts === true ? {} : (opts as Row);
  if (many) {
    return db[many.table]
      .filter((r) => r[many.fk] === row.id && matches(many.table, r, o.where))
      .map((r) => project(r, o.select, many.table));
  }
  if (one) {
    const related = db[one.table].find((r) => r.id === row[one.fk]);
    return related ? project(related, o.select, one.table) : null;
  }
  throw new Error(`fake-prisma : relation non gérée ${table}.${key}`);
}

function project(row: Row, select?: Row, table?: Table): Row {
  if (!select) return { ...row };
  const out: Row = {};
  for (const [key, val] of Object.entries(select)) {
    if (!val) continue;
    const isRelation = table && (HAS_MANY[table]?.[key] || BELONGS_TO[table]?.[key]);
    out[key] = isRelation ? resolveRelation(table!, row, key, val) : row[key];
  }
  return out;
}

function withIncludes(table: Table, row: Row, include?: Row): Row {
  const out = { ...row };
  for (const [key, opts] of Object.entries(include ?? {})) {
    const many = HAS_MANY[table]?.[key];
    const one = BELONGS_TO[table]?.[key];
    if (many || one) {
      out[key] = resolveRelation(table, row, key, opts);
    } else {
      throw new Error(`fake-prisma : include non géré ${table}.${key}`);
    }
  }
  return out;
}

/** Compare deux valeurs pour un tri : null/undefined toujours placés en dernier, quel que soit le sens. */
function compareValues(a: unknown, b: unknown, dir: 1 | -1): number {
  const aNull = a === null || a === undefined;
  const bNull = b === null || b === undefined;
  if (aNull && bNull) return 0;
  if (aNull) return 1;
  if (bNull) return -1;
  if (a instanceof Date || b instanceof Date) return dir * (+(a as Date) - +(b as Date));
  if (a === b) return 0;
  return dir * (a! > b! ? 1 : -1);
}

function sortRows(rows: Row[], orderBy: unknown): Row[] {
  if (!orderBy) return rows;
  const clauses = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const clause of clauses as Row[]) {
      for (const [key, dir] of Object.entries(clause)) {
        const cmp = compareValues(a[key], b[key], dir === 'desc' ? -1 : 1);
        if (cmp !== 0) return cmp;
      }
    }
    return 0;
  });
}

function model(table: Table) {
  const find = (args: Row = {}) => db[table].filter((r) => matches(table, r, args.where));
  return {
    async findFirst(args: Row = {}) {
      const rows = sortRows(find(args), args.orderBy);
      const row = rows[0];
      return row ? withIncludes(table, project(row, args.select, table), args.include) : null;
    },
    async findUnique(args: Row) {
      return model(table).findFirst(args);
    },
    async count(args: Row = {}) {
      return find(args).length;
    },
    async findMany(args: Row = {}) {
      const rows = sortRows(find(args), args.orderBy);
      return rows.map((r) => withIncludes(table, project(r, args.select, table), args.include));
    },
    async groupBy(args: Row) {
      const by = args.by as string[];
      const groups = new Map<string, Row>();
      for (const r of find(args)) {
        const k = JSON.stringify(by.map((f) => r[f]));
        const g = groups.get(k) ?? { ...Object.fromEntries(by.map((f) => [f, r[f]])), _count: { _all: 0 } };
        g._count._all += 1;
        groups.set(k, g);
      }
      return [...groups.values()];
    },
    async create(args: Row) {
      const { data, include, select } = args;
      const nested: Array<[Table, string, Row[]]> = [];
      const row: Row = { id: newId(table), createdAt: new Date(), updatedAt: new Date() };
      for (const [k, v] of Object.entries(data as Row)) {
        const many = HAS_MANY[table]?.[k];
        if (many && v && typeof v === 'object' && 'create' in (v as Row)) {
          nested.push([many.table, many.fk, (v as Row).create]);
        } else {
          row[k] = v;
        }
      }
      for (const col of UNIQUE[table] ?? []) {
        if (db[table].some((r) => r[col] === row[col])) throw Object.assign(new Error(`Unique constraint failed on ${table}.${col}`), { code: 'P2002' });
      }
      db[table].push(row);
      for (const [childTable, fk, items] of nested) {
        for (const item of items) db[childTable].push({ id: newId(childTable), ...item, [fk]: row.id });
      }
      return withIncludes(table, project(row, select, table), include);
    },
    async createMany(args: Row) {
      const dataArr: Row[] = Array.isArray(args.data) ? args.data : [args.data];
      for (const d of dataArr) {
        db[table].push({ id: newId(table), createdAt: new Date(), updatedAt: new Date(), ...d });
      }
      return { count: dataArr.length };
    },
    async update(args: Row) {
      const row = find({ where: args.where })[0];
      if (!row) throw new Error(`fake-prisma : update sans ligne correspondante sur ${table}`);
      Object.assign(row, args.data, { updatedAt: new Date() });
      return withIncludes(table, project(row, args.select, table), args.include);
    },
    async upsert(args: Row) {
      // where : { userId_actionId: { userId, actionId } } -> on aplatit la clé composite
      const where = Object.fromEntries(
        Object.entries(args.where).flatMap(([k, v]) => (v && typeof v === 'object' ? Object.entries(v as Row) : [[k, v]]))
      );
      const row = find({ where })[0];
      if (row) {
        Object.assign(row, args.update, { updatedAt: new Date() });
        return { ...row };
      }
      return model(table).create({ data: args.create });
    },
    async updateMany(args: Row) {
      const rows = find(args);
      for (const r of rows) Object.assign(r, args.data, { updatedAt: new Date() });
      return { count: rows.length };
    },
    async delete(args: Row) {
      const row = find({ where: args.where })[0];
      if (!row) throw new Error(`fake-prisma : delete sans ligne correspondante sur ${table}`);
      db[table] = db[table].filter((r) => r !== row);
      return { ...row };
    },
    async deleteMany(args: Row = {}) {
      const doomed = new Set(find(args));
      db[table] = db[table].filter((r) => !doomed.has(r));
      return { count: doomed.size };
    },
  };
}

export const fakePrisma = {
  user: model('user'),
  organization: model('organization'),
  actionStatus: model('actionStatus'),
  activityLog: model('activityLog'),
  partner: model('partner'),
  billingEvent: model('billingEvent'),
  complianceScore: model('complianceScore'),
  audit: model('audit'),
  auditResponse: model('auditResponse'),
  report: model('report'),
  strategicAction: model('strategicAction'),
  ebook: model('ebook'),
  ebookQuiz: model('ebookQuiz'),
  readingSession: model('readingSession'),
  actionPlanItem: model('actionPlanItem'),
  actionReminder: model('actionReminder'),
  contact: model('contact'),
  decisionLogEntry: model('decisionLogEntry'),
  internalNote: model('internalNote'),
  control: model('control'),
  evidence: model('evidence'),
  risk: model('risk'),
  incidentCase: model('incidentCase'),
  incidentLogEntry: model('incidentLogEntry'),
  incidentChecklistItem: model('incidentChecklistItem'),
  clientVulnerability: model('clientVulnerability'),
  scanCampaign: model('scanCampaign'),
  scanTarget: model('scanTarget'),
  scanFinding: model('scanFinding'),
  policyTemplate: model('policyTemplate'),
  clientPolicyDocument: model('clientPolicyDocument'),
  securityAnswer: model('securityAnswer'),
  governanceMeeting: model('governanceMeeting'),
  leadershipTraining: model('leadershipTraining'),
  supplier: model('supplier'),
  supplierEvidence: model('supplierEvidence'),
  budgetEnvelope: model('budgetEnvelope'),
  budgetExpense: model('budgetExpense'),
  ebookQuizAttempt: model('ebookQuizAttempt'),
  emailLog: model('emailLog'),
  loginAttempt: model('loginAttempt'),
  session: model('session'),
  chatHistory: model('chatHistory'),
  courseEnrollment: model('courseEnrollment'),
  learningProgress: model('learningProgress'),
  quizAttempt: model('quizAttempt'),
  certification: model('certification'),
  roadmapQuarter: model('roadmapQuarter'),
  organizationAsset: model('organizationAsset'),
  criticalBusinessService: model('criticalBusinessService'),
  accessReview: model('accessReview'),
  cisoServiceTask: model('cisoServiceTask'),
  /**
   * Deux formes : tableau de promesses, ou callback interactif (reçoit le faux client). Dans le second
   * cas, `$executeRaw\`SELECT pg_advisory_xact_lock(...)\`` se comporte comme en base : le verrou sur une clé
   * est exclusif jusqu'à la fin du callback (les autres transactions attendent).
   */
  async $transaction(arg: Array<Promise<unknown>> | ((tx: any) => Promise<unknown>)) {
    if (Array.isArray(arg)) return Promise.all(arg);
    const held: string[] = [];
    const tx = {
      ...fakePrisma,
      async $executeRaw(strings: TemplateStringsArray, ...values: unknown[]) {
        if (!strings.join('?').includes('pg_advisory_xact_lock')) throw new Error('fake-prisma : $executeRaw non géré');
        const key = String(values[0]);
        while (advisoryLocks.has(key)) await advisoryLocks.get(key);
        let release!: () => void;
        advisoryLocks.set(key, new Promise<void>((r) => (release = r)).then(() => advisoryLocks.delete(key)));
        releasers.set(key, release);
        held.push(key);
        return 0;
      },
    };
    try {
      return await arg(tx);
    } finally {
      for (const key of held) releasers.get(key)?.();
    }
  },
};

/** Accès direct aux tables pour préparer les données et vérifier l'état final. */
export const tables = db;

export function resetDb() {
  for (const t of TABLES) db[t] = [];
}
