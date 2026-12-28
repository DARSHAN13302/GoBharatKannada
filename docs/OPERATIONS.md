# GoBharat Kannada — Engineering and Operations Runbook

This runbook covers the public static website, Vercel production deployment, GitHub Actions engineering gates, and TinyFish monitoring.

## One-time repository setup

### 1. Vercel production project

The repository `DARSHAN13302/GoBharatKannada` is linked to the Vercel project `go-bharat-kannada` in the `gate-coach-2027` team. Production domain: https://go-bharat-kannada.vercel.app/.

Every push to `main` is built by Vercel using `vercel.json` and `scripts/build-site.mjs`. The static output is `dist/`. Each build publishes `/build-info.json` with the exact source commit, branch, build time, and video count. Do not declare a release healthy until the Vercel deployment is Ready and the GitHub production verification workflow has matched the deployed commit.

### 2. Protect the production branch

Open **Settings → Rules → Rulesets → New branch ruleset**:

- Target branch: `main`.
- Require pull requests before merging.
- Require status checks before merging:
  - `Static checks and regression tests`
  - `Chromium browser regression tests`
  - `Analyze JavaScript and GitHub Actions`
- Block force pushes and branch deletion.
- Do not allow bypass except a documented repository-owner emergency path.

The checks are introduced by these workflows:
- `.github/workflows/ci.yml`
- `.github/workflows/e2e.yml`
- `.github/workflows/codeql.yml`

### 3. Enable repository security features

Under **Settings → Code security and analysis**, enable available Dependabot alerts and security updates. Review CodeQL findings and Dependabot pull requests; do not merge dependency updates without checking workflow results.

### 4. Configure TinyFish

The in-chat TinyFish connection is separate from GitHub Actions credentials. For the scheduled GitHub Actions audit, create a TinyFish API key and store it as repository secret `TINYFISH_API_KEY`.

The weekly and post-release browser audit is read-only. It must never sign in to YouTube Studio, subscribe, upload, publish, delete, or change account settings. Review its JSON artifact and the workflow summary. TinyFish agent usage is metered; confirm the account's current wallet/pricing before enabling recurring runs.

## Normal change procedure

1. Create a feature branch from `main`.
2. Make one logical change per pull request.
3. Run `npm run validate`.
4. For UI changes, install the pinned Playwright runner and run `npm run test:e2e`.
5. Review the diff for secrets, remote scripts, unsafe HTML insertion, broken links, mobile regressions, and changes to workflow permissions.
6. Open a pull request and wait for required checks.
7. Merge only after review and passing checks.
8. Confirm the deployment workflow and the SRE smoke-check are successful.

## Scheduled maintenance

- YouTube video gallery: public RSS is checked every six hours; changes are committed to `data/videos.json`, causing a Vercel Git deployment. Unchanged feeds do not create commits.
- Browser regression tests: on pushes, pull requests, and weekday schedule.
- TinyFish browser audit: after successful push deployments, weekly, and manual (GitHub Actions requires the `TINYFISH_API_KEY` secret).
- CodeQL: on pushes, pull requests, and weekly schedule.
- Dependabot: weekly GitHub Actions and npm update pull requests.
- SRE smoke checks: after each successful refresh/deployment, every six hours, and manual dispatch.

## Incident response

### Website unavailable

1. Open **Actions** and inspect the latest deployment run.
2. If the build failed, identify whether the RSS refresh, validation, Pages configuration, or deployment step failed.
3. Open the SRE run summary for route-level status, response latency, and feed validation.
4. If the latest code introduced the issue, revert the affected commit via a reviewed pull request.
5. Redeploy and confirm the SRE health check passes.

### Video gallery empty or stale

1. Inspect the production `/data/videos.json` endpoint and `/build-info.json`.
2. Check the YouTube public Atom feed for the channel ID in `scripts/update-videos.mjs`.
3. Inspect the feed-refresh step logs.
4. Do not delete the last known-good feed when YouTube is unavailable; the updater intentionally keeps the previous data on transient errors.

### Security finding

1. Do not publish exploit details, credentials, or user data in public issues.
2. Triage CodeQL alerts and dependency vulnerabilities.
3. Fix in a branch, add a regression test, and use pull request checks.
4. Rotate any exposed credential immediately and remove it from Git history where appropriate.
5. Never place API keys in source files, HTML, client JavaScript, logs, or artifacts.

## Automation boundaries

The public website is static and does not have a backend or YouTube OAuth integration. Its Creator Studio link only opens YouTube Studio. Uploading, scheduling, editing, and publishing are still owner-operated actions in YouTube Studio.

TinyFish QA, Playwright, CodeQL, and the SRE monitor are verification tools. They are not authorized to publish content or make changes to a Google/YouTube account.
