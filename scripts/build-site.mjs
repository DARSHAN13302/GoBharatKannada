import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(root, "dist");
const commit = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || "local";
const branch = process.env.VERCEL_GIT_COMMIT_REF || process.env.GITHUB_REF_NAME || "local";
const builtAt = new Date().toISOString();

if (commit !== "local" && !/^[a-f0-9]{40}$/i.test(commit)) {
  throw new Error("Build commit must be a full 40-character Git SHA.");
}

await rm(output, { recursive: true, force: true });
await mkdir(resolve(output, "assets"), { recursive: true });
await mkdir(resolve(output, "data"), { recursive: true });

let html = await readFile(resolve(root, "index.html"), "utf8");
html = html
  .replaceAll("__BUILD_COMMIT__", commit)
  .replaceAll("__BUILD_BRANCH__", branch)
  .replaceAll("__BUILD_TIME__", builtAt);

await writeFile(resolve(output, "index.html"), html, "utf8");
await Promise.all([
  cp(resolve(root, "assets"), resolve(output, "assets"), { recursive: true }),
  cp(resolve(root, "data"), resolve(output, "data"), { recursive: true }),
  ...["favicon.svg", "robots.txt", "sitemap.xml"].map((file) =>
    cp(resolve(root, file), resolve(output, file))
  )
]);

const feed = JSON.parse(await readFile(resolve(root, "data/videos.json"), "utf8"));
if (feed.channelId !== "UCbm61Ud8x5s-zqD_wPq0eyg" || !Array.isArray(feed.videos)) {
  throw new Error("The YouTube feed JSON has an unexpected shape or channel ID.");
}
if (feed.videos.length > 15) throw new Error("The video feed exceeds the 15-item display limit.");

const buildInfo = { project: "GoBharat Kannada", commit, branch, builtAt, videoCount: feed.videos.length };
await writeFile(resolve(output, "build-info.json"), JSON.stringify(buildInfo, null, 2) + "\n", "utf8");

console.log("Built GoBharat Kannada to dist/");
console.log(JSON.stringify(buildInfo, null, 2));
