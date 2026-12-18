import { test, expect, webkit } from "@playwright/test";
import { readFileSync } from "node:fs";
const base = "http://127.0.0.1:5187";
async function editor(page) {
  await page.goto(base + "/#/login");
  await page.getByLabel("E-Mail").fill("lukas@demo.test");
  await page
    .getByLabel("Passwort", { exact: true })
    .fill(readFileSync(".local/5187.txt", "utf8"));
  await page.locator("form button.primary").click();
  await page.getByRole("link", { name: "Einstellen", exact: true }).click();
  return page.locator("input[type=file]");
}

for (const engine of ["Chromium", "WebKit"]) {
  test(
    engine + " · Fotovorschau, Ausrichtung, GPS und sechs Bilder",
    async ({ browser }) => {
      test.setTimeout(100000);
      const b = engine === "WebKit" ? await webkit.launch() : browser;
      const page = await b.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
      try {
        const file = await editor(page);
        // All fixtures have synthetic GPS data, red left / blue right, rotated 90 degrees.
        const jpeg = readFileSync("tests/fixtures/rotated.jpg");
        const heic = readFileSync("tests/fixtures/rotated.heic");
        const images = [];
        let release;
        const waiting = new Promise((r) => {
          release = r;
        });
        await page.route("**/api", async (route) => {
          const { op, p } = route.request().postDataJSON();
          if (op === "upload") {
            images.push(p.data);
            if (images.length === 1) await waiting;
          }
          await route.continue();
        });
        await file.setInputFiles([
          { name: "phone.HEIC", mimeType: "", buffer: heic },
          { name: "image.jpeg", mimeType: "image/jpeg", buffer: jpeg },
          {
            name: "rotated.png",
            mimeType: "image/png",
            buffer: readFileSync("tests/fixtures/rotated.png"),
          },
          {
            name: "rotated.webp",
            mimeType: "image/webp",
            buffer: readFileSync("tests/fixtures/rotated.webp"),
          },
        ]);
        await expect(page.getByRole("progressbar")).toBeVisible();
        await expect(page.getByAltText("Fotovorschau")).toBeVisible({
          timeout: 20000,
        });
        await expect.poll(() => images.length).toBe(1);
        await expect(
          page.getByRole("button", { name: "Vorschau" }),
        ).toBeDisabled();
        await expect(page.getByRole("progressbar")).toHaveAttribute(
          "value",
          /^(6\d|[78]\d|9[0-8])$/,
        );
        release();
        await expect(page.locator(".thumb img")).toHaveCount(4, {
          timeout: 20000,
        });
        for (const value of images) {
          expect(value).toMatch(/^data:image\/webp;base64,/);
          const data = Buffer.from(value.split(",")[1], "base64");
          expect(data.length).toBeLessThanOrEqual(2_000_000);
          expect(data.includes("EXIF")).toBe(false);
          expect(data.includes("XMP ")).toBe(false);
          const result = await page.evaluate(async (src) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            const c = document.createElement("canvas");
            c.height = 320;
            const ctx = c.getContext("2d");
            ctx.drawImage(image, 0, 0);
            return [
              image.width,
              image.height,
              ctx.getImageData(32, 30, 1, 1).data[0] > 200,
              ctx.getImageData(32, 287, 1, 1).data[2] > 200,
            ];
          }, value);
          expect(result).toEqual([160, 320, true, true]);
        }
        const webp = Buffer.from(images[0].split(",")[1], "base64");
        await file.setInputFiles([
          {
            name: "bad.jpg",
            mimeType: "image/jpeg",
            buffer: Buffer.from("bad"),
          },
          { name: "copy.webp", mimeType: "image/webp", buffer: webp },
        ]);
        await expect(page.locator(".thumb img")).toHaveCount(5);
        await expect(page.locator("button.error")).toContainText("HEIC");
        await file.setInputFiles(Array(2).fill("tests/fixtures/rotated.jpg"));
        await expect(page.locator("button.error")).toContainText(
          "Maximal sechs",
        );
        await file.setInputFiles("tests/fixtures/rotated.jpg");
        await expect(page.locator(".thumb img")).toHaveCount(6, {
          timeout: 15000,
        });
        await expect(file).toBeDisabled();
        expect(images).toHaveLength(6);
        await page.getByText("Nach vorn", { exact: true }).last().click();
        await page
          .locator(".thumb button")
          .and(page.getByRole("button", { name: /Bild .* entfernen/ }))
          .first()
          .click();
        await expect(file).toBeEnabled();
      } finally {
        await page.close();
        if (b !== browser) await b.close();
      }
    },
  );
}
test("25 MB inklusive, 2560 px, PNG und WebP ohne native Kodierung", async ({
  page,
}) => {
  await page.goto(base);
  const result = await page.evaluate(async () => {
    const { preparePhoto } = await import("/src/photo.ts");
    const c = document.createElement("canvas");
    c.width = 3840;
    c.height = 2160;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#226677";
    ctx.fillRect(1, 1, 3500, 2100);
    const png = await new Promise((resolve) => c.toBlob(resolve, "image/png"));
    const max = new File(
      [png, new Uint8Array(25_000_000 - png.size)],
      "gross.png",
      { type: "image/png" },
    );
    const error = await preparePhoto(
      new File([max, "x"], "zu-gross.png"),
      () => {},
    ).catch((err) => err.message);
    const native = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function () {
      return native.call(this, "image/png");
    };
    const { blob } = await preparePhoto(max, () => {});
    const img = await createImageBitmap(blob);
    return {
      error,
      size: blob.size,
      type: blob.type,
      width: img.width,
      height: img.height,
    };
  });
  expect(result).toMatchObject({
    width: 2560,
    height: 1440,
    type: "image/webp",
    error: expect.stringContaining("25 MB"),
  });
  expect(result.size).toBeLessThanOrEqual(2_000_000);
});

test("Fotokacheln, Mehrfachauswahl und Titelbild per Drag & Drop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await editor(page);
  await expect(page.locator(".photo-add")).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  await page
    .locator("section")
    .first()
    .screenshot({ path: ".local/galerie-desktop.png" });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: ".local/galerie-mobil.png" });
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Titelbild auswählen" }).click();
  await (
    await chooser
  ).setFiles(["public/angebote.png", "public/icon-192.png"]);
  const pics = page.locator(".thumb img");
  await expect(pics).toHaveCount(2, { timeout: 20000 });
  await expect(page.locator(".photo-add")).toHaveCount(4);
  const second = await pics.nth(1).getAttribute("src");
  await page.screenshot({ path: ".local/galerie-fotos.png" });
  await page.setViewportSize({ width: 1200, height: 900 });
  const slots = page.locator(".thumb");
  await slots.nth(1).dragTo(slots.first());
  await expect(pics.first()).toHaveAttribute("src", second);
});
