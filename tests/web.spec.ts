import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("mobile and desktop", async ({ page }) => {
  await page.goto("/");
  await expect(
    page
      .getByText("Today’s rediscovery", { exact: true })
      .or(page.getByText("Your reminder", { exact: true })),
  ).toBeVisible();
  for (const width of [1360, 390]) {
    await page.setViewportSize({ width, height: 915 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "/tmp/recall" + width + ".jpg" });
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(width);
    const v = (await new AxeBuilder({ page }).analyze()).violations;
    expect(v.map((x) => [x.id, x.nodes[0].html.slice(0, 100)])).toEqual([]);
  }
  await page.getByText("View recipe").click();
  await page.getByRole("checkbox").first().check();
  await page.getByText("Remind me later").click();
  await expect(page.getByText("Tomorrow")).toBeVisible();
});
test("CRUD and import", async ({ page }) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const key = "Test" + Date.now();
  await click("Save reel");
  await page
    .getByLabel("Instagram link")
    .fill("https://instagram.com/p/" + key);
  await page.getByLabel("Title", { exact: true }).fill(key);
  await click("Save to library");
  await click("Edit");
  await page.getByLabel("Collection", { exact: true }).fill("Testing");
  await click("Save changes");
  await click("Mark complete");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await click("Library");
  await page.getByLabel("Search library").fill(key);
  await page
    .getByRole("combobox", { name: "Status" })
    .selectOption("Completed");
  await page.getByText(key, { exact: true }).click();
  page.on("dialog", (d) => d.accept());
  await click("Delete");
  await expect(page.getByText(key, { exact: true })).toHaveCount(0);
  await click("Import");
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          saved_saved_media: [
            {
              string_map_data: {
                "Saved on": { href: "https://instagram.com/p/" + key },
              },
            },
          ],
        }),
      ),
    });
  await click("Import 1");
  await expect(page.getByText(/1 imported/)).toBeVisible();
  await click("Library");
  await page.getByLabel("Search library").fill(key);
  await page.getByText("Untitled reel", { exact: true }).first().click();
  await click("Delete");
  await expect(page.getByText("Deleted", { exact: true })).toBeVisible();
});
test("blocks cross-origin requests", async ({ request }) =>
  expect(
    (
      await request.post("/api/data", {
        headers: { Origin: "https://invalid.example" },
        data: { op: "list" },
      })
    ).status(),
  ).toBe(401));
