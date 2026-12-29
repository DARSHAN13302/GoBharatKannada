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

async function mockCommonsGallery(page) {
  let nextId = 9000;
  await page.route("**/w/api.php**", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("list") === "categorymembers") {
      const id = nextId++;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          query: {
            categorymembers: [
              { pageid: id, ns: 6, title: "File:Temple Photo " + id + ".jpg" }
            ]
          }
        })
      });
      return;
    }
    const titles = (url.searchParams.get("titles") || "").split("|").filter(Boolean);
    const pages = {};
    titles.forEach((title) => {
      const match = title.match(/Temple Photo (\d+)/);
      const id = match ? Number(match[1]) : nextId++;
      pages[String(id)] = {
        pageid: id,
        ns: 6,
        title,
        imageinfo: [{
          url: "https://upload.wikimedia.org/wikipedia/commons/test/temple-" + id + ".jpg",
          thumburl: "https://upload.wikimedia.org/wikipedia/commons/test/temple-" + id + ".jpg",
          width: 2400,
          height: 1600,
          descriptionurl: "https://commons.wikimedia.org/wiki/File:Temple_Photo_" + id + ".jpg",
          extmetadata: {
            ImageDescription: { value: "A photographed temple in India" },
            Artist: { value: "Test Photographer" },
            Categories: { value: "Quality images of temples in India" },
            LicenseShortName: { value: "CC BY-SA 4.0" },
            LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0" }
          }
        }]
      };
    });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ query: { pages } })
    });
  });
  await page.route("https://upload.wikimedia.org/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#777"/></svg>'
    })
  );
}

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
  await expect(page.getByRole("navigation").getByRole("link", { name: "Live" })).toHaveAttribute("href", "#live");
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

  await page.locator("#video-search").fill("Hampi");
  await expect(page.locator("#video-grid .video-card")).toHaveCount(1);
  await expect(page.locator("#video-grid .video-card h3")).toContainText("Hampi");
  await page.locator("#video-search").fill("no matching title");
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
  await page.getByRole("navigation").getByRole("link", { name: "Live" }).click();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL(/#live$/);
});

test("mobile layout does not create horizontal page overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockVideoFeed(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});


test("temple gallery loads separate images and opens attribution plus an HD source", async ({ page }) => {
  await mockCommonsGallery(page);
  await mockVideoFeed(page);
  await page.goto("/");
  const gallery = page.locator("#temple-gallery-grid");
  await expect.poll(() => gallery.locator(".temple-tile").count()).toBeGreaterThan(0);
  const firstTile = gallery.locator(".temple-tile").first();
  await expect(firstTile.locator("img")).toHaveCount(1);
  await firstTile.click();
  await expect(page.locator("#temple-lightbox")).toHaveAttribute("open", "");
  await expect(page.locator("#temple-lightbox-artist")).toContainText("Test Photographer");
  await expect(page.locator("#temple-lightbox-license")).toContainText("CC BY-SA 4.0");
  await expect(page.locator("#temple-lightbox-original")).toHaveAttribute("href", /upload\.wikimedia\.org/);
  await page.locator("#temple-lightbox-close").click();
  await expect(page.locator("#temple-lightbox")).not.toHaveAttribute("open", "");
});


test("navigation, contact section and social destinations are accurate", async ({ page }) => {
  await mockVideoFeed(page);
  await page.goto("/");
  await expect(page.locator("#destinations")).toHaveCount(0);
  await expect(page.locator("#vedas")).toBeAttached();
  await expect(page.locator("#contact")).toBeAttached();
  await expect(page.locator(".channel-avatar")).toHaveAttribute("src", /darshan-user-channel-avatar/);
  await expect(page.locator(".channel-cover img")).toHaveCount(0);
  await expect(page.locator(".social-card-active")).toHaveCount(6);
  await expect(page.locator(".social-card-pending")).toHaveCount(0);
  await expect(page.locator(".social-card .social-icon svg")).toHaveCount(6);
  await expect(page.locator(".social-card .social-icon svg").first()).toBeVisible();
  await expect(page.locator('.social-card-active[href*="youtube.com/@GoBharatKannada"]')).toBeAttached();
  await expect(page.locator('.social-card-active[href*="github.com/DARSHAN13302/GoBharatKannada"]')).toBeAttached();
  await expect(page.locator('.social-card-active[href="https://www.facebook.com/darshans0123"]')).toBeAttached();
  await expect(page.locator('.social-card-active[href="https://www.instagram.com/darshans0123/"]')).toBeAttached();
  await expect(page.locator('.social-card-active[href="https://x.com/DarshanPes13302"]')).toBeAttached();
  await expect(page.locator('.social-card-active[href="https://www.linkedin.com/in/darshan-ss-dss/"]')).toBeAttached();
  const firstVeda = page.locator(".veda-card").first();
  await expect(firstVeda.locator("summary")).toContainText("Rigveda");
  await firstVeda.locator("summary").click();
  await expect(firstVeda).toHaveAttribute("open", "");
  await expect(firstVeda.locator(".veda-card-detail")).toContainText("collection of hymns");
  await firstVeda.locator("summary").click();
  await expect(firstVeda).not.toHaveAttribute("open", "");
});


test("desktop header navigation is keyboard operable", async ({ page }) => {
  await mockVideoFeed(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.locator(".brand").first().focus();
  await page.keyboard.press("Tab");
  await expect(page.locator('#primary-nav a[href="#home"]')).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator('#primary-nav a[href="#temples"]')).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator('#primary-nav a[href="#vedas"]')).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator('#primary-nav a[href="#videos"]')).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#videos$/);
});
