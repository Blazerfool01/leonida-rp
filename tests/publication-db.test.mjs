import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { approveProjection, assertChannel } from "../scripts/publication-db.mjs";

async function sql(name) {
  return readFile(new URL(`../database/${name}.sql`, import.meta.url), "utf8");
}

test("approval queue is environment-bound, retry-safe, and survives campaign restore", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create role service_role;");
    for (const name of ["schema", "guarded_transactions", "atomic_transfers", "obligations", "checkpoint_capture", "checkpoint_restore", "publication", "sandbox-fixture"]) {
      await db.exec(await sql(name));
    }
    await db.exec("insert into leonida_publication.channel (environment) values ('sandbox');");
    await db.exec(`
      insert into leonida.events values ('test-event', 1, null, 'Synthetic test', 'player');
      select leonida.post_transaction('test-pay', 'sandbox-cash', 'test-event', 25, 'Synthetic test', 1);
    `);
    await db.exec("set role leonida_publication_approver");
    const approval = {
      environment: "sandbox", requestId: "00000000-0000-4000-8000-000000000001",
      eventId: "test-event", candidate: { campaign: { status: "active" } }, launch: false,
    };
    assert.equal(Number(await approveProjection(db, approval)), 1);
    assert.equal(Number(await approveProjection(db, approval)), 1);
    await assert.rejects(approveProjection(db, { ...approval, launch: true }), /Conflicting approval/);
    await assert.rejects(approveProjection(db, { ...approval, environment: "canonical" }), /environment/);
    await assert.rejects(approveProjection(db, { ...approval, requestId: "00000000-0000-4000-8000-000000000002", eventId: "missing" }), /missing/);
    await assert.rejects(db.query("select * from leonida.events"), /permission denied/);

    await db.exec("reset role; select leonida.restore_checkpoint('sandbox-baseline', 'sandbox-backup', 'sandbox-result');");
    assert.equal(Number((await db.query("select count(*) from leonida.transactions")).rows[0].count), 0);
    await db.exec("set role leonida_publication_reader");
    await assertChannel(db, "sandbox");
    await assert.rejects(assertChannel(db, "canonical"), /Wrong publication database channel/);
    const result = await db.query("select environment, projection from leonida_publication.approved_queue");
    assert.deepEqual(result.rows, [{ environment: "sandbox", projection: { campaign: { status: "active" } } }]);
    await assert.rejects(db.query("select * from leonida.checkpoints"), /permission denied/);
    await assert.rejects(approveProjection(db, approval), /permission denied/);
    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select * from leonida_publication.approved_queue"), /permission denied/);
  } finally {
    await db.close();
  }
});
