import { test, expect } from "@playwright/test";
const base = "http://127.0.0.1:5187/";
const sample = {
  id: "lea",
  name: "Lea",
  town: "6003 Luzern",
  total: 1,
  avatar: "",
};
const review = {
  target: "lea",
  key: "1",
  stars: 5,
  body: "Gute Kommunikation",
};
const item = {
  id: "a",
  owner: "lea",
  title: "Rucksack",
  pics: ["#0"],
  state: "Verfügbar",
  town: "6003 Luzern",
  quality: "Gut",
  body: "Rucksack zum Wandern",
  gift: false,
};
const snapshot = {
  me: "viewer",
  people: [{ id: "viewer", name: "Elena", total: 0 }, sample],
  media: {},
  reviews: [review],
  items: [],
  deals: [],
  prefs: [],
  alerts: [],
  messages: [],
};
async function fixture(page, changes = {}) {
  await page.route("**/api", (route) =>
    route.fulfill({ json: { ...snapshot, ...changes } }),
  );
  await page.goto(base + "#/user/lea");
  await expect(page.locator(".member-layout")).toBeVisible();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((im) => im.decode()));
  });
}
async function check(page, name) {
  await expect(page.locator(".member-identity")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: ".local/" + name + ".png" });
}
test("Fremdes Profil ohne Angebote und getrennte Navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1320, height: 820 });
  await fixture(page);
  await expect(page.locator("h1")).toHaveText("Lea");
  await expect(page.locator(".member-identity dd")).toHaveText([
    "0",
    "1",
    "5.0",
  ]);
  await expect(page.locator(".member-quote")).toContainText(review.body);
  await expect(page.getByText("Profil bearbeiten")).toHaveCount(0);
  for (const name of [
    "Profil teilen",
    "Nachricht schreiben",
    "Melden",
    "Blockieren",
  ])
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  await check(page, "profil-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await check(page, "profil-mobil");
  await page
    .getByRole("link", { name: "Angebote entdecken", exact: true })
    .click();
  await expect(page.getByLabel("Suche")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator("nav .ph-chat-circle").click();
  await expect(page).toHaveURL(/#\/chats$/);
  await expect(page.locator("h1")).toHaveText("Chats");
  await expect(page.locator("main")).not.toContainText(
    /Postfach|Gesendet|Erhalten/,
  );
  await page.locator("header .ph-bell").click();
  await expect(page).toHaveURL(/#\/postfach$/);
  await expect(page.locator("h1")).toHaveText("Postfach");
  await expect(page.locator("main")).not.toContainText(/Hinweise|Gesendet/);
});
test("Angebote, eigenes Bild und weitere Bewertungen", async ({ page }) => {
  await page.setViewportSize({ width: 1320, height: 900 });
  await fixture(page, {
    people: [
      snapshot.people[0],
      {
        ...sample,
        avatar: "lea/foto",
        bio: "Gerne draussen.",
        interests: "Bücher und Outdoor",
      },
    ],
    media: { "lea/foto": "/icon-192.png" },
    items: [
      item,
      { ...item, id: "b", title: "Holzspielzeug", pics: ["#4"] },
      { ...item, id: "c", state: "Pausiert" },
    ],
    reviews: [
      review,
      { ...review, key: "2", body: "Alles bestens", stars: 4 },
      { ...review, target: "viewer", key: "3", stars: 1 },
    ],
  });
  await expect(page.locator(".member-photo")).toHaveAttribute(
    "src",
    "/icon-192.png",
  );
  await expect(page.locator(".member-identity dd")).toHaveText([
    "2",
    "1",
    "4.5",
  ]);
  await expect(page.locator("article")).toHaveCount(2);
  await page.locator(".member-reviews summary").click();
  await expect(page.getByText("Alles bestens", { exact: true })).toBeVisible();
  await check(page, "profil-artikel");
  await page.setViewportSize({ width: 360, height: 800 });
  await check(page, "profil-klein");
  await page.locator("article a").first().click();
  await expect(page.locator("h1")).toHaveText("Rucksack");
});
test("Gastansicht ohne Profilort und Bewertung", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await fixture(page, {
    me: null,
    people: [{ id: "lea", total: 0, name: "Lea" }],
    reviews: [],
    items: [item],
  });
  await expect(page.locator(".member-town")).toHaveCount(0);
  await expect(
    page.getByText("Noch keine Bewertungen.", { exact: true }),
  ).toBeVisible();
  await check(page, "profil-gast");
  await page.getByRole("button", { name: "Blockieren" }).click();
  await expect(page).toHaveURL(/#\/login$/);
});

test("Entdecken ohne eigene Angebote, mobiler Footer und Kalenderexport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await fixture(page, {
    items: [item, { ...item, id: "own", title: "Mein Buch", owner: "viewer" }],
    deals: [
      {
        id: "meeting",
        a: "viewer",
        b: "lea",
        item: "a",
        title: "Rucksack",
        state: "Match bestätigt",
        bundle: [],
        changed: "2026-12-18T08:00:00Z",
        meet: {
          ok: true,
          place: "Fussballplatz in Alpnach",
          time: "2027-09-11T13:00:00Z",
        },
      },
    ],
  });
  await page.goto(base + "#/");
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("Rucksack");
  await expect(page.locator("#footer-links")).toBeHidden();
  await page.locator("footer").scrollIntoViewIfNeeded();
  await page.screenshot({ path: ".local/footer-check.png" });
  await page.getByRole("button", { name: "Hilfe & Infos" }).click();
  await expect(page.locator("#footer-links")).toBeVisible();
  await page.goto(base + "#/deal/meeting");
  const button = page.getByRole("button", { name: "In Kalender eintragen" });
  await expect(button).toBeVisible();
  await page.screenshot({ path: ".local/calendar-check.png" });
  const download = page.waitForEvent("download");
  await button.click();
  expect((await download).suggestedFilename()).toBe("Uebergabe.ics");
  await page.setViewportSize({ width: 1280, height: 860 });
  await expect(page.locator("#footer-links a").first()).toBeVisible();
});

test("Profil und einziges Angebot schliessen bündig ab", async ({ page }) => {
  await page.setViewportSize({ width: 1265, height: 940 });
  await fixture(page, {
    items: [item],
    reviews: [],
    people: [snapshot.people[0], { ...sample, town: "", total: 0 }],
  });
  const bottom = async (selector) =>
    page.locator(selector).evaluate((el) => el.getBoundingClientRect().bottom);
  expect(
    Math.abs(
      (await bottom(".member-identity")) - (await bottom(".member-offers")),
    ),
  ).toBeLessThan(1);
  await page
    .locator(".member-layout")
    .screenshot({ path: ".local/profile-aligned.png" });
});

test("Änderungswunsch lässt sich abbrechen und senden", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const deal = {
    id: "deal",
    v: 2,
    a: "viewer",
    b: "lea",
    state: "Vorschlag",
    item: "a",
    title: item.title,
    bundle: [],
    changed: "2026-12-18T09:00:00Z",
  };
  await fixture(page, { items: [item], deals: [deal] });
  await page.goto(base + "#/deal/deal");
  const open = page.getByText("Änderung erbitten", { exact: true });
  await open.click();
  await page.getByText("Abbrechen", { exact: true }).click();
  await open.click();
  await page.locator(".change-request textarea").fill("Bitte nur das Buch.");
  const request = page.waitForRequest(
    (r) => r.url().endsWith("/api") && r.postDataJSON().op === "change",
  );
  await page.getByText("Änderungswunsch senden").click();
  expect((await request).postDataJSON().p.reason).toBe("Bitte nur das Buch.");
  await fixture(page, {
    items: [item],
    deals: [
      { ...deal, state: "Änderung", change_reason: "Bitte nur das Buch." },
    ],
  });
  await page.goto(base + "#/deal/deal");
  await expect(page.locator(".reason-note")).toHaveText("Bitte nur das Buch.");
  await page.screenshot({ path: ".local/request-steps.png" });
});

test("Ein Chat pro Person und eigene Termine pro Tausch", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const changed = "2026-12-18T09:00:00Z";
  const a = {
    id: "one",
    a: "viewer",
    b: "lea",
    state: "Match bestätigt",
    item: "a",
    title: "Rucksack",
    bundle: ["b"],
    changed,
    v: 1,
    meet: {
      ok: true,
      place: "Fussballplatz Alpnach",
      time: "2026-12-22T11:00:00Z",
    },
  };
  const b = {
    ...a,
    id: "two",
    a: "lea",
    b: "viewer",
    item: "b",
    title: "Kamera",
    bundle: ["a"],
    meet: null,
  };
  const direct = {
    ...a,
    id: "third",
    state: "Rückfrage",
    item: null,
    title: "Direktchat",
    bundle: [],
    meet: null,
  };
  await fixture(page, {
    items: [
      item,
      { ...item, id: "b", title: "Kamera", owner: "viewer", pics: ["#3"] },
      { ...item, id: "c", title: "Buch" },
    ],
    deals: [a, b, direct],
    messages: [a, b, direct].map((d, i) => ({
      id: i + 1,
      deal: d.id,
      stamp: changed,
      body: ["Hallo!", "Wie wär’s in Alpnach?", "Abgemacht!"][i],
      author: i === 1 ? "viewer" : "lea",
    })),
  });
  await page.getByText("Chat öffnen").click();
  const select = page.locator(".deal-switch select");
  await expect(select.locator("option").first()).toHaveText("Normaler Chat");
  await expect(page.locator(".log p")).toHaveText([/Abgemacht!/]);
  await select.selectOption("one");
  await expect(page.locator(".log p")).toHaveText([/Hallo!/]);
  await expect(page.locator("aside")).toContainText("Fussballplatz");
  await expect(page.locator("aside .map-link")).toHaveAttribute(
    "href",
    /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Fussballplatz/,
  );
  await page
    .locator(".conversation")
    .screenshot({ path: ".local/chat-termin.png" });
  await select.selectOption("two");
  await expect(page.locator(".log p")).toHaveText([/Wie wär’s in Alpnach/]);
  await expect(page.locator(".log .my")).toHaveCSS(
    "background-color",
    "rgb(41, 41, 45)",
  );
  await expect(page.locator("aside")).toHaveCount(0);
  await page.getByText("Treffpunkt vorschlagen").click();
  await page.locator("[name=place]").fill("Bahnhof Luzern");
  await expect(page.locator(".map-link")).toHaveAttribute(
    "href",
    "https://www.google.com/maps/search/?api=1&query=Bahnhof%20Luzern",
  );
  await page
    .locator(".conversation")
    .screenshot({ path: ".local/chat-plan.png" });
  await page.goto(base + "#/chats");
  await expect(page.locator(".chat-row")).toHaveCount(1);
  await page.goto(base + "#/item/c");
  await page.getByText("Nachricht senden", { exact: true }).click();
  await expect(page.locator(".log p")).toHaveText([/Abgemacht!/]);
  await expect(page.locator(".swap-strip")).toContainText("Buch");
  await expect(page.locator(".handover")).toHaveCount(0);
});

test("Aktive Inserate stimmen mit dem Zähler überein, Abschlüsse bleiben in der Bilanz", async ({
  page,
}) => {
  const states = [
    "Verfügbar",
    "Getauscht",
    "Verschenkt",
    "Pausiert",
    "Reserviert",
    "Abgelaufen",
    "Gelöscht",
  ];
  const items = states.map((state, i) => ({
    ...item,
    owner: "viewer",
    id: String(i),
    title: "Artikel " + state,
    state,
  }));
  const deals = [false, true].map((gift, i) => ({
    id: "d" + i,
    state: "Abgeschlossen",
    a: "lea",
    b: "viewer",
    bundle: gift ? [] : ["b"],
    gift,
  }));
  await fixture(page, { items, deals });
  await page.goto(base + "#/profile");
  const active = page
    .locator(".metrics a")
    .filter({ hasText: "Aktive Inserate" });
  await expect(active.locator("strong")).toHaveText("1");
  await active.click();
  await expect(page.locator("#my-items + .grid article")).toHaveCount(1);
  await expect(page.locator("article:visible")).toHaveText([
    /Artikel Verfügbar/,
  ]);
  await expect(page.locator(".dash-body")).not.toContainText(
    /Artikel (Getauscht|Verschenkt|Abgelaufen|Gelöscht)/,
  );
  await expect(page.locator(".summary-card p")).toHaveText(
    "1 getauscht · 1 verschenkt",
  );
  await expect(page.locator(".balance")).toHaveText("2 Abschlüsse");
  await page.getByText("Pausierte Inserate (1)").click();
  await expect(page.getByText("Artikel Pausiert")).toBeVisible();
  await page.getByText("Reservierte Inserate (1)").click();
  await expect(page.getByText("Artikel Reserviert")).toBeVisible();
});

test("Die Bilanz zählt Pakete einmal und berücksichtigt beide Geschenkrichtungen", async ({
  page,
}) => {
  const swap = {
    state: "Abgeschlossen",
    a: "viewer",
    b: "lea",
    gift: false,
    bundle: ["a", "b"],
  };
  const gift = { ...swap, gift: true, bundle: [] };
  const deals = [
    ...Array.from({ length: 9 }, (_, i) => ({ ...swap, id: String(i) })),
    { ...gift, id: "given", a: "lea", b: "viewer" },
    { ...gift, id: "received" },
    { ...swap, id: "cancelled", state: "Storniert" },
  ];
  await fixture(page, { deals });
  await page.goto(base + "#/profile");
  await expect(
    page.locator(".dash-body small").filter({ hasText: "11 Abschlüsse" }),
  ).toHaveCount(1);
  await expect(page.locator(".summary-card p")).toHaveText(
    "9 getauscht · 1 verschenkt · 1 geschenkt bekommen",
  );
  await expect(page.locator(".activity-blocks .filled")).toHaveCount(11);
  await expect(page.locator(".balance")).toHaveText("11 Abschlüsse");
});

test("Alten Tausch ansehen und ohne neuen Chat zum Profil wechseln", async ({
  page,
}) => {
  const writes = [];
  page.on("request", (req) => {
    if (req.url().endsWith("/api") && req.postDataJSON()?.op !== "read")
      writes.push(req.postDataJSON()?.op);
  });
  await fixture(page, {
    items: [item],
    deals: [
      {
        id: "old",
        a: "viewer",
        b: "lea",
        item: "a",
        state: "Abgeschlossen",
        title: "Rucksack",
        changed: "2026-12-18T09:00:00Z",
        bundle: [],
      },
    ],
    messages: [
      {
        id: 1,
        deal: "old",
        stamp: "2026-12-18T09:00:00Z",
        body: "Bis morgen!",
        author: "lea",
      },
    ],
  });
  await page.getByText("Chat öffnen").click();
  const select = page.locator(".deal-switch select");
  await expect(select).toHaveValue("");
  await expect(page.locator(".log p")).toHaveCount(0);
  await select.selectOption("old");
  await expect(page.locator(".log p")).toHaveText([/Bis morgen!/]);
  await expect(page.locator(".compose")).toHaveCount(0);
  await select.selectOption("");
  await expect(page.locator(".compose")).toBeVisible();
  await expect(page.locator(".log p")).toHaveCount(0);
  await expect(page.locator("form select[name=stars]")).toHaveCount(0);
  expect(writes).toEqual([]);
});

test("Anthrazitfarbener Startbildschirm nur beim Öffnen der Website", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const splash = document.querySelector("#splash");
      for (const animation of splash.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = 1100;
      }
    });
  });
  await fixture(page);
  const splash = page.locator("#splash");
  await expect(page).toHaveTitle("Swaply · Marktplatz");
  await expect(page.locator(".brand")).toHaveText("Swaply");
  await expect(splash).toHaveText("Swaply");
  await expect(splash).toHaveCSS("background-color", "rgb(41, 41, 45)");
  await expect(splash).toHaveCSS("color", "rgb(255, 255, 255)");
  await page.screenshot({ path: ".local/start-mobile.png" });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({ path: ".local/start-desktop.png" });
  await splash.evaluate((el) =>
    el.getAnimations({ subtree: true }).forEach((a) => a.play()),
  );
  await expect(splash).toBeHidden();
  await page.goto(base + "#/profile");
  await expect(splash).toBeHidden();
});

test("Angebotsbilder mit Pfeilen ohne Scrollbalken", async ({ page }) => {
  await fixture(page, {
    items: [
      { ...item, pics: ["#0", "#3", "#4"] },
      { ...item, id: "single" },
    ],
  });
  await page.goto(base + "#/item/a");
  const gallery = page.locator(".gallery"),
    frame = page.locator(".gallery-frame");
  const next = frame.getByLabel("Nächstes Bild"),
    prev = frame.getByLabel("Vorheriges Bild");
  const current = () =>
    gallery.evaluate((el) =>
      Math.round((el.scrollLeft / el.clientWidth) * 100),
    );
  await expect(page.locator("#splash")).toBeHidden();
  for (const width of [1280, 390]) {
    await page.evaluate(() => document.activeElement.blur());
    await page.setViewportSize({ width, height: 844 });
    await expect(gallery).toHaveCSS("scrollbar-width", "none");
    await frame.screenshot({ path: ".local/gallery-" + width + ".png" });
    await next.click();
    await expect.poll(current).toBe(100);
    await prev.click();
    await expect.poll(current).toBe(0);
    await prev.click();
    await expect.poll(current).toBe(200);
    await next.press("ArrowRight");
    await expect.poll(current).toBe(0);
  }
  await gallery.locator("button").first().click();
  await expect(page.locator("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.goto(base + "#/item/single");
  await expect(gallery.locator("button")).toHaveCount(1);
  await expect(frame.locator(".gallery-arrow")).toHaveCount(0);
});

test("Anthrazit und Weiss auf der Projektseite und im Marktplatz", async ({
  page,
}) => {
  const ink = "rgb(41, 41, 45)";
  const white = "rgb(255, 255, 255)";
  await fixture(page, { items: [item] });
  await expect(page.locator(".member-identity")).toHaveCSS(
    "background-color",
    white,
  );
  await expect(page.locator(".member-identity h1")).toHaveCSS("color", ink);
  await page.goto(base + "#/");
  await expect(page.locator(".intro h1")).toHaveCSS("color", ink);
  await expect(page.locator(".intro .action")).toHaveCSS(
    "background-color",
    ink,
  );
  await expect(page.locator(".intro .action")).toHaveCSS("color", white);
  await expect(page.locator(".brand em")).toHaveCSS("background-color", ink);
  await expect(page.locator("body")).toHaveCSS("background-color", white);
  await page.locator("#splash").waitFor({ state: "hidden" });
  await page.screenshot({ path: ".local/swaply-anthrazit.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("nav .create i")).toHaveCSS(
    "background-color",
    ink,
  );
  await page.goto(base + "landingpage/index.html");
  for (const logo of ["header .logo", "footer .logo"]) {
    await expect(page.locator(logo)).toHaveCSS("background-color", ink);
  }
  await expect(page.locator(".end")).toHaveCSS("background-color", ink);
  await expect(page.locator(".end .cta")).toHaveCSS("color", ink);
  await expect(page.locator("body")).toHaveCSS("background-color", white);
});
