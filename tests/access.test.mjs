import test from "node:test";
import assert from "node:assert/strict";
import { setup } from "../demo/database.mjs";

test("Gastansicht, Seiten, Postfach und Kontowechsel", async (t) => {
  const {
    db,
    act,
    users: [e, l, s, m],
  } = await setup();
  t.after(() => db.close());
  const guest = await act();
  assert.deepEqual(
    new Set(guest.people.map((p) => p.id)),
    new Set(guest.items.map((i) => i.owner)),
  );
  for (const p of guest.people)
    assert.deepEqual(Object.keys(p).sort(), ["avatar", "id", "name", "total"]);
  assert.equal(
    guest.people.some((p) => p.id === m),
    false,
  );
  const own = (await act(m)).people.find((p) => p.id === m);
  assert.equal(own.bio, "");
  assert.equal("account_id" in own, false);
  assert.deepEqual(await act(l, "visit", { _compact: true }), { me: l });
  await assert.rejects(
    act(e, "pref", { kind: "heart", key: "x", val: true, _actor: l }),
  );
  const heart = { kind: "heart", key: guest.items[0].id, _compact: true };
  const added = await act(l, "pref", { ...heart, val: true });
  assert.equal(added.heart, heart.key);
  assert.equal(added.items, undefined);
  assert.equal(added.prefs.length, 1);
  assert.equal((await act(l, "pref", heart)).prefs, null);
  const { result } = await act(l, "question", {
    ...guest.items[0],
    body: "Frage",
  });
  assert.equal((await act(e, "read", { _thread: "" })).messages, null);
  assert.equal((await act(s, "read", { _thread: result })).messages, null);
  assert.equal((await act(l, "read", { _thread: result })).messages.length, 1);
  await db.query(
    "insert into market.messages(deal,author,body) select $1,$2,n::text from generate_series(1,55) n",
    [result, e],
  );
  const recent = await act(l, "read", { _thread: result });
  const older = await act(l, "read", { _thread: result, _offset: 48 });
  assert.equal(recent.messages.length, 48);
  assert.equal(older.messages.length, 8);
  assert.ok(older.messages.at(-1).id < recent.messages[0].id);
  await db.query("update market.members set avatar=id::text||'/photo'");
  const visible = async (uid) =>
    (await db.query("select market.visible($1) as allowed", [uid + "/photo"]))
      .rows[0].allowed;
  assert.equal(await visible(e), true);
  assert.equal(await visible(m), false);
  await db.exec(`insert into market.items(owner,title,body,town,category,quality,gift,pics)
    select owner,title,body,town,category,quality,gift,pics from market.items cross join generate_series(1,2)`);
  const a = await act(),
    b = await act(null, "read", { _offset: 48 });
  assert.equal(a.more, true);
  assert.equal(a.items.length, 48);
  assert.equal(b.more, false);
  assert.equal(new Set([...a.items, ...b.items].map((i) => i.id)).size, 60);
  for (const page of [a, b])
    assert.deepEqual(
      new Set(page.people.map((p) => p.id)),
      new Set(page.items.map((i) => i.owner)),
    );
});

test("Direktchat ohne Inserat, privat und beidseitig blockierbar", async (t) => {
  const {
    db,
    act,
    users: [e, l, s, m],
  } = await setup();
  t.after(() => db.close());
  const direct = (who, id, body = "Hallo") => act(who, "direct", { id, body });
  await assert.rejects(direct(null, m));
  await assert.rejects(direct(e, e));
  const { result } = await direct(e, m);
  assert.ok(result);
  assert.equal((await direct(m, e, "Hoi")).result, result);
  const read = (who) => act(who, "read", { _thread: result });
  assert.deepEqual(
    (await read(e)).messages.map((x) => x.body),
    ["Hallo", "Hoi"],
  );
  assert.equal((await read(m)).deals.filter((x) => x.item === null).length, 1);
  assert.equal((await read(s)).messages, null);
  await act(m, "pref", { kind: "block", key: e, val: true });
  await assert.rejects(direct(e, m));
  await assert.rejects(act(e, "send", { id: result, body: "Hallo" }));
  await assert.rejects(direct(m, e));
});

test("Ein Verlauf für beide Richtungen und verschiedene Produkte", async (t) => {
  const {
    db,
    act,
    users: [e, l, s],
  } = await setup();
  t.after(() => db.close());
  const items = (await act()).items;
  const [a, b] = items.filter((i) => i.owner === e);
  const c = items.find((i) => i.owner === l);
  const { result } = await act(l, "question", { ...a, body: "Erste Frage" });
  await act(e, "direct", { id: l, body: "Antwort" });
  await act(l, "question", { ...b, body: "Zweite Frage" });
  await act(e, "question", { ...c, body: "Andere Richtung" });
  await act(s, "question", { ...a, body: "Privat" });
  for (const u of [l, e]) {
    const messages = (await act(u, "read", { _thread: result })).messages;
    assert.deepEqual(
      messages.map((m) => m.body),
      ["Erste Frage", "Antwort", "Zweite Frage", "Andere Richtung"],
    );
  }
  assert.equal((await act(s, "read", { _thread: result })).messages, null);
});
