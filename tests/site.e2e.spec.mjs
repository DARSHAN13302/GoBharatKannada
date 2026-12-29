import { test, expect } from "@playwright/test";

const sampleVideos = {
  channelId: "UCbm61Ud8x5s-zqD_wPq0eyg",
  updatedAt: "2026-12-29T00:00:00.000Z",
  videos: [
    {
      id: "abcdefghijk",
      title: "ಹಂಪಿ – Hampi Heritage",
      published: "2026-12-28T00:00:00.000Z",
      url: "https://www.youtube.com/watch?v=abcdefghijk",
      thumbnail: "https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg"
    },
    {
      id: "lmnopqrstuv",
      title: "<img src=x onerror=alert(1)> History",
      published: "2026-12-27T00:00:00.000Z",
      url: "https://www.youtube.com/watch?v=lmnopqrstuv",
      thumbnail: "https://i.ytimg.com/vi/lmnopqrstuv/hqdefault.jpg"
    }
  ]
};

async function mockVideoFeed(page) {
  await page.route("**/data/videos.json", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(sampleVideos)
    })
  );
}

test("homepage loads with Kannada language and essential channel navigation", async ({ page }) => {
  await mockVideoFeed(page);
  await page.goto("/");
  await expect(page).toHaveTitle(/GoBharat Kannada/);
  await expect(page.locator("html")).toHaveAttribute("lang", "kn");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ENDLESS");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("DISCOVERY");
  await expect(page.locator(".hero-kannada")).toContainText("ಭಾರತದ ಪ್ರತಿಯೊಂದು ದಾರಿಯಲ್ಲೂ");
  if (await page.getByRole("button", { name: "Toggle navigation" }).isVisible()) {
    await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeHidden();
    await page.getByRole("button", { name: "Toggle navigation" }).click();
  }
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await expect(page.locator("#video-grid .video-card")).toHaveCount(2);
});

test("subscription, live and creator studio destinations are present", async ({ page }) => {
  await mockVideoFeed(page);
  await page.goto("/");
  await expect(page.locator('a[href*="sub_confirmation=1"]').first()).toHaveAttribute(
    "href",
    /youtube\.com\/@GoBharatKannada\?sub_confirmation=1/
  );
  await expect(page.locator('a[href="https://www.youtube.com/@GoBharatKannada/live"]').first()).toBeAttached();
  await expect(page.locator('a[href*="studio.youtube.com/channel/"]').first()).toBeAttached();
});

test("video search filters results and treats remote titles as plain text", async ({ page }) => {
  await mockVideoFeed(page);
  await page.goto("/");
  await expect(page.locator("#video-grid .video-card")).toHaveCount(2);
  await expect(page.locator("#video-grid img")).toHaveCount(2);
  await expect(page.locator("#video-grid img").first()).toHaveAttribute("src", /youtube\.com|ytimg\.com/);
  await expect(page.locator("#video-grid article").nth(1).locator("h3")).toHaveText("<img src=x onerror=alert(1)> History");
  await expect(page.locator("#video-grid article img")).toHaveCount(2);
  await expect(page.locator("#video-grid article").nth(1).locator("h3 img")).toHaveCount(0);

  await page.getByRole("searchbox").fill("Hampi");
  await expect(page.locator("#video-grid .video-card")).toHaveCount(1);
  await expect(page.locator("#video-grid .video-card h3")).toContainText("Hampi");
  await page.getByRole("searchbox").fill("no matching title");
  await expect(page.locator("#video-grid")).toBeHidden();
  await expect(page.locator("#empty-state")).toBeVisible();
});

test("mobile navigation opens, navigates and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockVideoFeed(page);
  await page.goto("/");
  const menu = page.getByRole("button", { name: "Toggle navigation" });
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await page.getByRole("navigation").getByRole("link", { name: /Videos/ }).click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL(/#videos$/);
});

test("mobile layout does not create horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockVideoFeed(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
