import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const html = read("index.html");
const css = read("assets/styles.css");
const app = read("assets/app.js");
const templeGallery = read("assets/temple-gallery.js");
const videoUpdater = read("scripts/update-videos.mjs");
const tinyfishAudit = read("scripts/tinyfish-audit.mjs");
const tinyfishWorkflow = read(".github/workflows/tinyfish-qa.yml");
const sreWorkflow = read(".github/workflows/sre-monitor.yml");
const contentRefreshWorkflow = read(".github/workflows/pages.yml");
const feed = JSON.parse(read("data/videos.json"));

test("homepage contains Kannada language, responsive metadata and a canonical URL", () => {
  assert.match(html, /<html lang="kn">/i);
  assert.match(html, /name="viewport"/i);
  assert.match(html, /name="description"/i);
  assert.match(html, /http-equiv="Content-Security-Policy"/i);
  assert.match(html, /strict-origin-when-cross-origin/);
  assert.match(html, /rel="canonical"/i);
  assert.match(html, /GoBharat Kannada/);
});

test("navigation anchors resolve to existing page sections", () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  const fragments = [...html.matchAll(/href="#([^"]+)"/g)].map((match) => match[1]);
  for (const fragment of fragments) assert.ok(ids.has(fragment), `Missing in-page target: #${fragment}`);
});

test("local stylesheets, scripts and favicon exist", () => {
  const localReferences = [...html.matchAll(/(?:href|src)="(\.\/[^"]+)"/g)].map((match) => match[1]);
  for (const reference of localReferences) {
    const path = new URL(`../${reference.slice(2)}`, import.meta.url);
    assert.ok(existsSync(path), `Missing local asset: ${reference}`);
  }
});

test("external links use HTTPS and new tabs are protected", () => {
  const anchors = [...html.matchAll(/<a\b([^>]*)>/gi)].map((match) => match[1]);
  for (const attributes of anchors) {
    const href = attributes.match(/\bhref="([^"]+)"/i)?.[1];
    if (href?.startsWith("http")) assert.ok(href.startsWith("https://"), `Non-HTTPS link: ${href}`);
    if (/\btarget="_blank"/i.test(attributes)) assert.match(attributes, /\brel="[^"]*noopener[^"]*"/i, `Missing noopener for: ${href}`);
    assert.doesNotMatch(attributes, /\bhref="\s*javascript:/i);
  }
});

test("the India travel sections and their landmark images are present", () => {
  for (const id of ["home", "temples", "vedas", "videos", "live", "about", "contact"]) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /Taj_Mahal_in_Morning_Light/);
  assert.match(html, /temple-gallery-grid/);
  assert.match(html, /temple-lightbox/);
  assert.match(html, /1920px-Taj_Mahal_in_Morning_Light/);
  assert.match(html, /temple-gallery\.js/);
  assert.match(html, /darshan-user-channel-avatar\.webp/);
  assert.doesNotMatch(html, /Puneeth_Rajkumar|Darshan_Thoogudeepa|House_Boat|Pangongtso|Jaipur_hawa_mahal/);
  assert.doesNotMatch(html, /id="destinations"|destinations-section/);
  assert.match(html, /loading="lazy"/);
});

test("temple archive uses individual lazy-loaded Commons photos and a full-size viewer", () => {
  assert.match(templeGallery, /cmtype: "file\\|subcat"/);
  assert.match(templeGallery, /loading = "lazy"/);
  assert.match(templeGallery, /image\.src = photo\.thumbUrl/);
  assert.match(templeGallery, /dialogImage\.src = photo\.retinaUrl/);
  assert.match(templeGallery, /LicenseShortName/);
  assert.match(html, /connect-src 'self' https:\/\/commons\.wikimedia\.org/);
  assert.doesNotMatch(html, /<img[^>]+src="[^"]*(contact sheet|collage|montage)/i);
});

test("the YouTube channel identity and subscription entry point are present", () => {
  assert.match(html, /youtube\.com\/@GoBharatKannada/);
  assert.match(html, /sub_confirmation=1/);
  assert.match(html, /youtube\.com\/@GoBharatKannada\/live/);
});

test("header navigation includes the live section", () => {
  assert.match(html, /href="#live">Live/);
});

test("video feed has a valid shape and safe YouTube destinations", () => {
  assert.equal(feed.channelId, "UCbm61Ud8x5s-zqD_wPq0eyg");
  assert.ok(Array.isArray(feed.videos));
  assert.ok(feed.videos.length <= 15);
  for (const video of feed.videos) {
    assert.match(video.id, /^[A-Za-z0-9_-]{11}$/);
    assert.equal(video.url, `https://www.youtube.com/watch?v=${video.id}`);
    assert.ok(video.thumbnail.startsWith("https://"));
    assert.equal(typeof video.title, "string");
    assert.ok(video.title.length > 0);
  }
});

test("video rendering uses text nodes rather than injecting uploaded titles as HTML", () => {
  assert.match(app, /title\.textContent\s*=\s*video\.title/);
  assert.doesNotMatch(app, /\.innerHTML\s*=|\beval\s*\(|new Function\s*\(/);
});

test("responsive and reduced-motion styles are present", () => {
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(max-width:\s*430px\)/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test("search-engine crawler files point to the Vercel production URL", () => {
  const robots = read("robots.txt");
  const sitemap = read("sitemap.xml");
  assert.match(robots, /Sitemap:\s*https:\/\/go-bharat-kannada\.vercel\.app\/sitemap\.xml/);
  assert.ok(sitemap.includes("<loc>https://go-bharat-kannada.vercel.app/</loc>"));
});


test("the website is focused on temples, Vedas and contact rather than the travel-destinations block", () => {
  assert.match(html, /id="vedas"/);
  assert.match(html, /id="contact"/);
  assert.doesNotMatch(html, /id="destinations"|destinations-section|Mountains, palaces, rivers and coastlines/);
  assert.match(html, /darshan-user-channel-avatar\.webp/);
  assert.doesNotMatch(html, /Puneeth_Rajkumar|House_Boat|Pangongtso|Jaipur_hawa_mahal/);
});


test("all supplied creator social profiles are active HTTPS links with their logos", () => {
  const profiles = [
    "https://www.facebook.com/darshans0123",
    "https://www.instagram.com/darshans0123/",
    "https://x.com/DarshanPes13302",
    "https://www.linkedin.com/in/darshan-ss-dss/"
  ];
  for (const url of profiles) {
    assert.ok(html.includes(url), `Missing creator profile: ${url}`);
    assert.ok(html.includes(`<a class="social-card social-card-active" href="${url}"`), `Profile is not an active social card: ${url}`);
  }
  assert.doesNotMatch(html, /social-card-pending|LINK PENDING|Official profile URL needed/);
  assert.equal([...html.matchAll(/class="social-icon"/g)].length, 6);
});

test("four Veda cards are accessible, expandable and bilingual", () => {
  assert.equal([...html.matchAll(/<details class="veda-card">/g)].length, 4);
  assert.equal([...html.matchAll(/<summary class="veda-card-summary">/g)].length, 4);
  for (const name of ["Rigveda", "Yajurveda", "Samaveda", "Atharvaveda"]) assert.ok(html.includes(name));
  assert.match(html, /layers and chronology are subjects of historical and linguistic scholarship/);
});


test("YouTube refresh preserves the last good feed but fails the workflow on invalid or unavailable data", () => {
  assert.match(videoUpdater, /MAX_FEED_ATTEMPTS\s*=\s*3/);
  assert.match(videoUpdater, /RETRYABLE_HTTP_STATUSES/);
  assert.match(videoUpdater, /YouTube feed returned zero valid videos/);
  assert.match(videoUpdater, /unexpected channel/);
  assert.match(videoUpdater, /duplicate video IDs/);
  assert.match(videoUpdater, /process\.exitCode\s*=\s*1/);
  assert.match(videoUpdater, /last published video list was preserved/);
  assert.match(videoUpdater, /YOUTUBE_API_KEY/);
  assert.ok(videoUpdater.includes("https://www.googleapis.com/youtube/v3/channels"));
  assert.ok(videoUpdater.includes("https://www.googleapis.com/youtube/v3/playlistItems"));
  assert.ok(videoUpdater.includes("official YouTube Data API v3 fallback"));
  assert.ok(videoUpdater.includes("<entry\\b"));
});

test("Vercel production verification runs even when YouTube feed refresh fails", () => {
  assert.match(contentRefreshWorkflow, /id: youtube_refresh/);
  assert.match(contentRefreshWorkflow, /continue-on-error: true/);
  assert.ok(contentRefreshWorkflow.includes("YOUTUBE_API_KEY: ${{ secrets.YOUTUBE_API_KEY }}"));
  assert.ok(contentRefreshWorkflow.includes("if: always()"));
  assert.ok(contentRefreshWorkflow.includes("steps.content.outputs.commit || github.sha"));
  assert.match(contentRefreshWorkflow, /FEED_REFRESH_OUTCOME/);
});

test("TinyFish audits queue without cancelling each other", () => {
  assert.match(tinyfishWorkflow, /cancel-in-progress: false/);
});

test("TinyFish only upgrades extraction gaps with repository source and E2E proof", () => {
  assert.match(tinyfishAudit, /sourceVerified/);
  assert.match(tinyfishAudit, /document_language_kannada/);
  assert.match(tinyfishAudit, /responsive_mobile_nav/);
  assert.match(tinyfishAudit, /horizontal_overflow/);
  assert.match(tinyfishAudit, /keyboard_navigation/);
  assert.match(tinyfishAudit, /desktop header navigation is keyboard operable/);
  assert.match(tinyfishAudit, /mobile navigation opens, navigates and closes/);
  assert.ok(tinyfishAudit.includes('["NOT_VERIFIED", "FAIL"].includes(check.status)'));
  assert.match(tinyfishAudit, /FAIL only when checked-in source and passing browser regression tests conclusively prove/);
  assert.match(tinyfishAudit, /name.includes("document_language_kannada")/);
  assert.match(tinyfishAudit, /name.includes("accessibility_lang_attribute")/);
  assert.match(tinyfishAudit, /["NOT_VERIFIED", "FAIL"].includes(check.status)/);
});

test("TinyFish blocks real failures but keeps incomplete non-blocking audits visible", () => {
  assert.match(tinyfishAudit, /TINYFISH_API_KEY is not configured/);
  assert.match(tinyfishAudit, /TINYFISH_API_KEY is required\. Stopping before making any TinyFish API request/);
  assert.match(tinyfishAudit, /process\.exitCode\s*=\s*1/);
  assert.match(tinyfishAudit, /overall === "FAIL"/);
  assert.match(tinyfishAudit, /overall === "PARTIAL"/);
  assert.match(tinyfishAudit, /non-blocking NOT_VERIFIED checks/);
});


test("production and TinyFish checks still run after a YouTube feed refresh fails", () => {
  for (const workflow of [tinyfishWorkflow, sreWorkflow]) {
    assert.match(workflow, /workflow_run\.event == 'push'/);
    assert.match(workflow, /workflow_run\.event == 'workflow_dispatch'/);
    assert.doesNotMatch(workflow, /workflow_run\.conclusion == 'success'/);
  }
});
