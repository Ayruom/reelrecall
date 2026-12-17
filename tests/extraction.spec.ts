import { test, expect } from "@playwright/test";
import sharp from "sharp";
test("reads an English recipe screenshot and stores reviewable details", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Save reel" }).click();
  await page
    .getByLabel("Instagram link")
    .fill("https://instagram.com/reel/OCR" + Date.now());
  await page.getByText("Read recipe from screenshots").click();
  const lines = [
    "Garlic Bread",
    "Ingredients:",
    "2 eggs",
    "1 tbsp butter",
    "Method:",
    "Beat eggs.",
    "Toast bread.",
  ];
  const image = await sharp(
    Buffer.from(
      '<svg width="900" height="580" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="white"/>' +
        lines
          .map(
            (l, i) =>
              '<text x="30" y="' +
              (60 + i * 75) +
              '" font-family="Arial" font-size="46">' +
              l +
              "</text>",
          )
          .join("") +
        "</svg>",
    ),
  )
    .png()
    .toBuffer();
  await page
    .getByLabel("Caption images")
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: image });
  await expect(page.getByLabel("Caption or notes")).toHaveValue(
    /Toast bread/i,
    { timeout: 25000 },
  );
  expect(
    await page
      .locator("dialog")
      .evaluate((n) => n.scrollWidth <= n.clientWidth),
  ).toBe(true);
  await page.getByRole("button", { name: "Save to library" }).click();
  await expect(
    page.getByRole("dialog").getByText("Garlic Bread", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("checkbox").first()).toBeVisible();
  await expect(page.locator("li").last()).toContainText("Toast bread");
});
