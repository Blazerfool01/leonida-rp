import { createHash } from "node:crypto";
import {
  campaignKey, environmentSchema, manifestSchema, projectionSchema, snapshotPath, snapshotSchema,
} from "../src/campaign/public-snapshot.mts";

function projection(snapshot) {
  const { schema_version, environment, revision, ...data } = snapshot;
  return data;
}

function history(previous, additions) {
  const merged = new Map(previous.map(event => [event.id, event]));
  for (const event of additions) merged.set(event.id, event);
  return [...merged.values()].sort((a, b) =>
    a.day - b.day || a.chapter - b.chapter || (a.world_time ?? "").localeCompare(b.world_time ?? "") || a.id.localeCompare(b.id),
  );
}

export function releaseNext({ environment, candidate, previous, publishedAt, launch }) {
  environmentSchema.parse(environment);
  const approved = projectionSchema.parse(candidate);
  if (previous && previous.environment !== environment) throw new Error("Previous snapshot belongs to another environment.");
  if (environment === "canonical" && (!previous || previous.campaign.status === "prelaunch")
    && (approved.campaign.status !== "prelaunch" || approved.campaign.day > 0 || approved.campaign.chapter > 0) && !launch) {
    throw new Error("Canonical progression requires explicit launch approval.");
  }
  if (environment === "canonical" && approved.campaign.status === "prelaunch"
    && (approved.campaign.day > 0 || approved.campaign.chapter > 0 || approved.events.length)) {
    throw new Error("Prelaunch projection contains campaign progression.");
  }

  const ids = (list) => new Set(list.map(({ id }) => id));
  const transactions = ids(approved.finances.ledger);
  const entities = ids([...approved.characters, ...approved.contacts, ...approved.vehicles, ...approved.properties]);
  const participants = ids([...approved.characters, ...approved.contacts]);
  const assets = ids([...approved.assets, ...approved.vehicles, ...approved.properties]);
  const threads = ids(approved.threads);
  const events = history(previous?.events ?? [], approved.events);
  const eventIds = ids(events);
  if (approved.events.some(({ participants: people, consequences }) =>
    people.some(id => !participants.has(id))
    || consequences.transaction_ids.some(id => !transactions.has(id))
    || consequences.asset_ids.some(id => !assets.has(id))
    || consequences.thread_ids.some(id => !threads.has(id)))
    || approved.finances.ledger.some(({ event_id }) => event_id && !eventIds.has(event_id))
    || approved.assets.some(({ entity_id }) => !entities.has(entity_id))) {
    throw new Error("Approved content contains a reference to an unpublished entity.");
  }

  const next = { ...approved, events };
  if (previous && JSON.stringify(projection(previous)) === JSON.stringify(next)) return null;

  const snapshot = snapshotSchema.parse({
    ...next, schema_version: 1, environment, revision: (previous?.revision ?? 0) + 1,
  });
  const bytes = JSON.stringify(snapshot) + "\n";
  const digest = createHash("sha256").update(bytes).digest("hex");
  const manifest = manifestSchema.parse({
    schema_version: 1, campaign: campaignKey, environment, revision: snapshot.revision,
    checkpoint_id: snapshot.checkpoint_id, published_at: publishedAt, snapshot: snapshotPath(digest), sha256: digest,
  });
  return { manifest, snapshot, bytes };
}
