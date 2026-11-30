import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { environmentSchema } from "../src/campaign/public-snapshot.mts";
import { readJson, readRelease, writeRelease } from "./publication-files.mjs";
import { assertChannel, withDatabase } from "./publication-db.mjs";
import { releaseNext } from "./release.mjs";

async function publish() {
  const environment = environmentSchema.parse(process.argv[2]);
  const directory = join("publication", environment);
  const cursor = await readJson(join(directory, "cursor.json")).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  const sequence = cursor?.sequence ?? "0";
  if (typeof sequence !== "string" || !/^(0|[1-9]\d*)$/.test(sequence)) throw new Error("Invalid publication cursor.");
  let previous = await readRelease(directory, environment).then(entry => entry.snapshot).catch(error => {
    if (error.code !== "ENOENT" || error.path !== join(directory, "manifest.json") || sequence !== "0") throw error;
    return null;
  });
  const approvals = await withDatabase(async client => {
    await assertChannel(client, environment);
    const { rows } = await client.query(
      "select sequence, projection, launch, approved_at from leonida_publication.approved_queue where sequence > $1 order by sequence",
      [sequence],
    );
    return rows;
  });
  if (!approvals.length) return;
  const releases = [];
  for (const approval of approvals) {
    const release = releaseNext({
      environment, candidate: approval.projection, previous,
      publishedAt: approval.approved_at.toISOString(), launch: approval.launch,
    });
    if (release) {
      previous = release.snapshot;
      releases.push(release);
    }
  }
  await mkdir(directory, { recursive: true });
  await writeRelease(directory, releases, approvals.at(-1).sequence);
  console.log(`Processed ${approvals.length} approvals for ${environment}.`);
}

try {
  await publish();
} catch {
  console.error("Publication stopped. Check the channel, stored release, database access, and approval queue in a restricted session.");
  process.exitCode = 1;
}
