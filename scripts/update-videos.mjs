import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const channelId = process.env.YOUTUBE_CHANNEL_ID || "UCbm61Ud8x5s-zqD_wPq0eyg";
const outputPath = new URL("../data/videos.json", import.meta.url);
const feedUrl = "https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(channelId);

function decodeXml(value = "") {
  return value
    .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

function tagValue(xml, tagName) {
  const pattern = new RegExp("<" + tagName + "\\b[^>]*>([\\s\\S]*?)</" + tagName + ">", "i");
  const match = xml.match(pattern);
  return match ? decodeXml(match[1].replace(/<[^>]+>/g, "")) : "";
}

function attributeValue(xml, tagName, attributeName) {
  const tag = xml.match(new RegExp("<" + tagName + "\\b[^>]*>", "i"))?.[0] || "";
  const pattern = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (const match of tag.matchAll(pattern)) {
    if (match[1] === attributeName) {
      return decodeXml(match[2] ?? match[3] ?? "");
    }
  }
  return "";
}

async function readExisting() {
  try {
    const parsed = JSON.parse(await readFile(outputPath, "utf8"));
    if (parsed.channelId === channelId && Array.isArray(parsed.videos)) return parsed;
  } catch {
    // Rebuild the feed file if it is missing or malformed.
  }
  return null;
}

async function main() {
  if (!/^UC[\w-]{22}$/.test(channelId)) {
    throw new Error("YOUTUBE_CHANNEL_ID must be a valid 24-character YouTube channel ID.");
  }

  const previous = await readExisting();
  const response = await fetch(feedUrl, {
    headers: { "user-agent": "GoBharatKannada-Website/1.0 (+GitHub Actions)" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error("YouTube RSS returned HTTP " + response.status);

  const xml = await response.text();
  if (!xml.includes("<feed") || !xml.includes("youtube.com")) {
    throw new Error("The response does not look like a YouTube Atom feed.");
  }

  const entries = [...xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)].map((match) => match[0]);
  const videos = entries.map((entry) => {
    const id = tagValue(entry, "yt:videoId") || tagValue(entry, "videoId");
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;

    const title = tagValue(entry, "title") || "GoBharat Kannada video";
    const published = tagValue(entry, "published") || tagValue(entry, "updated");
    const updated = tagValue(entry, "updated");
    const thumbnail = attributeValue(entry, "media:thumbnail", "url");

    return {
      id,
      title,
      published,
      updated,
      url: "https://www.youtube.com/watch?v=" + encodeURIComponent(id),
      thumbnail: thumbnail || "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/hqdefault.jpg",
    };
  }).filter(Boolean).slice(0, 15);

  if (videos.length === 0 && previous?.videos?.length) {
    throw new Error("YouTube feed returned zero videos; refusing to replace the last known-good list.");
  }

  if (previous && JSON.stringify(previous.videos) === JSON.stringify(videos)) {
    console.log("YouTube feed unchanged: retaining " + videos.length + " previously published entries.");
    return;
  }

  await mkdir(dirname(new URL(outputPath).pathname), { recursive: true });
  const payload = { channelId, source: feedUrl, updatedAt: new Date().toISOString(), videos };
  await writeFile(outputPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log("Updated GoBharat Kannada video feed: " + videos.length + " entries.");
}

try {
  await main();
} catch (error) {
  console.error("YouTube feed refresh failed; keeping the last published video list.", error);
  // Do not overwrite the last known-good video list during a transient feed outage.
}
