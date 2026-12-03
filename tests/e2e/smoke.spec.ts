import { expect, test } from "@playwright/test";

test("landing, offline, and auth routes render in mobile viewport", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("E-Canteen")).toBeVisible();
  await expect(page.getByRole("button", { name: /Pasang ke Layar Utama/i })).toBeVisible();

  await page.goto("/masuk");
  await expect(page.getByRole("heading", { name: "Masuk" })).toBeVisible();

  await page.goto("/daftar");
  await expect(page.getByRole("heading", { name: "Registrasi" })).toBeVisible();

  await page.goto("/offline");
  await expect(page.getByText("Kamu sedang offline")).toBeVisible();
});
