import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/);
const label = z.string().trim().min(1).max(120);
const text = z.string().trim().min(1).max(2000);
const serial = z.number().int().positive().safe();
const chronology = z.number().int().nonnegative().max(10_000);
const cents = z.number().int().safe();
const balance = cents.nonnegative();
const worldTime = z.string().regex(/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:\.\d{1,6})?$/).nullable();
const instant = z.string().datetime({ offset: true });
const hash = z.string().regex(/^[a-f0-9]{64}$/);

export const environmentSchema = z.enum(["canonical", "sandbox"]);
export type Environment = z.infer<typeof environmentSchema>;
export const campaignKey = "leonida-two-lives";
export const snapshotPath = (digest: string) => `snapshots/${digest}.json`;

function entries<T extends z.ZodType<{ id: string }>>(entry: T) {
  return z.array(entry).refine(items => new Set(items.map(item => item.id)).size === items.length, "Duplicate ID");
}

const eventSchema = z.object({
  id, day: chronology, chapter: chronology, world_time: worldTime.optional(), type: label,
  title: label, public_summary: text, participants: z.array(id),
  consequences: z.object({ transaction_ids: z.array(id), asset_ids: z.array(id), thread_ids: z.array(id) }).strict(),
}).strict();

const namedSummary = z.object({ id, name: label, summary: text }).strict();
const trackedItem = z.object({ id, title: label, status: label, summary: text }).strict();
export const projectionSchema = z.object({
  checkpoint_id: id.nullable(),
  campaign: z.object({
    day: chronology, chapter: chronology, status: z.enum(["prelaunch", "active", "paused", "ended"]), world_time: worldTime,
  }).strict(),
  finances: z.object({
    currency: z.literal("USD"), cash_cents: balance.nullable(), bank_cents: balance.nullable(),
    ledger: entries(z.object({ id, event_id: id.nullable(), day: chronology, amount_cents: cents, summary: text }).strict()),
  }).strict(),
  vehicles: entries(z.object({ id, name: label, mechanical: label, cosmetic: label, tenure: label }).strict()),
  properties: entries(namedSummary),
  obligations: entries(z.object({ id, title: label, amount_cents: balance.nullable(), status: label, due_at: worldTime }).strict()),
  characters: entries(namedSummary),
  knowledge: entries(z.object({ id, summary: text }).strict()),
  relationship: z.object({ status: label, summary: text.optional() }).strict().nullable(),
  jobs: entries(trackedItem),
  contacts: entries(namedSummary),
  threads: entries(trackedItem),
  events: entries(eventSchema),
  assets: entries(z.object({
    id, entity_id: id, description: text,
    path: z.string().regex(/^images\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:webp|png|jpe?g|avif)$/),
  }).strict()),
}).strict();

export const snapshotSchema = projectionSchema.extend({
  schema_version: z.literal(1), environment: environmentSchema, revision: serial,
});

export const manifestSchema = z.object({
  schema_version: z.literal(1), campaign: z.literal(campaignKey), environment: environmentSchema,
  revision: serial, checkpoint_id: id.nullable(), published_at: instant, snapshot: z.string(), sha256: hash,
}).strict().refine(manifest => manifest.snapshot === snapshotPath(manifest.sha256), "Invalid snapshot path");

export type PublishedSnapshot = z.infer<typeof snapshotSchema>;
export type Manifest = z.infer<typeof manifestSchema>;
export type PublishedEntry = { manifest: Manifest; snapshot: PublishedSnapshot };

export async function verifySnapshot(manifest: Manifest, bytes: ArrayBuffer): Promise<PublishedEntry> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  if (hex !== manifest.sha256) throw new Error("Snapshot hash mismatch.");
  const snapshot = snapshotSchema.parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)));
  if (snapshot.environment !== manifest.environment || snapshot.revision !== manifest.revision
    || snapshot.checkpoint_id !== manifest.checkpoint_id || snapshot.schema_version !== manifest.schema_version) {
    throw new Error("Snapshot does not match its manifest.");
  }
  return { manifest, snapshot };
}

export async function readPublishedSnapshot({ root, environment, current, request = fetch, signal }: {
  root: URL; environment: Environment; current: Manifest | null; request?: typeof fetch; signal?: AbortSignal;
}): Promise<(PublishedEntry & { bytes: ArrayBuffer }) | null> {
  const folder = new URL(`data/${environment}/`, root);
  const manifestUrl = new URL("manifest.json", folder);
  // Pages may cache files at the edge. Revalidate in testing against the actual deployment.
  manifestUrl.searchParams.set("check", String(Date.now()));
  const response = await request(manifestUrl, { signal, cache: "no-store", redirect: "error" });
  if (!response.ok) throw new Error(`Manifest unavailable (${response.status}).`);
  const manifest = manifestSchema.parse(await response.json());
  if (manifest.environment !== environment) throw new Error("Wrong publication environment.");
  if (current && manifest.revision <= current.revision) {
    if (manifest.revision < current.revision) throw new Error("Older publication detected.");
    if (manifest.sha256 !== current.sha256) throw new Error("Conflicting publication revision.");
    return null;
  }
  const file = await request(new URL(manifest.snapshot, folder), { signal, redirect: "error" });
  if (!file.ok) throw new Error(`Snapshot unavailable (${file.status}).`);
  const bytes = await file.arrayBuffer();
  return { ...await verifySnapshot(manifest, bytes), bytes };
}
