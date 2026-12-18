import { test, expect, webkit } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
const base = "http://127.0.0.1:5187";
const click = async (p, name) =>
  p.getByText(name, { exact: true }).first().click();
async function login(browser, name) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(base + "/#/login");
  await p.getByLabel("E-Mail").fill(name + "@demo.test");
  await p
    .getByLabel("Passwort", { exact: true })
    .fill(readFileSync(".local/5187.txt", "utf8"));
  await p.locator("form button.primary").click();
  await p.locator("article").first().waitFor();
  return p;
}
async function snap(p, name) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, 0);
  });
  await p.waitForTimeout(320);
  await p.screenshot({ path: "docs/screenshots/" + name + ".png" });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
}
test("Zwei schnelle Favoriten bleiben nach dem Neuladen erhalten", async ({
  browser,
}) => {
  const page = await login(browser, "sarah");
  const hearts = page.locator("article .heart");
  await expect(hearts.nth(1)).toBeVisible();
  await hearts.evaluateAll((buttons) => {
    buttons[0].click();
    buttons[1].click();
  });
  const saved = page.locator("article .heart.on");
  await expect(saved).toHaveCount(2);
  await expect(saved.first()).toHaveAttribute("aria-pressed", "true");
  await expect(saved.first().locator(".basic-heart")).toHaveCSS(
    "mask-image",
    /heart-filled\.png/,
  );
  await expect(
    page.locator("article .heart:not(.on) .basic-heart").first(),
  ).toHaveCSS("mask-image", /heart-outline\.png/);
  await saved.first().scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: ".local/herz.png" });
  await page.reload();
  await expect(saved).toHaveCount(2);
  await saved.evaluateAll((buttons) => {
    buttons[0].click();
    buttons[1].click();
  });
  await expect(saved).toHaveCount(0);
  await page.close();
});

test("Anleitung für Tausch und Geschenke", async ({ page }) => {
  await page.goto(base + "/#/help");
  await expect(
    page.getByRole("heading", { name: "So funktioniert’s" }),
  ).toBeVisible();
  await expect(page.locator(".guide li")).toHaveCount(5);
  await expect(page.locator(".guide")).toContainText("Tausch bestätigen");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: ".local/hilfe.png", fullPage: true });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: "Verschenken", exact: true }).click();
  await expect(page.locator(".guide")).toContainText("kein eigenes Inserat");
  await expect(page.locator(".guide")).toContainText(
    "Person auswählen und verschenken",
  );
  await expect(page.locator(".guide li")).toHaveCount(4);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: ".local/hilfe-mobil.png", fullPage: true });
});

test("Tausch und Schenkung", async ({ browser }) => {
  mkdirSync("docs/screenshots", { recursive: true });
  const l = await login(browser, "lukas"),
    e = await login(browser, "elena");
  await snap(l, "08-start");
  await expect(l.locator(".intro h1")).toHaveText("Tausch dichglücklich.");
  await expect(l.locator(".intro img")).toHaveJSProperty("naturalWidth", 1983);
  await l.locator(".discovery").evaluate((el) => el.scrollIntoView());
  await l.screenshot({ path: "docs/screenshots/01-feed.png" });
  await l.setViewportSize({ width: 1440, height: 900 });
  await snap(l, "06-desktop");
  await l.getByRole("link", { name: "Profil", exact: true }).click();
  await l.locator(".metrics").waitFor();
  await snap(l, "09-profil");
  await l.setViewportSize({ width: 390, height: 844 });
  await snap(l, "10-profil-mobil");
  await l.locator(".brand").click();
  await l.locator("article").first().waitFor();
  await l.setViewportSize({ width: 390, height: 844 });
  await l.locator(".intro .action").click();
  await l.locator(".cats").getByText("Gratis", { exact: true }).click();
  await expect(l.locator(".cats .active")).toHaveText("Gratis");
  await l.locator(".cats").getByText("Alle", { exact: true }).click();
  await expect(l.getByLabel("Suche")).toBeInViewport();
  await l.getByLabel("Suche").fill("Wanderrucksack");
  await expect(l.locator("article")).toHaveCount(1);
  await click(l, "Camping-Rucksack 45 l");
  await snap(l, "02-rucksack");
  await click(l, "Tausch anfragen");
  await click(l, "Anfrage senden");
  await expect(l.locator("h1")).toHaveText("Tauschanfrage");
  await l.screenshot({ path: ".local/request-steps.png" });
  await expect(e.locator(".bell sup")).toHaveText("1");
  await expect(e.locator(".nav-chats sup")).toHaveCount(0);
  await e.locator(".nav-chats").click();
  await expect(e.locator("h1")).toHaveText("Chats");
  await expect(e.locator("main .person")).toHaveCount(0);
  await expect(e.locator("main")).not.toContainText(
    /Postfach|Erhalten|Gesendet/,
  );
  await e.getByRole("link", { name: "Postfach", exact: true }).click();
  await expect(e.locator("h1")).toHaveText("Postfach");
  await expect(e.locator("main")).not.toContainText(
    /Hinweise|Gesendet|Erhalten/,
  );
  await expect(e.locator(".mail")).toContainText("Tauschanfrage von Lukas");
  await e.screenshot({ path: ".local/postfach.png" });
  await click(e, "Camping-Rucksack 45 l");
  for (const t of [
    "Holzspielzeug",
    "Der kleine Wal",
    "Fuchs im Herbst",
    "Bär im Wald",
  ])
    await click(e, t);
  await snap(e, "03-auswahl");
  await click(e, "Verbindlichen Vorschlag senden");
  await expect(l.locator("h1")).toHaveText("Tauschvorschlag");
  await click(l, "Änderung erbitten");
  const reason =
    "Könntest du bitte nur die Bücher und das Holzspielzeug auswählen?";
  await l.locator(".change-request textarea").fill(reason);
  await click(l, "Änderungswunsch senden");
  await expect(e.locator("h1")).toHaveText("Änderungswunsch von Lukas");
  await expect(e.locator(".revision-message .reason-note")).toHaveText(reason);
  await expect(e.locator(".choices")).toHaveCount(0);
  await e.locator(".bell").click();
  await expect(e.locator(".mail .reason-note")).toHaveText(reason);
  await click(e, reason);
  await e.reload();
  await expect(e.locator(".revision-message .reason-note")).toHaveText(reason);
  await e.locator(".trade").screenshot({ path: ".local/revision.png" });
  await click(e, "Vorschlag anpassen");
  await expect(e.locator(".choices .checked")).toHaveCount(0);
  await expect(e.locator(".revision-message .reason-note")).toHaveText(reason);
  for (const t of [
    "Holzspielzeug",
    "Der kleine Wal",
    "Fuchs im Herbst",
    "Bär im Wald",
  ])
    await click(e, t);
  await click(e, "Neuen Vorschlag senden");
  await expect(l.locator("h1")).toHaveText("Tauschvorschlag");
  await snap(l, "04-bestaetigen");
  await l.setViewportSize({ width: 1440, height: 900 });
  await snap(l, "07-tausch");
  await l.setViewportSize({ width: 390, height: 844 });
  await click(l, "Tausch bestätigen");
  await expect(e.locator("h1")).toHaveText("Match bestätigt");
  async function msg(p, t) {
    await p.getByLabel("Nachricht", { exact: true }).fill(t);
    await p.getByLabel("Senden", { exact: true }).click();
  }
  await msg(e, "Passt dir Samstag um 10 Uhr auf dem Wochenmarkt in Luzern?");
  await l.locator(".log p").first().waitFor();
  await msg(l, "Ja, ich bringe das Holzspielzeug und die drei Bücher mit.");
  await click(e, "Treffpunkt vorschlagen");
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + ((6 - date.getUTCDay() + 7) % 7 || 7));
  await e.locator("[name=place]").fill("Wochenmarkt in Luzern");
  await e
    .locator("[name=time]")
    .fill(date.toISOString().slice(0, 10) + "T10:00");
  await click(e, "Termin vorschlagen");
  await click(l, "Termin bestätigen");
  await l.getByText("Termin bestätigt").waitFor();
  await snap(l, "05-match-chat");
  await l.setViewportSize({ width: 1440, height: 900 });
  await l.locator(".compose input").focus();
  await expect(l.locator("nav")).toBeVisible();
  await snap(l, "11-chat-desktop");
  await l.setViewportSize({ width: 390, height: 844 });
  await click(l, "Bestätige die Übergabe");
  await expect(e.locator("h1")).toHaveText("Übergabe ausstehend");
  await click(e, "Bestätige die Übergabe");
  await click(l, "Bewerten");
  await expect(l.getByText("Bewerten")).toHaveCount(0);
  const m = await login(browser, "mia"),
    s = await login(browser, "sarah");
  await expect(m.getByRole("alert")).toContainText("Dein Konto ist inaktiv");
  await expect(m.locator(".bell sup")).toHaveCount(0);
  await m.screenshot({ path: ".local/warnung.png" });
  await m.getByRole("button", { name: "Konto behalten" }).click();
  await expect(m.getByRole("alert")).toHaveCount(0);
  await m.reload();
  await m.locator("article").first().waitFor();
  await expect(m.getByRole("alert")).toHaveCount(0);
  await click(m, "Babykleider-Paket Grösse 56–68");
  await click(m, "Nachricht senden");
  await m.locator("textarea").fill("Noch da?");
  await click(m, "Senden");
  await expect(m.locator(".log")).toContainText("Noch da?");
  await m.goto(base + "/#/");
  await click(m, "Babykleider-Paket Grösse 56–68");
  await click(m, "Gratis anfragen");
  await click(m, "Anfrage senden");
  await s.locator(".bell").click();
  await click(s, "Babykleider-Paket Grösse 56–68");
  await click(s, "Person auswählen und verschenken");
  await expect(s.locator(".log")).toContainText("Noch da?");
  await s.getByLabel("Nachricht", { exact: true }).fill("Ja, gerne!");
  await s.getByLabel("Senden", { exact: true }).click();
  await expect(m.locator(".log")).toContainText("Ja, gerne!");
  await expect(m.locator(".log")).toContainText("Noch da?");
  await click(m, "Bestätige die Übergabe");
  await expect(s.locator("h1")).toHaveText("Übergabe ausstehend");
  await click(s, "Bestätige die Übergabe");
  await expect(m.locator("h1")).toHaveText("Abgeschlossen");
  const chat = "Babykleider-Paket Grösse 56–68";
  await m.goto(base + "/#/chats");
  await m.getByRole("button", { name: "Chat löschen – " + chat }).click();
  await expect(m.getByText(chat)).toHaveCount(0);
  await m.reload();
  await expect(m.locator("h1")).toHaveText("Chats");
  await expect(m.getByText(chat)).toHaveCount(0);
  await s.goto(base + "/#/chats");
  await expect(s.getByText(chat)).toBeVisible();
});
for (const engine of ["chromium", "webkit"])
  test(engine + " Gast", async ({ browser }) => {
    const b = engine === "webkit" ? await webkit.launch() : browser;
    for (const [width, height] of [
      [360, 800],
      [390, 844],
      [768, 1024],
      [1280, 631],
      [1440, 900],
    ]) {
      const p = await b.newPage({ viewport: { width, height } });
      await p.goto(base);
      await p.locator("article").first().waitFor();
      await expect(p.locator(".intro h1")).toBeInViewport();
      await expect(p.locator(".intro .action")).toBeInViewport();
      await expect(p.locator(".discovery")).not.toBeInViewport();
      await p.locator("#splash").waitFor({ state: "hidden" });
      await p.screenshot({ path: ".local/full-" + engine + width + ".png" });
      await p.locator(".intro .action").click();
      await expect(p.getByLabel("Suche")).toBeInViewport();
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const badge = p.locator(".card-photo .tag").first();
      const frame = p.locator(".card-photo").first();
      const tagBox = await badge.boundingBox(),
        photoBox = await frame.boundingBox();
      expect(tagBox.height).toBeLessThan(photoBox.height / 2);
      expect(tagBox.y).toBeGreaterThan(photoBox.y + photoBox.height / 2);
      await p.locator("article a").first().click();
      await p.reload();
      await p.locator(".detail .primary").click();
      await expect(p.locator("h1")).toHaveText("Anmelden");
      await p.close();
    }
    if (b !== browser) await b.close();
  });
test("Eigenes Inserat und private Rückfrage", async ({ browser }) => {
  const l = await login(browser, "lukas"),
    s = await login(browser, "sarah");
  await l.getByRole("link", { name: "Einstellen", exact: true }).click();
  await l.locator("input[type=file]").setInputFiles("public/angebote.png");
  await expect(l.locator(".thumb img")).toHaveAttribute(
    "src",
    /^data:image\/webp/,
  );
  const town = l.getByRole("combobox", { name: "Ort", exact: true });
  await l.screenshot({ path: ".local/titelbild.png" });
  await town.evaluate((input) => input.scrollIntoView({ block: "center" }));
  await town.fill("zuer");
  await expect(l.getByRole("option", { name: "8001 Zürich" })).toBeVisible();
  await l.screenshot({ path: ".local/ortsbild.png" });
  await town.fill("8001");
  await town.press("ArrowDown");
  await town.press("Enter");
  await expect(town).toHaveValue("8001 Zürich");
  await l.getByLabel("Titel", { exact: true }).fill("Testartikel");
  await l.getByLabel("Beschreibung").fill("Ein Artikel für den Test");
  await click(l, "Vorschau");
  await expect(l.locator("section img.photo")).toHaveAttribute(
    "src",
    /^data:image\/webp/,
  );
  await expect(l.locator("section")).toContainText("8001 Zürich");
  await click(l, "Veröffentlichen");
  await expect(l.locator("h1")).toHaveText("Testartikel");
  await click(s, "Testartikel");
  await click(s, "Nachricht senden");
  await s.locator("textarea").fill("Wie gross?");
  await click(s, "Senden");
  await expect(s.locator("h1")).toHaveText("Normaler Chat");
  await expect(l.locator(".nav-chats sup")).toHaveText("1");
  await l.getByRole("navigation").getByRole("link", { name: "Chats" }).click();
  await expect(l.locator("h1")).toHaveText("Chats");
  await l.screenshot({ path: ".local/chats.png" });
  await click(l, "Testartikel");
  await l.getByLabel("Nachricht", { exact: true }).fill("Zehn cm");
  await l.getByLabel("Senden", { exact: true }).click();
  await expect(s.locator(".log")).toContainText("Zehn cm");
  for (const p of [s, l]) {
    const own = await p.locator(".log p.my").boundingBox(),
      other = await p.locator(".log p:not(.my)").boundingBox();
    expect(own.x).toBeGreaterThan(other.x);
    expect(own.x + own.width).toBeGreaterThan(other.x + other.width);
  }
  await s.screenshot({ path: ".local/chatbild.png" });
  await l.goto(base + "/#/chats");
  const row = l.locator(".chat-row").filter({ hasText: "Testartikel" });
  await expect(row).toBeVisible();
  const session = await l.context().newCDPSession(l);
  const box = await row.boundingBox();
  for (const [type, offset] of [
    ["touchStart", 0],
    ["touchMove", 45],
    ["touchMove", 110],
    ["touchEnd", 110],
  ]) {
    await session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd"
          ? []
          : [{ x: box.x + box.width - 60 - offset, y: box.y + 30 }],
    });
  }
  await expect(row).toHaveCount(0);
  await expect(l.locator("h1")).toHaveText("Chats");
  await s.getByLabel("Nachricht", { exact: true }).fill("Danke!");
  await s.getByLabel("Senden", { exact: true }).click();
  await expect(row).toBeVisible();
  await row.locator("a").click();
  await expect(l.locator(".log")).toContainText("Danke!");
  await expect(l.locator(".log")).not.toContainText("Zehn cm");
  await click(l, "Profil");
  await click(l, "Testartikel");
  await click(l, "Pausieren");
  await click(l, "Veröffentlichen");
  await click(l, "Löschen");
  await expect(l.locator("h1")).toHaveText("Lukas");
  await s.reload();
  await expect(s.locator(".log")).toContainText("Zehn cm");
});
test("Direktchat vom Profil bleibt beim erneuten Öffnen erhalten", async ({
  browser,
}) => {
  const l = await login(browser, "sarah"),
    e = await login(browser, "elena");
  const reader = await e.request.post(base + "/api", {
    headers: { origin: base },
    data: { op: "read", p: {} },
  });
  const { me, items } = await reader.json();
  const profile = base + "/#/user/" + me;
  await l.goto(profile);
  await click(l, "Nachricht schreiben");
  await l.locator(".direct-form textarea").fill("Hoi Elena!");
  await l.screenshot({ path: ".local/direct-form.png" });
  await click(l, "Senden");
  await expect(l.locator(".log")).toContainText("Hoi Elena!");
  const url = l.url();
  await e.goto(base + "/#/chats");
  await e
    .locator(".chat-row")
    .filter({ hasText: "Direktchat" })
    .locator("a")
    .click();
  await expect(e.locator(".log")).toContainText("Hoi Elena!");
  await e.getByLabel("Nachricht", { exact: true }).fill("Hoi Sarah!");
  await e.getByLabel("Senden", { exact: true }).click();
  await expect(l.locator(".log")).toContainText("Hoi Sarah!");
  await l.goto(profile);
  await click(l, "Chat öffnen");
  await expect(l).toHaveURL(url);
  await expect(l.locator(".log p")).toHaveCount(2);
  const offers = items
    .filter((t) => t.owner === me && t.state === "Verfügbar")
    .slice(0, 2);
  expect(offers).toHaveLength(2);
  for (const offer of offers) {
    await l.goto(base + "/#/item/" + offer.id);
    await click(l, "Nachricht senden");
    await expect(l.locator(".log")).toContainText("Hoi Sarah!");
    await l
      .getByLabel("Nachricht", { exact: true })
      .fill("Frage zu " + offer.title);
    await l.getByLabel("Senden", { exact: true }).click();
    await expect(l.locator(".log")).toContainText("Frage zu " + offer.title);
  }
  for (const page of [l, e]) {
    await page.goto(base + "/#/chats");
    const row = page
      .locator(".chat-row")
      .filter({ hasText: page === l ? "Elena" : "Sarah" });
    await expect(row).toHaveCount(1);
    await row.locator("a").click();
    await expect(page.locator(".log p")).toHaveCount(4);
  }
});
