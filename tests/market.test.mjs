import { test } from "node:test";
import assert from "node:assert/strict";
import { setup } from "../demo/database.mjs";
test("Paket, Konkurrenz, Berechtigungen, Übergabe und Gratis", async () => {
  const {
    act,
    users: [e, l, s, m],
    db,
  } = await setup();
  const items = (await act()).items;
  const [bag, baby] = items;
  const offer = (d, list) =>
    act(e, "offer", {
      ...d,
      bundle: list.map((i) => i.id),
      versions: Object.fromEntries(list.map((i) => [i.id, i.rev])),
    });
  const request = async (u, i) => (await act(u, "ask", i)).deals[0];
  await assert.rejects(request(e, bag));
  await assert.rejects(request(null, bag));
  await assert.rejects(request(m, bag));
  const d = await request(l, bag);
  await assert.rejects(request(l, bag));
  await assert.rejects(act(m, "delete", bag));
  await assert.rejects(offer(d, [baby]));
  await assert.rejects(offer(d, [items[4], items[4]]));
  const chosen = items.slice(4, 8);
  const v = (await offer(d, chosen)).deals[0];
  await assert.rejects(act(e, "accept", v));
  await assert.rejects(act(l, "accept", d));
  await assert.rejects(act(m, "send", { ...v, body: "Hallo" }));
  assert.equal((await act(m)).deals, null);
  const other = await request(s, bag);
  const v2 = (await offer(other, [items[10]])).deals[0];
  const r = await Promise.allSettled([
    act(l, "accept", v),
    act(s, "accept", v2),
  ]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await act()).items.length, 15);
  await assert.rejects(act(e, "pause", bag));
  const current = async () => (await act(l)).deals.find((i) => i.id === v.id);
  await act(e, "done", await current());
  await assert.rejects(act(e, "done", await current()));
  await assert.rejects(act(l, "cancel", await current()));
  await act(l, "done", await current());
  await act(e, "review", { ...v, stars: 5 });
  await assert.rejects(act(e, "review", { ...v, stars: 4 }));
  const g = await request(m, baby);
  await act(s, "accept", g);
  await act(m, "done", (await act(m)).deals[0]);
  await act(s, "done", (await act(m)).deals[0]);
  assert.equal(
    (await act(m)).items.find((i) => i.id === baby.id).state,
    "Verschenkt",
  );
  await db.close();
});
test("Rückfrage, Änderungen, Privatsphäre und Abbruch", async () => {
  const {
    act,
    users: [e, l, s],
    db,
  } = await setup();
  const [bag, , , bike] = (await act()).items;
  const { result: id } = await act(l, "question", {
    ...bag,
    body: "Ist er dicht?",
  });
  await act(e, "send", { id, body: "Ja" });
  assert.equal((await act(l)).messages.length, 2);
  assert.equal((await act(s)).messages, null);
  await assert.rejects(
    act(e, "plan", { id, v: 1, place: "Markt", time: "2030-02-15T10:00" }),
  );
  await act(l, "pref", { kind: "heart", key: bag.id, val: true });
  assert.equal((await act(s)).prefs, null);
  await act(l, "ask", bag);
  const read = async () =>
    (await act(l)).deals.find((x) => x.state !== "Rückfrage");
  const offer = async () =>
    act(e, "offer", {
      ...(await read()),
      bundle: [bike.id],
      versions: { [bike.id]: 1 },
    });
  await offer();
  const old = await read();
  await assert.rejects(act(l, "change", { ...old, reason: "x".repeat(501) }));
  const reason = "Bitte ein anderes Buch.";
  const note = async (who) =>
    (await act(who)).deals?.find((x) => x.id === old.id)?.change_reason;
  await act(l, "change", { ...old, reason });
  assert.equal(await note(e), reason);
  assert.equal(await note(l), reason);
  assert.equal(await note(s), undefined);
  await offer();
  assert.equal(await note(e), null);
  await assert.rejects(act(l, "accept", old));
  await act(l, "accept", await read());
  await act(e, "plan", {
    ...(await read()),
    place: "Markt",
    time: "2031-01-18T10:00",
  });
  const prior = await read();
  await act(l, "plan", {
    ...prior,
    place: "Bahnhof",
    time: "2031-01-18T11:00",
  });
  await assert.rejects(act(l, "agree", prior));
  await assert.rejects(act(l, "agree", await read()));
  await act(e, "agree", await read());
  await act(l, "cancel", await read());
  assert.equal((await act()).items.length, 20);
  await act(l, "pref", { kind: "block", key: e, val: true });
  await assert.rejects(act(l, "ask", (await act()).items[0]));
  await db.close();
});
test("Suchtreffer, private Entwürfe und bearbeitete Artikel", async () => {
  const {
    act,
    users: [e, l, s],
    db,
  } = await setup();
  const filter = {
    q: "Mantel",
    mode: "Tauschen",
    quality: "Gut",
    town: "6003 Luzern",
    radius: "5",
  };
  for (const u of [s, l])
    await act(u, "pref", { kind: "search", key: "Winter", val: filter });
  await act(l, "pref", {
    kind: "draft",
    key: "current",
    val: { title: "Privat", pics: [] },
  });
  assert.equal((await act(e)).prefs, null);
  const path = l + "/mantel.webp";
  await db.query("insert into storage.objects values('photos',$1,'test')", [
    path,
  ]);
  const x = {
    title: "Mantel",
    category: "Kleidung",
    quality: "Gut",
    body: "Wollmantel für den Winter",
    town: "6010 Kriens",
    gift: false,
    pics: [path],
  };
  await assert.rejects(act(e, "save", x));
  const item = (await act(l, "save", x)).items[0];
  assert.equal((await act(s)).alerts.length, 1);
  assert.equal((await act(l)).alerts, null);
  const d = (await act(e, "ask", item)).deals[0];
  await act(l, "save", { ...item, title: "Mantel mit Flecken" });
  assert.equal((await act(e)).deals[0].state, "Nicht mehr verfügbar");
  await assert.rejects(act(l, "accept", d));
  await db.close();
});
