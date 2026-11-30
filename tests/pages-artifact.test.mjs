import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { assemblePages } from "../scripts/assemble-pages.mjs";
import { readRelease, writeRelease } from "../scripts/publication-files.mjs";
import { releaseNext } from "../scripts/release.mjs";

test("Pages copies only verified snapshots and keeps archived revisions after a fresh build", async () => {
  const folder = await mkdtemp(join(tmpdir(), "leonida-pages-"));
  const artifact = join(folder, "dist");
  const publication = join(folder, "publication");
  const sandbox = join(publication, "sandbox");
  const projection = {
    checkpoint_id: null, campaign: { day: 0, chapter: 0, status: "prelaunch", world_time: null },
    finances: { currency: "USD", cash_cents: 0, bank_cents: 0, ledger: [] },
    vehicles: [], properties: [], obligations: [], characters: [], knowledge: [],
    relationship: null, jobs: [], contacts: [], threads: [], events: [], assets: [],
  };
  async function newBuild() {
    for (const name of ["assets", "fonts", "images"]) await mkdir(join(artifact, name), { recursive: true });
    await writeFile(join(artifact, "images", "keys-after-dark.webp"), "test file");
  }
  try {
    const first = releaseNext({
      environment: "sandbox", candidate: projection, previous: null, publishedAt: "2026-01-01T00:00:00Z", launch: false,
    });
    const second = releaseNext({
      environment: "sandbox", candidate: { ...projection, checkpoint_id: "reviewed" },
      previous: first.snapshot, publishedAt: "2026-01-02T00:00:00Z", launch: false,
    });
    await writeRelease(sandbox, [first, second], "2");
    await newBuild();
    await assemblePages(artifact, publication);
    assert.equal((await readRelease(join(artifact, "data", "sandbox"), "sandbox")).manifest.revision, 2);
    assert.equal(await readFile(join(artifact, "data", "sandbox", first.manifest.snapshot), "utf8"), first.bytes);
    await assert.rejects(readFile(join(artifact, "data", "sandbox", "cursor.json")), { code: "ENOENT" });

    await rm(artifact, { recursive: true });
    await newBuild();
    await writeFile(join(artifact, "campaign-private.txt"), "Unapproved output");
    await assert.rejects(assemblePages(artifact, publication), /Unexpected Pages build output/);
    await rm(join(artifact, "campaign-private.txt"));
    await writeFile(join(sandbox, first.manifest.snapshot), first.bytes + " ");
    await assert.rejects(assemblePages(artifact, publication), /Invalid archived revision/);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});
