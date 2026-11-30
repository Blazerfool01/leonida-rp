import { setTimeout } from "node:timers/promises";
import { join } from "node:path";
import { readPublishedSnapshot } from "../src/campaign/public-snapshot.mts";
import { readRelease } from "./publication-files.mjs";

async function verify() {
  const root = new URL("https://blazerfool01.github.io/leonida-rp/");
  const expected = [];
  for (const environment of ["canonical", "sandbox"]) {
    try {
      expected.push(await readRelease(join("dist", "data", environment), environment));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  for (let attempt = 1; attempt <= 12; attempt += 1) {
    try {
      const response = await fetch(root, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (!response.ok) throw new Error("Pages is unavailable.");
      for (const { manifest } of expected) {
        const live = await readPublishedSnapshot({
          root, environment: manifest.environment, current: null, signal: AbortSignal.timeout(10_000),
        });
        if (live?.manifest.revision !== manifest.revision || live.manifest.sha256 !== manifest.sha256) {
          throw new Error("Pages is serving a different release.");
        }
      }
      console.log("Pages is serving the expected releases.");
      return;
    } catch (error) {
      if (attempt === 12) throw error;
      await setTimeout(10_000);
    }
  }
}

try {
  await verify();
} catch {
  console.error("Pages verification did not confirm the expected release.");
  process.exitCode = 1;
}
