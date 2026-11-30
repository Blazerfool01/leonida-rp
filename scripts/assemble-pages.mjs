import { copyFile, lstat, mkdir, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { environmentSchema, snapshotSchema } from "../src/campaign/public-snapshot.mts";
import { fileNames, readRelease } from "./publication-files.mjs";

async function optionalStat(file) {
  return lstat(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
}

export async function assemblePages(output, publication) {
  const topLevel = new Set(["index.html", "favicon.svg", "campaign-context.txt", "integration-protocol-v2.md", "llms.txt", "assets", "fonts", "images"]);
  for (const file of await readdir(output)) {
    if (!topLevel.has(file)) throw new Error("Unexpected Pages build output.");
  }
  const images = new Set(["images/keys-after-dark.webp"]);
  const releases = [];
  for (const environment of environmentSchema.options) {
    const directory = join(publication, environment);
    if (!await optionalStat(directory)) continue;
    if (!(await lstat(directory)).isDirectory()) throw new Error("Unexpected publication path.");
    if (!await optionalStat(join(directory, "manifest.json"))) continue;
    if (!(await lstat(join(directory, "manifest.json"))).isFile()) throw new Error("Invalid manifest file.");
    const { manifest } = await readRelease(directory, environment);
    const names = await fileNames(join(directory, "snapshots"));
    const revisions = new Set();
    for (const name of names) {
      const bytes = await readFile(join(directory, "snapshots", name));
      const digest = createHash("sha256").update(bytes).digest("hex");
      const snapshot = snapshotSchema.parse(JSON.parse(bytes.toString("utf8")));
      if (name !== `${digest}.json` || snapshot.environment !== environment
        || snapshot.revision > manifest.revision || revisions.has(snapshot.revision)) throw new Error("Invalid archived revision.");
      revisions.add(snapshot.revision);
      for (const asset of snapshot.assets) images.add(asset.path);
    }
    if (revisions.size !== manifest.revision) throw new Error("Publication history is incomplete.");
    releases.push({ environment, directory, names });
  }

  async function validateTree(relative, validateFile) {
    const directory = join(output, relative);
    for (const item of await readdir(directory, { withFileTypes: true })) {
      const path = `${relative}/${item.name}`;
      if (item.isDirectory() && relative.startsWith("images")) await validateTree(path, validateFile);
      else if (!item.isFile() || !validateFile(path)) throw new Error("Unexpected file in Pages artifact.");
    }
  }
  for (const image of images) {
    if (!(await optionalStat(join(output, image)))?.isFile()) throw new Error("Approved image is missing from Pages build.");
  }
  await validateTree("images", path => images.has(path));
  await validateTree("assets", path => /^assets\/[\w-]+\.(js|css)$/.test(path));
  await validateTree("fonts", path => /^fonts\/[\w-]+\.(woff2|txt)$/.test(path));

  for (const { environment, directory, names } of releases) {
    const target = join(output, "data", environment);
    await mkdir(join(target, "snapshots"), { recursive: true });
    for (const name of names) {
      await copyFile(join(directory, "snapshots", name), join(target, "snapshots", name));
    }
    await copyFile(join(directory, "manifest.json"), join(target, "manifest.json"));
  }
}
