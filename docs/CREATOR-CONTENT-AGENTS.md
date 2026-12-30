# GoBharat Kannada — AI creator content agents

This manual workflow prepares a draft package for one video topic. Specialist agents handle:
1. Audience strategy and source research — selects a viewer promise and builds an evidence ledger from source URLs you provide.
2. Kannada scriptwriting — creates natural Kannada-first presenter speech.
3. YouTube packaging — drafts titles, description, tags, pinned comment and thumbnail briefs.
4. Editorial review — checks the draft against supplied evidence and flags what a human must verify.

The generated creator-package.md and creator-package.json are uploaded as a GitHub Actions artifact. They are not committed to the website or repository.

## Cost and safety

- The workflow is manual-only and does not run on a schedule.
- It uses the fixed model gemini-3.5-flash-lite, listed as free of charge for input and output on Google's Gemini API Free Tier pricing page: https://ai.google.dev/gemini-api/docs/pricing
- Do not attach a billing account to the Google AI Studio project used for this workflow. If free quota is exhausted or the API rejects a request, the run fails; it does not switch to a paid model or paid tier.
- Google states Free Tier content may be used to improve its products. Send only public video topics and public source URLs. Do not send private analytics exports, account data, unpublished personal information or credentials.
- Standard GitHub-hosted runners are free for public repositories under GitHub's published policy: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
- It does not use TinyFish, paid browsing, paid image generation, YouTube Data API or YouTube OAuth.
- It never uploads, schedules, publishes, edits video metadata, replaces thumbnails, posts comments, joins livestreams or changes channel settings.

Free quotas, model availability and provider terms can change. Re-check pricing and rate limits. Never add a payment method or enable billing to make a failed run pass.

## One-time setup

1. Open https://aistudio.google.com/apikey and create a Gemini API key in a Google AI Studio project with no billing account attached.
2. In GitHub, open Settings → Secrets and variables → Actions → New repository secret.
3. Name the secret exactly GEMINI_API_KEY and paste the key as its value.
4. Never put the key in a workflow file, source file, issue, commit, video description or chat message.

No YOUTUBE_API_KEY or YouTube Analytics OAuth secret is needed for this draft workflow.

## Run the agents

1. Open Actions → GoBharat Kannada - AI creator content agents → Run workflow.
2. Enter one focused topic, choose short or standard and set target duration.
3. Paste one HTTPS source URL per line into source_urls. Prefer primary sources such as government departments, the Archaeological Survey of India, UNESCO, official institutional archives or recognised research publications.
4. Run the workflow.
5. Open the completed run and download the gobharat-kannada-creator-package artifact.
6. Review the evidence ledger, spoken script, titles, description, tags and thumbnail briefs. Verify Kannada wording and facts manually before using any draft.

The script accepts up to five HTML/text source URLs per run. PDF and binary URLs are not processed; provide a readable HTML page instead.

## Editorial rule

An AI editor verdict is not proof of factual correctness. Historical chronology, religious traditions, translations, quotations, medical/scientific claims, dates and numbers must be checked against the source material by a human. The generated package is always a draft and requires owner approval before publication.
