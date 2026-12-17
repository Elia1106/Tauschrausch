import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "../demo/database.mjs";
import { cleanup } from "../supabase/functions/account-cleanup/cleanup.mjs";
import { randomUUID } from "node:crypto";

test("C02 – Fristen, Probelauf, Schutz, Reaktivierung und isolierter Abschluss", async (t) => {
  const {
    db,
    act,
    users: [a, b, c, m],
  } = await setup();
  t.after(() => db.close());
  const sql = async (q, args = []) => (await db.query(q, args)).rows[0];
  const age = async (who) =>
    sql(
      "update market.members set active=now()-interval '60 days' where id=$1",
      [who],
    );
  const step = async () =>
    (await sql("select market.process_inactivity() as n")).n;
  const due = async () =>
    db.exec(
      "update market.warnings set issued=now()-interval '11 days',due=now()-interval '1 day'",
    );
  const preview = async (who) =>
    (
      await sql(
        "select stage from market.inactivity_preview(50) where member=$1",
        [who],
      )
    ).stage;
  await age(m);
  assert.equal(await step(), 0);
  assert.equal(await preview(m), "warn");
  assert.equal((await act(m)).inactivity.due, null);
  await assert.rejects(act(null, "reactivate"));
  await assert.rejects(
    db.transaction(async (tx) => {
      await tx.exec(
        "set local role authenticated;select market.process_inactivity()",
      );
    }),
  );
  await assert.rejects(
    db.exec("update market.retention set approved_at=now()"),
  );
  await db.exec(
    "update market.retention set inactive_days=50,grace_days=10,project_ref=repeat('x',20),approved_at=now()",
  );
  assert.equal(await step(), 1);
  assert.equal(await step(), 0);
  assert.equal(
    (await act(m)).alerts.filter((x) => x.dedup?.startsWith("inactivity"))
      .length,
    1,
  );
  assert.equal(await preview(m), "grace");
  await act(b, "reactivate", { id: m });
  assert.ok((await act(m)).inactivity.due);
  assert.equal((await act(m, "reactivate")).inactivity.due, null);
  assert.equal(await preview(m), "active");
  await age(m);
  await step();
  await due();
  await sql("update auth.users set last_sign_in_at=now() where id=$1", [m]);
  await step();
  assert.equal((await act(m)).inactivity.due, null);
  await sql("update auth.users set last_sign_in_at=null where id=$1", [m]);
  const gift = (await act(a)).items.find((i) => i.owner === c && i.gift);
  const id = (await act(m, "ask", gift)).result;
  await act(c, "accept", { id, v: 1 });
  await age(c);
  await age(m);
  assert.equal(await preview(m), "protected");
  assert.equal(await preview(c), "protected");
  await act(m, "done", { id, v: 2 });
  await age(m);
  assert.equal(await preview(m), "protected");
  await act(c, "done", { id, v: 3 });
  await age(c);
  await step();
  await due();
  await act(b, "report", { subject: id, body: "Offener Fall" });
  await step();
  assert.equal(await preview(m), "protected");
  assert.equal((await act(c)).inactivity.due, null);
  await db.exec("update market.reports set resolved_at=now()");
  await act(b, "report", { subject: gift.id, body: "Artikel" });
  await act(b, "report", { subject: m, body: "Profil" });
  await age(b);
  for (const user of [b, c, m]) assert.equal(await preview(user), "protected");
  await db.exec("update market.reports set resolved_at=now()");
  await act(b, "visit");
  await act(c, "visit");
  await act(m, "pref", { kind: "draft", key: "current", val: { pics: [] } });
  await age(m);
  await step();
  assert.equal(await preview(m), "grace");
  await due();
  assert.equal(await preview(m), "due");
  assert.ok((await act(m)).me);
  await step();
  await assert.rejects(act(m));
  assert.equal(await step(), 0);
  assert.equal(
    (await act(c)).deals.find((d) => d.id === id).state,
    "Abgeschlossen",
  );
  assert.equal(
    (await act(c)).people.find((p) => p.id === m).name,
    "Gelöschtes Konto",
  );
  assert.equal(
    await sql("select * from market.prefs where owner=$1", [m]),
    undefined,
  );
  const ticket = randomUUID();
  await sql("insert into storage.objects values ('photos',$1,'test')", [
    m + "/upload",
  ]);
  await sql(
    "update market.removal_queue set ticket=$1,sent_at=now() where member=$2",
    [ticket, m],
  );
  const claim = async (job) =>
    (await sql("select market.claim_removal($1) as payload", [job])).payload;
  assert.equal(await claim(randomUUID()), null);
  assert.deepEqual(await claim(ticket), { id: m, paths: [m + "/upload"] });
  assert.equal(await claim(ticket), null);
  assert.ok(await sql("select 1 from auth.users where id=$1", [m]));
});

test("C02 – Aufräumdienst verweigert ungültige Aufträge und stoppt bei Speicherfehlern", async () => {
  const job = randomUUID(),
    id = randomUUID(),
    ops = [];
  const client = {
    rpc: async (name, args) => {
      ops.push(name);
      return { data: args.job === job ? { id, paths: [id + "/one"] } : null };
    },
    storage: {
      from: () => ({
        remove: async () => {
          ops.push("remove");
          return { error: true };
        },
      }),
    },
    auth: {
      admin: {
        deleteUser: async (uid) => {
          assert.equal(uid, id);
          ops.push("auth");
          return {};
        },
      },
    },
  };
  assert.equal(await cleanup(client, randomUUID()), 401);
  assert.equal(await cleanup(client, job), 503);
  assert.ok(!ops.includes("auth"));
  client.storage.from = () => ({
    remove: async (paths) => {
      assert.deepEqual(paths, [id + "/one"]);
      ops.push("remove");
      return {};
    },
  });
  assert.equal(await cleanup(client, job), 204);
  assert.deepEqual(ops.slice(-4), [
    "claim_removal",
    "remove",
    "auth",
    "finish_removal",
  ]);
});
