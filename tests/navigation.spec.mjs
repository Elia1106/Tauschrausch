import { test, expect, webkit } from "@playwright/test";
const base = "http://127.0.0.1:5187/";
const back = (page) =>
  page.getByRole("button", { name: "Zurück", exact: true }).first().click();

for (const engine of ["Chromium", "WebKit"]) {
  test(
    engine + " · Zurück überspringt Zwischenstände und behält die Suche",
    async ({ browser }) => {
      const b = engine === "WebKit" ? await webkit.launch() : browser;
      const page = await b.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
      try {
        await page.goto(base);
        await page.locator(".intro .action").click();
        await page.getByLabel("Suche").fill("Wanderrucksack");
        await page
          .getByText("Camping-Rucksack 45 l", { exact: true })
          .first()
          .click();
        await expect(page).toHaveURL(/#\/item\//);
        const item = page.url();
        await page.goto(item + "?ansicht=1");
        await page.goto(item + "?ansicht=2");
        await expect(page).toHaveURL(/ansicht=2/);
        await back(page);
        await expect(page.getByLabel("Suche")).toHaveValue("Wanderrucksack");
        await expect(page.locator("article")).toHaveCount(1);
      } finally {
        await page.close();
        if (b !== browser) await b.close();
      }
    },
  );
}
test("Zurück folgt den Seiten und bleibt bei Direkteinstieg in Swaply", async ({
  page,
}) => {
  await page.goto(base + "#/help");
  await page.locator('.desktop-links a[href="#/safety"]').click();
  await page.goto(base + "#/safety?tab=1");
  await back(page);
  await expect(page).toHaveURL(/#\/help$/);
  await back(page);
  await expect(page.locator(".intro")).toBeVisible();
});
test("Der Browser-Zurück-Pfeil bleibt unabhängig nutzbar", async ({ page }) => {
  await page.goto(base);
  await page.locator('.desktop-links a[href="#/help"]').click();
  await page.locator('.desktop-links a[href="#/safety"]').click();
  await page.goBack();
  await expect(page).toHaveURL(/#\/help$/);
  await back(page);
  await expect(page.locator(".intro")).toBeVisible();
});
