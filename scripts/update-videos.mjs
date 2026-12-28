import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const channelId = process.env.YOUTUBE_CHANNEL_ID || "UCbm61Ud8x5s-zqD_wPq0eyg";
const outputPath = new URL("../data/videos.json", import.meta.url);
const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;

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
  const safeName = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = xml.match(new RegExp(`<${safeName}\\b[^>]*>([\\s\\S]*?)</${safeName}>`, "i"));
  return match ? decodeXml(match[1].replace(/<[^>]+>/g, "")) : "";
}

function attributeValue(xml, tagName, attributeName) {
  const tag = xml.match(new RegExp(`<${tagName}\\b[^>]*>`, "i"))?.[0] || "";
  const safeAttribute = attributeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const value = tag.match(new RegExp(`${safeAttribute}=["']([^"']+)["']`, "i"))?.[1];
  return value ? decodeXml(value) : "";
}

async function keepExistingDataOnFailure(error) {
  console.error("YouTube feed refresh failed; keeping the last published video list.", error);
  try {
    await readFile(outputPath, "utf8");
  } catch {
    await mkdir(dirname(outputPath.pathname), { recursive: true });
    await writeFile(outputPath, JSON.stringify({ channelId, updatedAt: null, videos: [] }, null, 2) + "\n");
  }
}

async function main() {
  try {
    if (!/^UC[\w-]{22}$/.test(channelId)) {
      throw new Error("YOUTUBE_CHANNEL_ID must be a valid 24-character YouTube channel ID.");
    }

    const response = await fetch(feedUrl, {
      headers: { "user-agent": "GoBharatKannada-Website/1.0 (+GitHub Actions)" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error(`YouTube RSS returned HTTP ${response.status}`);

    const xml = await response.text();
    if (!xml.includes("<feed") || !xml.includes("youtube.com")) {
      throw new Error("The response does not look like a YouTube Atom feed.");
    }

    const entries = [...xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)].map((match) => match[0]);
    const videos = entries.map((entry) => {
      const id = tagValue(entry, "yt:videoId") || tagValue(entry, "videoId");
      if (!id) return null;

      const title = tagValue(entry, "title") || "GoBharat Kannada video";
      const published = tagValue(entry, "published") || tagValue(entry, "updated");
      const updated = tagValue(entry, "updated");
      const thumbnail = attributeValue(entry, "media:thumbnail", "url");

      return {
        id,
        title,
        published,
        updated,
        url: `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`,
        thumbnail: thumbnail || `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`,
      };
    }).filter(Boolean).slice(0, 15);

    await mkdir(dirname(outputPath.pathname), { recursive: true });
    const payload = {
      channelId,
      source: feedUrl,
      updatedAt: new Date().toISOString(),
      videos,
    };
    await writeFile(outputPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
    console.log(`Updated GoBharat Kannada video feed: ${videos.length} entries.`);
  } catch (error) {
    await keepExistingDataOnFailure(error);
    // Keep deployment working when YouTube temporarily rate-limits the public feed.
  }
}

await main();