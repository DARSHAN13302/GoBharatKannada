import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const channelId = process.env.YOUTUBE_CHANNEL_ID || "UCbm61Ud8x5s-zqD_wPq0eyg";
const youtubeApiKey = (process.env.YOUTUBE_API_KEY || "").trim();
const outputPath = new URL("../data/videos.json", import.meta.url);
const feedUrl = "https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(channelId);
const MAX_FEED_ATTEMPTS = 3;
const RETRYABLE_HTTP_STATUSES = new Set([408, 425, 429, 500, 502, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchFeed() {
  let lastError;

  for (let attempt = 1; attempt <= MAX_FEED_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(feedUrl, {
        headers: { "user-agent": "GoBharatKannada-Website/1.0 (+GitHub Actions)" },
        signal: AbortSignal.timeout(20000),
      });

      if (response.ok) return response;

      const error = new Error("YouTube RSS returned HTTP " + response.status);
      if (!RETRYABLE_HTTP_STATUSES.has(response.status)) throw error;
      lastError = error;
    } catch (error) {
      const transientNetworkError =
        error instanceof TypeError ||
        error?.name === "TimeoutError" ||
        error?.name === "AbortError";

      if (!transientNetworkError || attempt === MAX_FEED_ATTEMPTS) throw error;
      lastError = error;
    }

    if (attempt < MAX_FEED_ATTEMPTS) {
      const delayMs = attempt * 2000;
      console.warn(
        "Temporary YouTube RSS failure (" + (lastError?.message || "network error") +
        "). Retrying in " + delayMs + " ms (" + attempt + "/" + MAX_FEED_ATTEMPTS + ")."
      );
      await sleep(delayMs);
    }
  }

  throw lastError || new Error("YouTube RSS failed after all retry attempts.");
}


async function fetchYouTubeApiVideos() {
  if (!youtubeApiKey) {
    throw new Error("YOUTUBE_API_KEY is not configured; the official YouTube Data API fallback is disabled.");
  }

  const channelUrl = new URL("https://www.googleapis.com/youtube/v3/channels");
  channelUrl.search = new URLSearchParams({
    part: "contentDetails",
    id: channelId,
    key: youtubeApiKey,
  }).toString();

  const channelResponse = await fetch(channelUrl, { signal: AbortSignal.timeout(20000) });
  if (!channelResponse.ok) {
    throw new Error("YouTube Data API channels.list returned HTTP " + channelResponse.status + ".");
  }

  const channelData = await channelResponse.json();
  const uploadsPlaylistId = channelData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylistId) {
    throw new Error("YouTube Data API did not return the channel uploads playlist.");
  }

  const playlistUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
  playlistUrl.search = new URLSearchParams({
    part: "snippet,contentDetails",
    playlistId: uploadsPlaylistId,
    maxResults: "15",
    key: youtubeApiKey,
  }).toString();

  const playlistResponse = await fetch(playlistUrl, { signal: AbortSignal.timeout(20000) });
  if (!playlistResponse.ok) {
    throw new Error("YouTube Data API playlistItems.list returned HTTP " + playlistResponse.status + ".");
  }

  const playlistData = await playlistResponse.json();
  const videos = (playlistData.items || []).map((item) => {
    const id = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;

    const thumbnails = item.snippet?.thumbnails || {};
    const thumbnail = thumbnails.maxres?.url || thumbnails.standard?.url ||
      thumbnails.high?.url || thumbnails.medium?.url || thumbnails.default?.url;

    return {
      id,
      title: item.snippet?.title || "GoBharat Kannada video",
      published: item.contentDetails?.videoPublishedAt || item.snippet?.publishedAt || "",
      updated: "",
      url: "https://www.youtube.com/watch?v=" + encodeURIComponent(id),
      thumbnail: thumbnail || "https://i.ytimg.com/vi/" + encodeURIComponent(id) + "/hqdefault.jpg",
    };
  }).filter(Boolean);

  if (videos.length === 0) {
    throw new Error("YouTube Data API returned zero valid uploads.");
  }
  const ids = videos.map((video) => video.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error("YouTube Data API returned duplicate video IDs.");
  }
  return videos.slice(0, 15);
}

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
  let videos;
  let source = feedUrl;

  try {
    const response = await fetchFeed();
    const xml = await response.text();
    if (!xml.includes("<feed") || !xml.includes("youtube.com")) {
      throw new Error("The response does not look like a YouTube Atom feed.");
    }

    const entries = [...xml.matchAll(/<entry\\b[\\s\\S]*?<\\/entry>/gi)].map((match) => match[0]);
    videos = entries.map((entry) => {
    const id = tagValue(entry, "yt:videoId") || tagValue(entry, "videoId");
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;

    const entryChannelId = tagValue(entry, "yt:channelId");
    if (entryChannelId && entryChannelId !== channelId) {
      throw new Error("YouTube returned a video from an unexpected channel: " + entryChannelId);
    }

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

  if (videos.length === 0) {
    throw new Error("YouTube feed returned zero valid videos; refusing to publish an empty or malformed feed.");
  }

  const videoIds = videos.map((video) => video.id);
    if (new Set(videoIds).size !== videoIds.length) {
      throw new Error("YouTube feed contains duplicate video IDs; refusing to publish an ambiguous list.");
    }
  } catch (rssError) {
    if (!youtubeApiKey) throw rssError;
    console.warn(
      "YouTube RSS is unavailable (" + (rssError?.message || "unknown error") +
      "); trying the official YouTube Data API v3 fallback."
    );
    try {
      videos = await fetchYouTubeApiVideos();
      source = "YouTube Data API v3 uploads playlist";
    } catch (apiError) {
      throw new Error(
        "YouTube RSS failed (" + (rssError?.message || "unknown error") +
        "); the official YouTube Data API fallback also failed (" +
        (apiError?.message || "unknown error") + ")."
      );
    }
  }

  if (videos.length === 0) {
    throw new Error("YouTube feed returned zero valid videos; refusing to publish an empty feed.");
  }
  if (previous && JSON.stringify(previous.videos) === JSON.stringify(videos)) {
    console.log("YouTube feed unchanged: retaining " + videos.length + " previously published entries.");
    return;
  }

  await mkdir(dirname(new URL(outputPath).pathname), { recursive: true });
  const payload = { channelId, source, updatedAt: new Date().toISOString(), videos };
  await writeFile(outputPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log("Updated GoBharat Kannada video feed: " + videos.length + " entries.");
}

try {
  await main();
} catch (error) {
  console.error("YouTube feed refresh FAILED. The last published video list was preserved; GitHub Actions will report this run as failed.", error);
  // Do not overwrite the last known-good video list during a transient feed outage.
  // Returning a non-zero exit code makes the failure visible instead of showing a false-green workflow.
  process.exitCode = 1;
}
