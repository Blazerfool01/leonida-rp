import { lstat, mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { manifestSchema, verifySnapshot } from "../src/campaign/public-snapshot.mts";

export async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}
export function toArrayBuffer(buffer) {
  return Uint8Array.from(buffer).buffer;
}
export async function readRelease(directory, environment) {
  const manifest = manifestSchema.parse(await readJson(join(directory, "manifest.json")));
  if (manifest.environment !== environment) throw new Error("Release directory has the wrong environment.");
  return verifySnapshot(manifest, toArrayBuffer(await readFile(join(directory, manifest.snapshot))));
}
async function atomicWrite(file, contents) {
  const temporary = `${file}.tmp`;
  await writeFile(temporary, contents);
  await rename(temporary, file);
}
export async function writeRelease(directory, releases, sequence) {
  if (releases.length) {
    await mkdir(join(directory, "snapshots"), { recursive: true });
    for (const release of releases) {
      const file = join(directory, release.manifest.snapshot);
      try {
        await writeFile(file, release.bytes, { flag: "wx" });
      } catch (error) {
        if (error.code !== "EEXIST" || await readFile(file, "utf8") !== release.bytes) throw error;
      }
    }
    await atomicWrite(join(directory, "manifest.json"), JSON.stringify(releases.at(-1).manifest) + "\n");
  }
  await atomicWrite(join(directory, "cursor.json"), JSON.stringify({ sequence }) + "\n");
}
export async function fileNames(directory) {
  if (!(await lstat(directory)).isDirectory()) throw new Error("Release path is not a directory.");
  const files = await readdir(directory, { withFileTypes: true });
  if (files.some(file => !file.isFile())) throw new Error("Unexpected entry in release directory.");
  return files.map(file => file.name).sort();
}
