import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { releaseNext } from "../scripts/release.mjs";
import { readPublishedSnapshot } from "../src/campaign/public-snapshot.mts";

const baseline = {
  checkpoint_id: "prelaunch",
  campaign: { day: 0, chapter: 0, status: "prelaunch", world_time: null },
  finances: { currency: "USD", cash_cents: 10000, bank_cents: 0, ledger: [] },
  vehicles: [], properties: [], obligations: [], characters: [], knowledge: [],
  relationship: null, jobs: [], contacts: [], threads: [], events: [], assets: [],
};
const event = (id) => ({
  id, day: 1, chapter: 1, type: "test", title: "Approved test event",
  public_summary: "Synthetic fixture", participants: [], consequences: {
    transaction_ids: [], asset_ids: [], thread_ids: [],
  },
});
const env = "sandbox";
const now = "2026-01-01T00:00:00Z";
const release = (candidate, previous = null, launch = false) =>
  releaseNext({ environment: env, candidate, previous, publishedAt: now, launch });

test("retains approved history and allocates no duplicate revision for a retry", () => {
  const first = release({ ...baseline, events: [event("one")] });
  const second = release({ ...baseline, events: [event("two")] }, first.snapshot);
  assert.equal(second.snapshot.revision, 2);
  assert.deepEqual(second.snapshot.events.map(({ id }) => id), ["one", "two"]);
  assert.equal(release({ ...baseline, events: [event("two")] }, second.snapshot), null);
});

test("rejects nested private fields and unapproved canonical progression", () => {
  assert.throws(() => release({ ...baseline, events: [{ ...event("one"), secret_note: "withhold" }] }));
  assert.throws(() => releaseNext({
    environment: "canonical", candidate: { ...baseline, campaign: { ...baseline.campaign, status: "active" } },
    previous: null, publishedAt: now, launch: false,
  }), /launch/i);
});

test("rejects unapproved references in an event", () => {
  const broken = event("one");
  broken.consequences.transaction_ids.push("unlisted-ledger-entry");
  assert.throws(() => release({ ...baseline, events: [broken] }), /reference/i);
});

test("browser reader verifies exact content and rejects a wrong environment or hash", async () => {
  const entry = release(baseline);
  const root = new URL("https://example.invalid/leonida-rp/");
  const response = (manifest, bytes) => async (url) => new Response(
    url.pathname.endsWith("/manifest.json") ? JSON.stringify(manifest) : bytes,
  );
  assert.equal(entry.manifest.sha256, createHash("sha256").update(entry.bytes).digest("hex"));
  const args = { root, environment: env, current: null };
  assert.equal((await readPublishedSnapshot({ ...args, request: response(entry.manifest, entry.bytes) })).snapshot.revision, 1);
  await assert.rejects(readPublishedSnapshot({ ...args, request: response(entry.manifest, entry.bytes + " ") }), /hash/i);
  await assert.rejects(readPublishedSnapshot({ ...args, request: response({ ...entry.manifest, environment: "canonical" }, entry.bytes) }), /environment/i);
  assert.equal(await readPublishedSnapshot({
    ...args, current: entry.manifest, request: response(entry.manifest, "unneeded"),
  }), null);
});
