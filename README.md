# ReadKomi

A clean, fast, ad-free reader for manga, manhwa, and manhua, built on the public [MangaDex API](https://api.mangadex.org/docs/).

ReadKomi doesn't host any scans. Metadata, covers, and chapter pages come from MangaDex and MangaDex@Home nodes, passed through a small rate-limited proxy built into the app.

| Home | Series | Reader |
| --- | --- | --- |
| ![Home](screenshots/home-desktop.png) | ![Series](screenshots/series-desktop.png) | ![Reader](screenshots/reader-desktop.png) |

## Features

- **Browse and search** the MangaDex catalogue, with filters for demographic, original language (manga, manhwa, manhua), status, and tags.
- **Series pages** with a chapter list you can filter by language.
- **In-site reader** with three modes: vertical webtoon scroll, paged right-to-left, and paged left-to-right.
- **Data-saver images** by default, with a switch to full quality.
- **Library and reading history** saved in your browser's localStorage. No accounts and no tracking.
- **Light and dark themes.**
- **Content filtering:** safe and suggestive content by default, erotica opt-in, pornographic content never requested or shown.
- **Takedown support:** a server-side blocklist (`config/blocklist.json`) for titles and scanlation groups, which returns HTTP 451 for blocked content.

### Reader keyboard shortcuts

| Key | Action |
| --- | --- |
| `←` / `→` | Previous / next page (flipped in right-to-left mode) |
| `F` | Toggle fullscreen |
| `M` | Show / hide the menu |
| `D` | Toggle data-saver / full quality |

## Tech stack

- [Next.js 15](https://nextjs.org/) (App Router) and React 19
- [Tailwind CSS 4](https://tailwindcss.com/)
- [lucide-react](https://lucide.dev/) icons
- [Vitest](https://vitest.dev/) for tests

## Getting started

Requires Node.js 18.18 or later.

```bash
git clone https://github.com/Mr-cmd-pip/readkomi.git
cd readkomi
npm install
npm run dev
```

Then open <http://localhost:3000>.

No environment variables or API keys are needed, because ReadKomi only uses the public MangaDex endpoints.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm start` | Serve the production build |
| `npm test` | Run the test suite (Vitest) |

## How it works

The browser never talks to MangaDex directly. Every request goes through the app's own API routes under `src/app/api/`:

| Route | Purpose |
| --- | --- |
| `/api/manga` | Search and browse |
| `/api/manga/tags` | Tag list for filters |
| `/api/manga/[id]` | Series details |
| `/api/manga/[id]/feed` | Chapter feed |
| `/api/chapter/[id]` | Chapter metadata |
| `/api/at-home/server/[chapterId]` | MangaDex@Home server lookup for a chapter |
| `/api/page` | Chapter page image proxy (MangaDex@Home hosts only) |
| `/api/cover/[mangaId]/[filename]` | Cover image proxy |

The proxy follows MangaDex's usage rules:

- **Rate limits:** a token bucket keeps API calls to about 5 requests per second, a sliding window keeps `/at-home/server` lookups to 35 per minute (MangaDex allows 40), and a concurrency pool limits image streams.
- **Identification:** a descriptive `User-Agent` that points to this repository.
- **MangaDex@Home reporting:** results of page loads are reported back to the MangaDex@Home network.
- **Caching:** responses are cached with route-specific TTLs, for example 24 hours for tags and 3 minutes for at-home server URLs.
- **Input validation:** IDs and parameters are checked, and the page proxy only fetches from MangaDex@Home hosts, so clients can't make the server fetch arbitrary URLs.

All of these limits and TTLs are set in [`config/site.js`](config/site.js).

### Security

- A per-request Content-Security-Policy with a script nonce (`src/middleware.js`)
- `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy` headers on every response, plus HSTS in production (`next.config.mjs`)
- Every image is served from the same origin through the proxy

## Project structure

```
config/
  site.js            # App name, upstream URLs, rate limits, cache TTLs, content rules
  blocklist.json     # Blocked manga and scanlation group IDs
src/
  app/               # Pages (home, browse, library, series, reader, takedown) and API routes
  components/        # UI components (reader, grids, navbar, filters, ...)
  lib/               # MangaDex client, rate limiter, request queue, validation, storage, theme
  middleware.js      # CSP nonce middleware
tests/               # Vitest unit tests
screenshots/         # Desktop and mobile screenshots
```

## Takedowns

ReadKomi honours removal requests from scanlation groups and copyright holders. Blocked manga and group UUIDs go in `config/blocklist.json`. See the in-app `/takedown` page for details, or [open an issue](https://github.com/Mr-cmd-pip/readkomi/issues/new).

To remove content from the source permanently, contact MangaDex directly.

## Disclaimer

ReadKomi is a non-commercial, unofficial client and is not affiliated with MangaDex. All manga content belongs to its respective creators and scanlation groups.
