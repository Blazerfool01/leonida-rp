import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { environmentSchema, projectionSchema } from "../src/campaign/public-snapshot.mts";
import { approveProjection, withDatabase } from "./publication-db.mjs";

async function approve() {
  const { values } = parseArgs({ options: {
    environment: { type: "string" }, file: { type: "string" }, request: { type: "string" },
    event: { type: "string" }, launch: { type: "boolean", default: false },
  } });
  const environment = environmentSchema.parse(values.environment);
  if (!values.file || !values.request) throw new Error("An approved file and stable request ID are required.");
  const candidate = projectionSchema.parse(JSON.parse(await readFile(values.file, "utf8")));
  const sequence = await withDatabase(client => approveProjection(client, {
    environment, requestId: values.request, eventId: values.event ?? null, candidate, launch: values.launch,
  }));
  console.log(`Approval ${sequence} recorded for ${environment}.`);
  const token = process.env.LEONIDA_DISPATCH_TOKEN;
  if (!token) {
    console.log("Approval is queued. The scheduled or manual workflow can publish it.");
    return;
  }
  const response = await fetch("https://api.github.com/repos/Blazerfool01/leonida-rp/actions/workflows/publish.yml/dispatches", {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" },
    body: JSON.stringify({ ref: "main" }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Approval remains queued. GitHub dispatch returned ${response.status}.`);
  console.log("Publication workflow requested.");
}

try {
  await approve();
} catch (error) {
  // Database details and parsing input can contain private data.
  console.error(error.message.startsWith("Approval remains queued") ? error.message : "Approval or dispatch did not complete. Check the restricted operator session and use the same request ID when retrying.");
  process.exitCode = 1;
}
