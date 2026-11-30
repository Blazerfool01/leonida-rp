import { z } from "zod";

const short = z.string().trim().min(1).max(120);
const text = z.string().trim().min(1).max(2000);
const optionalText = z.string().trim().max(2000);
const isoDate = z.string().datetime({ offset: true });
const cents = z.number().int().min(0).max(100_000_000);
const chronology = z.number().int().min(0).max(10_000);
export const checkpointSchema = z.object({
  id: short,
  createdAt: isoDate,
  title: z.literal("Leonida: Two Lives"),
  day: chronology,
  chapter: chronology,
  status: short,
  worldTime: z.string().trim().max(80).nullable(),
  cashCents: cents,
  bankCents: cents,
  vehicle: z.object({ name: short, mechanical: short, cosmetic: short, tenure: short }).nullable(),
  relationship: short,
  rent: z.object({ amountCents: cents, status: short, due: z.string().trim().max(80).nullable() }).nullable(),
});
export type Checkpoint = z.infer<typeof checkpointSchema>;

const sourceSchema = z.object({
  status: z.enum(["verified", "mismatch", "unavailable", "unchecked"]),
  evidence: z.string().trim().min(1).max(420),
});
export const auditSchema = z.object({
  kind: z.literal("leonida-audit-v1"),
  checkedAt: isoDate,
  sources: z.object({ notion: sourceSchema, supabase: sourceSchema, github: sourceSchema }),
  checkpoint: checkpointSchema.nullable(),
});
export type AuditReport = z.infer<typeof auditSchema>;

export const jobStatuses = ["Lead", "Available", "Accepted", "Completed", "Declined"] as const;
export const threadStatuses = ["Open", "In play", "Resolved"] as const;
export const relationshipStages = ["Strangers", "Acquaintances", "Friends", "Dating", "Committed", "Separated"] as const;
const threadFields = z.object({ title: short, note: text, status: z.enum(threadStatuses) });
const jobFields = z.object({ title: short, contact: short, note: text, status: z.enum(jobStatuses), pay: z.string().trim().max(100) });
const npcFields = z.object({ name: short, role: short, note: text });

export type Thread = z.infer<typeof threadFields> & { id: string; fromScene?: string; planned?: boolean };
export type Job = z.infer<typeof jobFields> & { id: string };
export type Contact = z.infer<typeof npcFields> & { id: string };

const movementFields = z.object({
  kind: z.enum(["income", "expense", "cash-to-bank", "bank-to-cash"]),
  account: z.enum(["cash", "bank"]),
  amountCents: cents.positive(),
  reason: short,
});
type Movement = z.infer<typeof movementFields>;
export type Transaction = Movement & { id: string; at: string; scene?: string; day: number };

const vehicleOutcome = z.object({ mechanical: short, cosmetic: short, note: short });
const outcomeFields = z.object({
  title: short,
  summary: text,
  consequence: optionalText,
  day: chronology,
  chapter: chronology,
  worldTime: z.string().trim().max(80),
  relationship: z.enum(relationshipStages).nullable(),
  relationshipNote: optionalText,
  andreStatus: z.string().trim().max(120).default(""),
  luciaStatus: z.string().trim().max(120).default(""),
  knowledge: optionalText.default(""),
  vehicle: vehicleOutcome.nullable(),
  movement: movementFields.nullable(),
  thread: short.nullable(),
  job: z.object({ id: short, status: z.enum(jobStatuses) }).nullable(),
  launch: z.boolean(),
});
export type OutcomeInput = z.infer<typeof outcomeFields>;
export type Outcome = Omit<OutcomeInput, "launch"> & { id: string; at: string };
export const rehearsalScenarios = ["roadside", "house-party", "job-gone-wrong"] as const;
export type Rehearsal = { id: string; at: string; scenario: typeof rehearsalScenarios[number]; title: string; notes: string };

export type Journal = {
  baseline: Checkpoint;
  scenes: Outcome[];
  ledger: Transaction[];
  jobs: Job[];
  contacts: Contact[];
  threads: Thread[];
  vehicleChanges: (z.infer<typeof vehicleOutcome> & { id: string; at: string; scene?: string })[];
};
export type Workspace = {
  canonical: Checkpoint;
  working: Journal;
  archive: { at: string; journal: Journal }[];
  rehearsals: Rehearsal[];
  audit: AuditReport;
};
export type Snapshot = { revision: number; workspace: Workspace };

export const commandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("scene"), outcome: outcomeFields }),
  z.object({ type: z.literal("rehearsal"), scenario: z.enum(rehearsalScenarios), title: short, notes: text }),
  z.object({ type: z.literal("movement"), movement: movementFields }),
  z.object({ type: z.literal("vehicle"), vehicle: vehicleOutcome }),
  z.object({ type: z.literal("thread"), id: short.optional(), thread: threadFields }),
  z.object({ type: z.literal("job"), id: short.optional(), job: jobFields }),
  z.object({ type: z.literal("contact"), id: short.optional(), contact: npcFields }),
  z.object({ type: z.literal("audit"), report: auditSchema }),
  z.object({ type: z.literal("adopt"), checkpoint: short }),
]);
export type Command = z.infer<typeof commandSchema>;

export const mutationSchema = z.object({
  id: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  command: commandSchema,
});

export const money = (value: number) => new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: value % 100 ? 2 : 0,
}).format(value / 100);

export function amountInCents(value: string) {
  const input = value.trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(input)) throw new Error("Enter a dollar amount with up to two decimal places.");
  const amount = Math.round(Number(input) * 100);
  if (amount < 1 || amount > 100_000_000) throw new Error("Enter an amount between $0.01 and $1,000,000.");
  return amount;
}

export function balances(journal: Journal) {
  const result = { cash: journal.baseline.cashCents, bank: journal.baseline.bankCents };
  for (const movement of journal.ledger) adjust(result, movement);
  return result;
}

export function adjust(result: { cash: number; bank: number }, movement: Movement) {
  const { kind, account, amountCents } = movement;
  switch (kind) {
    case "income": result[account] += amountCents; break;
    case "expense": result[account] -= amountCents; break;
    case "cash-to-bank": result.cash -= amountCents; result.bank += amountCents; break;
    case "bank-to-cash": result.bank -= amountCents; result.cash += amountCents; break;
  }
  return result;
}

export function current(journal: Journal) {
  const recent = journal.scenes.at(-1);
  const changes = journal.vehicleChanges.at(-1);
  const vehicle = journal.baseline.vehicle ? { ...journal.baseline.vehicle, ...changes } : null;
  const relationship = journal.scenes.findLast(scene => scene.relationship)?.relationship ?? journal.baseline.relationship;
  return {
    day: recent?.day ?? journal.baseline.day,
    chapter: recent?.chapter ?? journal.baseline.chapter,
    worldTime: journal.scenes.findLast(scene => scene.worldTime)?.worldTime || journal.baseline.worldTime,
    relationship,
    andreStatus: journal.scenes.findLast(scene => scene.andreStatus)?.andreStatus ?? "Living in the Leonida Keys",
    luciaStatus: journal.scenes.findLast(scene => scene.luciaStatus)?.luciaStatus ?? "Living independently in the Keys",
    vehicle,
    recent,
    prelaunch: journal.baseline.status.toLowerCase() === "prelaunch" && journal.scenes.length === 0,
    ...balances(journal),
  };
}

export function makeJournal(baseline: Checkpoint): Journal {
  const prelaunch = baseline.status.toLowerCase() === "prelaunch";
  const jobs: Job[] = [{
    id: "rafa-garage", title: "Garage work with Rafa", contact: "Rafa",
    status: "Lead", pay: "Pay or repairs",
    note: "Occasional legitimate garage work. Hours, availability and compensation are agreed per job.",
  }];
  const contacts: Contact[] = [{
    id: "rafa", name: "Rafa", role: "Garage contact", note: "Known to Andre through occasional work and repairs.",
  }, {
    id: "aubrey", name: "Aubrey", role: "Keys community member", note: "A familiar older neighbour Andre passes regularly.",
  }];
  const threads: Thread[] = prelaunch ? [
    { id: "opening", title: "Opening date and time", note: "The in-world opening date and time are still to be agreed.", status: "Open", planned: true },
    { id: "first-encounter", title: "Andre and Lucia’s first encounter", note: "The opening encounter is unresolved. Rehearse alternatives at the scene desk.", status: "Open", planned: true },
    { id: "rent-date", title: "Rent due date", note: "The current month is covered. Future due dates are still to be agreed.", status: "Open", planned: true },
  ] : [];
  return { baseline, scenes: [], ledger: [], jobs, contacts, threads, vehicleChanges: [] };
}

function upsert<T extends { id: string }>(items: T[], id: string | undefined, record: Omit<T, "id">, newId: string) {
  if (!id) return [...items, { ...record, id: newId } as T];
  if (!items.some(item => item.id === id)) throw new Error("This record is no longer in the working journal.");
  return items.map(item => item.id === id ? { ...item, ...record } : item);
}

function addMovement(journal: Journal, movement: Movement, id: string, at: string, day: number, scene?: string) {
  const result = adjust(balances(journal), movement);
  if (result.cash < 0 || result.bank < 0) throw new Error("The selected account cannot cover that amount.");
  if (result.cash > 100_000_000 || result.bank > 100_000_000) throw new Error("This would place the balance outside the supported range.");
  journal.ledger.push({ ...movement, id, at, scene, day });
}

const sameCheckpoint = (first: Checkpoint, second: Checkpoint) =>
  JSON.stringify({ ...first, createdAt: Date.parse(first.createdAt) }) ===
  JSON.stringify({ ...second, createdAt: Date.parse(second.createdAt) });

export function applyCommand(previous: Workspace, command: Command, id: string, at: string): Workspace {
  const state = structuredClone(previous);
  const journal = state.working;
  const now = current(journal);
  switch (command.type) {
    case "scene": {
      const { launch, ...outcome } = command.outcome;
      if (now.prelaunch && !launch) throw new Error("Confirm that this is the first played campaign scene.");
      if (outcome.day < now.day || outcome.chapter < now.chapter) throw new Error("Day and chapter must follow the working chronology.");
      if (outcome.relationship && !outcome.relationshipNote) throw new Error("Record what happened to justify the relationship change.");
      if (outcome.vehicle) {
        if (!now.vehicle) throw new Error("Add vehicle changes only when the checkpoint establishes a vehicle.");
        journal.vehicleChanges.push({ ...outcome.vehicle, id, at, scene: outcome.title });
      }
      if (outcome.movement) addMovement(journal, outcome.movement, id, at, outcome.day, outcome.title);
      if (outcome.job) {
        const job = journal.jobs.find(item => item.id === outcome.job?.id);
        if (!job) throw new Error("Choose a job in the working journal.");
        job.status = outcome.job.status;
      }
      if (outcome.thread) journal.threads.push({
        id, title: outcome.thread, note: outcome.consequence || outcome.summary, status: "Open", fromScene: id,
      });
      journal.scenes.push({ ...outcome, id, at });
      return state;
    }
    case "rehearsal":
      state.rehearsals.push({ scenario: command.scenario, title: command.title, notes: command.notes, id, at });
      return state;
    case "movement":
      addMovement(journal, command.movement, id, at, now.day);
      return state;
    case "vehicle":
      if (!now.vehicle) throw new Error("The working checkpoint has no player-visible vehicle.");
      journal.vehicleChanges.push({ ...command.vehicle, id, at });
      return state;
    case "thread":
      journal.threads = upsert(journal.threads, command.id, command.thread, id);
      return state;
    case "job":
      journal.jobs = upsert(journal.jobs, command.id, command.job, id);
      return state;
    case "contact":
      journal.contacts = upsert(journal.contacts, command.id, command.contact, id);
      return state;
    case "audit": {
      const report = command.report;
      const check = report.checkpoint;
      if (Date.parse(report.checkedAt) > Date.parse(at) + 5 * 60_000) throw new Error("The audit timestamp is in the future.");
      if (Date.parse(report.checkedAt) < Date.parse(state.audit.checkedAt)) throw new Error("A more recent audit is already recorded.");
      if (check) {
        if (report.sources.supabase.status !== "verified") throw new Error("Supabase must be verified to import a checkpoint.");
        if (Date.parse(check.createdAt) > Date.parse(report.checkedAt) + 5 * 60_000) throw new Error("The checkpoint is newer than the audit timestamp.");
        if (Date.parse(check.createdAt) < Date.parse(state.canonical.createdAt)) throw new Error("This checkpoint predates the latest recorded reference.");
        if (check.id === state.canonical.id && !sameCheckpoint(check, state.canonical)) throw new Error("The checkpoint ID matches but its contents differ. Check the source data.");
        state.canonical = check;
      }
      state.audit = report;
      return state;
    }
    case "adopt":
      if (command.checkpoint !== state.canonical.id) throw new Error("Review the latest checkpoint before using it as a baseline.");
      if (sameCheckpoint(journal.baseline, state.canonical)) throw new Error("This checkpoint is already the working baseline.");
      state.archive.push({ at, journal });
      state.working = makeJournal(state.canonical);
      return state;
  }
}
