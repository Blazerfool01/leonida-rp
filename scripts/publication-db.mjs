import pg from "pg";

export async function withDatabase(action) {
  if (!process.env.LEONIDA_PUBLICATION_DATABASE_URL) throw new Error("Publication database URL is missing.");
  const client = new pg.Client({
    connectionString: process.env.LEONIDA_PUBLICATION_DATABASE_URL,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 15_000,
  });
  try {
    await client.connect();
    return await action(client);
  } finally {
    await client.end();
  }
}

export async function assertChannel(client, environment) {
  const { rows } = await client.query("select environment from leonida_publication.channel");
  if (rows.length !== 1 || rows[0].environment !== environment) throw new Error("Wrong publication database channel.");
}

export async function approveProjection(client, { environment, requestId, eventId, candidate, launch }) {
  const { rows } = await client.query(
    "select leonida_publication.approve($1, $2, $3, $4, $5) as sequence",
    [environment, requestId, eventId, JSON.stringify(candidate), launch],
  );
  return rows[0].sequence;
}
