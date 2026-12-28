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
- Static hosting on GitHub Pages. No database, paid hosting, or YouTube API key is required for the public video gallery.

## Publish the website with GitHub Pages

1. Open this repository's **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Open the **Actions** tab and run **Refresh videos and deploy website**, or push a commit to `main`.
4. After the workflow succeeds, open:
   https://darshan13302.github.io/GoBharatKannada/

The first deployment requires the Pages source to be set to **GitHub Actions**. GitHub documents this setup at https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site.

## How automatic video updates work

The workflow runs `scripts/update-videos.mjs` against the public YouTube Atom feed for channel ID `UCbm61Ud8x5s-zqD_wPq0eyg`. The script writes up to 15 recent uploads to `data/videos.json`; the website renders those entries in the browser. A scheduled workflow rebuilds and redeploys the site every six hours. You can also start it manually from **Actions → Refresh videos and deploy website → Run workflow**.

If YouTube temporarily makes the feed unavailable, the script preserves the last video list and allows the website deployment to continue.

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
├── .github/workflows/pages.yml
├── assets/
│   ├── app.js
│   └── styles.css
├── data/videos.json
├── scripts/update-videos.mjs
├── favicon.svg
├── index.html
├── robots.txt
└── sitemap.xml
```

## License

MIT. See [LICENSE](LICENSE).