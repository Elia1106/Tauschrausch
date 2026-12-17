import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const base = "http://127.0.0.1:5187";
test("Gast, Passwort, Anmeldung, Sitzung, Merkliste, privater Entwurf", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(base);
  await page.getByLabel("Suche").fill("Kopfhörer");
  await page.getByText("Filter", { exact: true }).click();
  await page.getByLabel("Angebotsart").selectOption({ label: "Tauschen" });
  await page.getByLabel("Ort oder PLZ").fill("Hor");
  await page.getByRole("option", { name: "6048 Horw" }).click();
  await page.getByLabel("Umkreis").selectOption({ label: "5" });
  await page.locator("article a").first().click();
  await page.getByText("Tausch anfragen").click();
  const password = readFileSync(".local/5187.txt", "utf8");
  for (const weak of ["Ab1", "aaaaaaaaaaaaaa"]) {
    const code = await page.evaluate(
      async (pw) =>
        (
          await fetch("/api", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              op: "signup",
              p: {
                email: "nora@demo.test",
                password: pw,
                name: "Nora",
                terms: true,
              },
            }),
          })
        ).status,
      weak,
    );
    expect(code).toBe(400);
  }
  await page.getByText("Registrieren", { exact: true }).click();
  await page.getByLabel("Anzeigename").fill("Nora");
  await page.getByLabel("E-Mail").fill("nora@demo.test");
  await page.getByLabel("Passwort", { exact: true }).fill(password);
  await page.getByLabel("Passwort bestätigen").fill(password);
  await page.getByRole("checkbox").check();
  await page.locator("form button.primary").click();
  await expect(page.locator("h1")).toHaveText("Kopfhörer");
  await page.getByLabel("Merken", { exact: true }).click();
  await page.getByLabel("Entfernen", { exact: true }).waitFor();
  await page.reload();
  await page.getByLabel("Entfernen", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Einstellen", exact: true }).click();
  await page.getByLabel("Titel", { exact: true }).fill("Notizbuch");
  await page.getByText("Entwurf speichern").click();
  await page.getByText("Entwurf fortsetzen").click();
  await expect(page.getByLabel("Titel", { exact: true })).toHaveValue(
    "Notizbuch",
  );
  await page.getByText("Profil", { exact: true }).click();
  await page.getByText("Verwerfen", { exact: true }).click();
  await expect(page.getByText("Entwurf fortsetzen")).toHaveCount(0);
  await page.getByText("Profil bearbeiten", { exact: true }).click();
  const town = page.getByRole("combobox", { name: "Ort", exact: true });
  await town.fill("Genè");
  await page.getByRole("option", { name: "1201 Genève", exact: true }).click();
  await page.getByRole("button", { name: "Speichern", exact: true }).click();
  await expect(page.getByText(/1201 Genève ·/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/1201 Genève ·/)).toBeVisible();
  await page.getByText("Abmelden", { exact: true }).click();
  await page.getByRole("link", { name: "Anmelden", exact: true }).waitFor();
  await page.getByText("Merkliste", { exact: true }).click();
  await expect(page.locator("h1")).toHaveText("Anmelden");
});
