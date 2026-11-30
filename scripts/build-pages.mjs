import { assemblePages } from "./assemble-pages.mjs";

try {
  await assemblePages("dist", "publication");
} catch {
  console.error("Pages artifact validation failed. Check the archive, approved image paths, and build output.");
  process.exitCode = 1;
}
