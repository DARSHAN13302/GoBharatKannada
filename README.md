# GoBharat Kannada 🇮🇳

**ಕನ್ನಡದಲ್ಲಿ ಭಾರತ ಅನ್ವೇಷಣೆ | Explore India in Kannada**

Official website for the GoBharat Kannada YouTube channel:
- Channel: https://www.youtube.com/@GoBharatKannada
- Subscribe: https://www.youtube.com/@GoBharatKannada?sub_confirmation=1
- Live: https://www.youtube.com/@GoBharatKannada/live

## Website features

- Responsive Kannada + English channel website.
- Subscribe, latest videos, live-stream and channel links.
- Search across the latest public channel uploads.
- Automatic video gallery refresh from YouTube's public Atom/RSS feed.
- Scheduled GitHub Actions refresh every six hours, plus manual refresh.
- Static hosting on Vercel with Git-linked deployments from the production branch. No database or YouTube API key is needed while the public RSS feed works; an optional YouTube Data API key enables the official fallback during RSS outages.

## Production deployment on Vercel

1. The GitHub repository is linked to the Vercel project `go-bharat-kannada`.
2. Push reviewed changes to `main`; Vercel builds and deploys the commit automatically.
3. The production site is https://go-bharat-kannada.vercel.app/.
4. The GitHub Actions content-refresh workflow commits changed YouTube feed data, waits for Vercel to deploy that exact commit, and verifies the resulting build metadata and assets.

The production build is configured by `vercel.json` and `scripts/build-site.mjs`. The `dist/` folder is generated during every Vercel build and is not committed.

## How automatic video updates work

The workflow runs `scripts/update-videos.mjs` against the public YouTube Atom feed for channel ID `UCbm61Ud8x5s-zqD_wPq0eyg`. The script writes up to 15 recent uploads to `data/videos.json`; the website renders those entries in the browser. The six-hour workflow commits `data/videos.json` only when the list of uploads changes. Vercel then rebuilds from that Git commit automatically. The workflow verifies `/build-info.json`, the production feed, and the site's public assets. Vercel verification runs even when YouTube is unavailable, so a feed outage cannot skip the production health check. You can start it manually from **Actions → Refresh YouTube feed and verify Vercel production → Run workflow**.

The feed fetch retries temporary network errors and HTTP 408, 425, 429, 500, 502, 503 or 504 responses up to three attempts with a short backoff. If all attempts fail, or YouTube returns an empty, malformed, duplicate or wrong-channel feed, the script preserves the last known-good `data/videos.json` file and exits with a non-zero status. GitHub Actions marks the refresh job as **failed** rather than silently appearing green. For automatic fallback during RSS outages, create a Google Cloud API key with YouTube Data API v3 enabled and add it as the repository secret `YOUTUBE_API_KEY`. The script uses `channels.list` to find the uploads playlist and `playlistItems.list` to retrieve the latest 15 uploads. If the RSS feed is healthy, the API key is not used. If neither source works, the last known-good feed remains intact and the run reports the refresh failure after Vercel production verification has still completed.

## YouTube publishing

The website is a public-facing channel hub. The **Creator Studio** link opens the channel's YouTube Studio upload page; sign in with the Google account that owns or manages the channel to upload, schedule, edit, or publish videos and livestreams. The website itself does not upload video files or start livestreams. That would require a separate secure YouTube OAuth integration and a backend service.

## Local preview

This is a static website. From the repository root, run:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000. To refresh the feed locally with Node.js 20 or newer:

```bash
node scripts/update-videos.mjs
```

## Project structure

```text
.
├── .github/
│   ├── dependabot.yml
│   ├── pull_request_template.md
│   └── workflows/
│       ├── ci.yml
│       ├── codeql.yml
│       ├── e2e.yml
│       ├── pages.yml
│       ├── sre-monitor.yml
│       └── tinyfish-qa.yml
├── assets/
│   ├── app.js
│   └── styles.css
├── data/videos.json
├── scripts/
│   ├── build-site.mjs
│   ├── sre-smoke-check.mjs
│   ├── tinyfish-audit.mjs
│   └── update-videos.mjs
├── tests/
│   ├── site.test.mjs
│   └── site.e2e.spec.mjs
├── playwright.config.mjs
├── package.json
├── vercel.json
├── SECURITY.md
├── favicon.svg
├── index.html
├── robots.txt
└── sitemap.xml
```

## AI-assisted video production

A manual AI creator workflow is available in [docs/CREATOR-CONTENT-AGENTS.md](docs/CREATOR-CONTENT-AGENTS.md). It creates a research evidence ledger, Kannada-first spoken script, YouTube title/description/tags, thumbnail briefs and an editorial review as downloadable draft artifacts. It does not publish videos or change channel settings.

## Engineering quality gates and operations

The repository now includes repeatable development, test, security and operations workflows:

| Workflow | Purpose | Trigger |
|---|---|---|
| `.github/workflows/ci.yml` | JavaScript syntax, regression tests, JSON and build-artifact checks | Push, pull request, manual |
| `.github/workflows/e2e.yml` | Playwright browser checks on desktop Chromium and mobile emulation | Push, pull request, weekdays, manual |
| `.github/workflows/codeql.yml` | CodeQL security analysis of JavaScript and GitHub Actions | Push, pull request, weekly, manual |
| `.github/workflows/pages.yml` | YouTube RSS/API fallback, validation, feed commit and independent Vercel production verification | Push, every six hours, manual |
| `.github/workflows/sre-monitor.yml` | Production endpoint and content health checks after content-refresh runs, even when the YouTube feed fails | Content-refresh completion, every six hours, manual |
| `.github/workflows/tinyfish-qa.yml` | Read-only AI browser audit using TinyFish | Weekly, manual, and after push/manual content-refresh runs |
| `.github/dependabot.yml` | Weekly dependency and GitHub Actions update pull requests | Weekly |

### TinyFish AI browser QA

The TinyFish workflow performs a read-only check of the public production website. It verifies visible content, key navigation, video-gallery behavior, the Subscribe and Live destination URLs, and common responsive/accessibility issues. The agent must not sign in, upload, publish, subscribe, change settings, or modify any account. The browser audit and SRE smoke check run after push/manual content-refresh workflows even when the YouTube feed request fails; website availability is checked independently from the feed provider.

To enable the GitHub Actions integration:

1. Create a TinyFish API key at https://agent.tinyfish.ai/api-keys.
2. In this repository, open **Settings → Secrets and variables → Actions**.
3. Select **New repository secret**.
4. Enter the exact name `TINYFISH_API_KEY`.
5. Paste the API key into the Secret field and select **Add secret**. Do not put the key in a workflow YAML file, commit it, or paste it into an issue or chat.
6. Open **Actions → TinyFish - AI browser quality audit → Run workflow**, select branch `main`, and run it.
7. Open the resulting workflow run. Confirm the **Read-only AI browser audit** job actually executes and finishes successfully. A missing secret, invalid key, confirmed failed check, or critical/high-severity issue fails the workflow. An audit marked PARTIAL because an optional check could not be verified remains visibly PARTIAL in its artifact and summary, but does not fail the whole pipeline unless a blocking issue is found.

To create the key, sign in at https://agent.tinyfish.ai/api-keys and create a dedicated key for this repository. The key is sent by the workflow to TinyFish using the `X-API-Key` header. The TinyFish connection inside ChatGPT and this GitHub Actions key are separate credentials. Never commit the key. Agent runs may consume wallet credits, so review your TinyFish wallet and usage before leaving scheduled audits enabled. See https://docs.tinyfish.ai/tinyagent/tutorial and https://docs.tinyfish.ai/tinyagent/api/agent.

### Pull requests and releases

Use pull requests for normal changes. Wait for CI, browser tests, and CodeQL to complete before merging. Review Dependabot updates rather than merging them blindly. For production incidents, inspect the failed workflow, restore the last known-good commit or deployment, and rerun the SRE checks. Do not automate irreversible publishing/account actions without explicit owner approval.

### Local validation

Install Node.js 20 or newer, then run:

```bash
npm run validate
```

For browser tests, install the pinned runner and browser:

```bash
npm install --no-save --package-lock=false @playwright/test@1.66.1
npx playwright install chromium
npm run test:e2e
```

The automated browser workflow installs the same pinned Playwright version and Chromium in GitHub Actions.

## Operations runbook

See [docs/OPERATIONS.md](docs/OPERATIONS.md) for first-time repository configuration, branch protection, release procedure, scheduled maintenance, and incident response.

## License

MIT. See [LICENSE](LICENSE).