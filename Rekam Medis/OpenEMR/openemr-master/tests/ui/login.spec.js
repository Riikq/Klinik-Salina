const { test, expect } = require("@playwright/test");

test("Pengujian Tampilan Halaman Login OpenEMR", async ({ page }) => {
  await page.goto(
    "http://localhost/openemr/interface/login/login.php?site=default",
  );
  await expect(page.locator("#authUser")).toBeVisible();
  await expect(page.locator("#clearPass")).toBeVisible();
  await page.fill("#authUser", "admin");
  await page.fill("#clearPass", "pass");
  await page.click("#login-button");
  await expect(page).toHaveURL(/main_screen\.php/);
});
