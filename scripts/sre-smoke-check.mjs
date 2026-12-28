const baseUrl = new URL(process.env.SITE_URL || "https://darshan13302.github.io/GoBharatKannada/");
const expectedChannelId = "UCbm61Ud8x5s-zqD_wPq0eyg";
const targets = [
  { path: "/", kind: "html" },
  { path: "/assets/styles.css", kind: "text" },
  { path: "/assets/app.js", kind: "text" },
  { path: "/favicon.svg", kind: "text" },
  { path: "/robots.txt", kind: "text" },
  { path: "/sitemap.xml", kind: "text" },
  { path: "/data/videos.json", kind: "json" }
];

const results = [];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function checkTarget(target) {
  const url = new URL(target.path.replace(/^\//, ""), baseUrl);
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const started = performance.now();
    try {
      const response = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
        headers: { "user-agent": "GoBharatKannada-SRE/1.0" }
      });
      const body = await response.text();
      const latencyMs = Math.round(performance.now() - started);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      if (target.kind === "html") {
        if (!body.includes("GoBharat Kannada") || !body.includes('<html lang="kn">')) {
          throw new Error("Homepage content or Kannada language marker is missing");
        }
      }
      if (target.kind === "json") {
        const data = JSON.parse(body);
        if (data.channelId !== expectedChannelId || !Array.isArray(data.videos) || data.videos.length > 15) {
          throw new Error("YouTube feed shape or channel identity is invalid");
        }
        for (const video of data.videos) {
          if (!/^[A-Za-z0-9_-]{11}$/.test(video.id) || video.url !== `https://www.youtube.com/watch?v=${video.id}`) {
            throw new Error(`Invalid YouTube entry: ${video.id || "missing ID"}`);
          }
        }
      }

      return {
        path: target.path,
        status: "passed",
        httpStatus: response.status,
        latencyMs,
        contentType: response.headers.get("content-type") || "unknown",
        attempt
      };
    } catch (error) {
      lastError = error;
      if (attempt < 3) await sleep(attempt * 2000);
    }
  }

  return {
    path: target.path,
    status: "failed",
    error: lastError instanceof Error ? lastError.message : String(lastError),
    attempts: 3
  };
}

const checks = await Promise.all(targets.map(checkTarget));
results.push(...checks);
const failed = results.filter((result) => result.status === "failed");
const summary = [
  "## GoBharat Kannada production health check",
  "",
  `Target: ${baseUrl.href}`,
  `Checked at: ${new Date().toISOString()}`,
  "",
  "| Resource | Result | HTTP | Latency | Attempts / Error |",
  "|---|---:|---:|---:|---|",
  ...results.map((item) => `| ${item.path} | ${item.status} | ${item.httpStatus ?? "—"} | ${item.latencyMs ? item.latencyMs + " ms" : "—"} | ${item.attempt ?? item.error} |`),
  "",
  `Outcome: ${failed.length === 0 ? "PASS" : "FAIL"} (${results.length - failed.length}/${results.length} checks passed)`,
  ""
].join("\n");

console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) {
  const { appendFile } = await import("node:fs/promises");
  await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);
}
if (failed.length > 0) process.exitCode = 1;
