# CCS Club website

The CCS (Computer / Communication / Security) Club site for `sict-ccs.club`.

## Stack

- Next.js 16 App Router with Turbopack
- React 19 and TypeScript
- Plain CSS: `src/app/globals.css` imports the per-area files in
  `src/app/styles/` in a fixed order, so later files override earlier ones

## Run locally

Use Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use `localhost`, not
`127.0.0.1`, so the development origin and the canvas logo behave as expected.

Quality checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

`npm run build` checks that every gallery photo has a non-empty caption and alt
text in both locales before compiling the site. Run that check alone with
`npm run check:gallery`.

Browser regression tests run against the production build at desktop, tablet
and phone widths:

```bash
npx playwright install chromium --only-shell
npm run test:e2e
```

The browser test server uses dummy credentials and temporary event and Facebook
post files, never the files in `data/`. It covers navigation, language switching, the gallery
viewer, login, draft recovery after session expiry, event conflicts and CRUD.
Visual regressions also check server-error retry, contrast over a worst-case
hero background, inactive year counts, 44px admin targets, light native controls,
gallery lead sizing, narrow programme rows, the desktop About-page budget,
light page layers and the event archive grid. Every archived event and every
post shows at once in a grid; each event opens full details, and each post
its full text, in a keyboard-dismissable dialog.
Recovery tests corrupt and restore only the isolated test store; their expected
server-error logs do not indicate a failure when the tests pass.
Unit tests cover gallery validation, event writes and revisions, sessions,
origin checks and request limits.

The pixel-contrast tests use `sharp`. If an installed system libvips causes npm
to attempt a native source build, use `SHARP_IGNORE_GLOBAL_LIBVIPS=1 npm ci` to
install the prebuilt binaries instead.

## Routes

- `/`: bilingual scrolling landing page: a particle-field hero, a moving wall
  of member photos, the club in one sentence with its numbers, the three
  programs, the current or latest event, the latest Facebook posts and the
  join call
- `/about`: the club's story, its statistics, photographs of members at real
  events, the programs it runs, and the join call
- `/events`: compact event archive with featured, upcoming and year-filtered
  past events
- `/posts`: Facebook Page posts explicitly selected by a site admin
- `/admin`: private event and Facebook-post publishing interface; it is never indexed

## Publishing events without editing source

The public `/events` page moves an event's status forward from its dates in
Ulaanbaatar time: it shows as ongoing from its start date and as ended after
its last day, even if nobody edits it. An admin can still mark an event ended
early; dates never move a status backwards.

The admin area stores validated event records in `data/events.json`. A club
administrator can create, edit and delete events through `/admin`; the public
`/events` page reads the current file at request time.

Configure these server-side environment variables before using `/admin`:

```dotenv
ADMIN_PASSWORD=
ADMIN_SESSION_SECRET=
```

Generate a real password and a random session secret locally, for example:

```bash
node -e 'console.log(require("crypto").randomBytes(32).toString("base64url"))'
```

`ADMIN_PASSWORD` must be at least 12 characters and `ADMIN_SESSION_SECRET` at
least 32 characters. Do not deploy the blank/example values. Serve the admin
over HTTPS in production. The session is an HTTP-only, SameSite=Strict signed
cookie and expires after eight hours; changing
either credential invalidates existing sessions. Mutating requests also require
a same-origin `Origin` header. The origin check uses the request's Host header
rather than Next.js's internal hostname. A reverse proxy must preserve the
public Host header and provide the correct forwarded protocol.
The API validates every field server-side and
accepts only local image paths under `/public/events`; there is no upload
endpoint.

If a session expires while editing, the login form replaces the editor without
reloading. Signing in again restores the draft, including its revision, so
concurrent edits still produce a conflict rather than silently overwriting
changes. The draft stays only in the current tab's memory; do not reload or
close the tab before saving. Navigation warnings remain active during login.
Signing out deliberately discards the draft after confirmation.

With file storage, set `EVENTS_FILE_PATH` when the persistent event file is
mounted somewhere other than `data/events.json`. See [Storage](#storage).

## Publishing selected Facebook posts

`/posts` shows Page-post snapshots chosen in `/admin` in the selected-post
grid. It also shows recent Page posts containing `#ccsinfo` in the
Information section, whether or not an administrator selected them. The automatic check scans the Page's 25 most recent posts. Keep older
tagged posts selected if they must remain in Information. The marker stays in
the original Facebook text. The Page connection is configured as a server-side
secret below.

Configure the Page connection as deployment secrets, never browser variables:

```dotenv
FACEBOOK_PAGE_ID=110700467422954
FACEBOOK_PAGE_ACCESS_TOKEN=
```

The server calls Graph API `v26.0` and the Page's `published_posts` endpoint
with only `id`, `message`, `created_time`, `permalink_url`, and `full_picture`.
The Page access token is used only by server code and is never returned by an
API route or embedded in browser JavaScript. Recent Page results are cached in
the server instance for five minutes; an admin refresh deliberately bypasses
that cache. Stored text is rendered as text, and any selected post image is
fetched through the same-origin image route rather than loading Facebook's
scripts in the visitor's browser.

The app does not publish to Facebook or refresh Page tokens automatically.
Keep a currently authorized Page token in the deployment secret manager, test
it with the protected refresh control after deployment, and rotate it whenever
it expires, is revoked, or may have been exposed. Do not use a `NEXT_PUBLIC_`
name for either Facebook setting.

With file storage, set `FACEBOOK_POSTS_FILE_PATH` when the selected-post file is
mounted somewhere other than `data/facebook-posts.json`.

### Storage

Events and selected Facebook posts are each one JSON document, stored in one of
two places:

- **Postgres (production).** Set `DATABASE_URL` to a Postgres connection string,
  such as the pooled string from Neon or the Vercel Neon integration. The app
  creates a `site_documents` table on first use. Writers are serialized with a
  Postgres advisory lock, so edits stay atomic across serverless instances and
  persist across redeploys.
- **JSON files (local development, tests, single-host deployments).** With no
  `DATABASE_URL`, the app reads and writes `data/events.json` and
  `data/facebook-posts.json`, or the paths in `EVENTS_FILE_PATH` and
  `FACEBOOK_POSTS_FILE_PATH`. This needs a persistent writable filesystem and a
  single writer process, so it does not work on Vercel.

When `DATABASE_URL` is set the file paths are ignored. A database with no
stored document yet starts from the bundled `data/events.json` and
`data/facebook-posts.json`, so a first deploy shows the existing content with no
separate import step. After the first admin save the database is the source of
truth, and later edits to those files in the repository no longer apply.

To run the Postgres store tests, point `TEST_DATABASE_URL` at a disposable
database. The tests delete every row in `site_documents`, so never use a
database that holds real content:

```bash
TEST_DATABASE_URL=postgres://postgres@localhost:5432/ccs_test npm test
```

The login limiter is still process-local. If the app sits behind a proxy,
configure the proxy to replace forwarded client-IP headers, and use shared
rate-limit storage when running more than one instance. Cover images are not
uploaded through the admin: a new image still has to be added under
`public/events/` and deployed before an event can reference it.

## Design decisions

Design read: a bilingual student security club site for MUST students: light,
open and large, with motion that makes the club feel active. The look takes
its cues from `antigravity.google` (a white ground, big light-weight headings,
pill buttons, rounded media, a particle-field hero and a giant footer
wordmark), carried out in the club's own name, logo and colours rather than
Google's.

- Palette: a white ground with near-black ink (`#121317`) and pale cool-grey
  panels (`#f8f9fc`, `#f1f3f8`, `#e8ebf2`); the logo's own blue and green are
  the accents. There is no black background anywhere.
- The header is a floating glass pill, pinned 12px from the top on every
  page. `body` clips sideways overflow with `overflow-x: clip`, not `hidden`:
  `hidden` makes the body a scroll container and the sticky header then
  scrolls away with the page.
- The particle fields (`src/components/motion/particle-field.tsx`) use the
  logo's blue and green. With `logo`, the dashes also fly in and
  settle into the CCS shield, sampled at run time from `public/ccs-logo-96.webp` (a 96px copy of
  `ccs-logo.png`, which is 592px and 56KB; every on-page use is 30–48px)
  (dark pixels become dashes along the outline and circuit lines, coloured
  pixels a light hatch). It shows on About, Posts and the join panel at 900px
  and wider; Events keeps plain rings because its numbers fill that space.
  If the logo file changes, the pattern follows. Text green is the darker
  `#007a35`, which keeps 4.5:1 on every panel; the bright `#00c950` is only for
  marks and large text.
- Golos Text is loaded as a variable font so text can sit at weight 450 and headings at 600–650. The event archive uses compact
cards and year filters because the content is an archive, not a marketing
funnel. The layout uses real event content, local event imagery, and
photographs of actual members rather than decorative illustration.

### Motion

- Smooth scrolling comes from [Lenis](https://github.com/darkroomengineering/lenis)
  (`src/components/motion/smooth-scroll.tsx`). Dialogs pause it, and nested
  scrollers opt out with `data-lenis-prevent`.
- `Reveal`, `CountUp` and `Marquee` in `src/components/motion/` handle scroll
  reveals, numbers counting up and the drifting photo rows. Content is hidden
  only after hydration and only below the fold, so the server HTML and
  no-JavaScript visitors see everything.
- Links between pages use `TransitionLink`
  (`src/components/motion/transition-link.tsx`), which starts a browser view
  transition from the click and waits (at most 600ms) for the new route to
  commit. A root `<ViewTransition>` was tried and dropped: it briefly showed
  streamed content twice on first loads. First loads, hash links and browser
  back/forward are instant.
- Anyone with `prefers-reduced-motion: reduce` gets a still site: no smooth
  scrolling, reveals, counting, drifting rows, moving particles or page
  crossfades. The final numbers and every photo stay visible.
- The particle fields follow the pointer, and pause whenever they are off
  screen or the tab is hidden.

## Statistics ownership

The public totals live in `src/data/club-stats.json`. They are based on the
CCS 2025-2026 annual report, slides 2, 18, 22, and 36. The CCS club secretary
or appointed activity lead should review the file whenever a new semester
report is approved.

## Content and translations

Site copy lives in `src/app/i18n.ts`; add every string to both `en` and `mn`.
Event records are in `data/events.json` and include English/Mongolian titles,
summaries, locations and formats.

Keep original event artwork in `events/`; optimized WebP covers ship from
`public/events/` and are referenced by their local path in `data/events.json`.
Do not hotlink Google Drive files: Drive URLs can break and may expose private
permissions. Only publish images that the club has permission to share.

## Photographs

`gallery/` holds the club's full-resolution source photography. It sits outside
`public/`, so Next.js never serves it and it costs nothing at runtime.

The About page currently uses the MNSEC lead photograph. The cropped,
compressed WebP versions live in `public/gallery/` and are generated, not
hand-edited; the gallery archive page is temporarily unavailable:

```bash
node scripts/build-gallery.mjs
```

Edit the `plates` list in `src/data/gallery.json` to add, replace or resize a
photo, then re-run the script. Each entry names a source file, a target width and
the aspect ratio the layout uses. Optional per plate: `lead` for the full-width
one, `feature` to put it in the `/about` highlight band, and `position` to
override the crop anchor. The script reports the size saved for each image; source
JPEGs run 1-3 MB and the shipped WebP total is about 270 KB.

The set is ordered newest first. The grid is flex with a `flex-basis` floor, so a
short final row shares the width rather than leaving a hole, and adding a photo
cannot recreate that problem.

### About photograph

`/about` uses one reading column at every width: introduction, MNSEC photo,
story, then a vertical list of four club facts. Its width is capped so the image
and prose stay within the same readable measure. The `/gallery` archive page is
temporarily unavailable; its source data, image assets, and copy checks remain
in place.
The three club-designed posters (2020 and 2022, which carry their own printed
date frames) remain in the source set rather than the About highlight. Change
the selection by toggling `feature` in the spec.

`banksec-6-2025` in the gallery and the BANKSEC #6 cover on `/events` are two
different frames of the same group shot. The `/events` cover is the wider one with
the conference table in frame. Left as two frames rather than one, so a visitor
moving between the pages is not looking at the identical picture twice.

### Gallery copy and publication status

Captions and alt text live in `src/app/i18n.ts` under `gallery.items`, keyed by
plate id. Both the site build and the photo generation script validate the
actual dictionaries, not their source formatting, and reject missing or blank
captions and alt text in either locale.

The Mongolian and English captions and alt text were checked against all eighteen
source photographs. Where a name, date, result, or role was not visible or
otherwise corroborated, the copy was changed to describe the scene without
claiming it. The evidence notes are in
`anti-slop/gallery-copy-review.md`.

On 2026-09-29, the requester confirmed that all eighteen photographs currently
selected for the gallery are approved for publication.

Two additional sources remain held back under `omitted` in the spec. The
confirmation for the eighteen selected photographs does not cover those two;
their publication permission needs separate confirmation before either is added.

The founding date and organization description follow the [club's About page](https://www.sict-ccs.club/about-us).
Public contact details and social links follow the [club's official site](https://www.sict-ccs.club/).
The SICT CTF 2022 cover comes from the [club's archived event report](https://www.sict-ccs.club/news/67b2343dbdce815b2ea67deb).
The MUST-CTF 2023 cover comes from [MUST's event report](https://must.edu.mn/en/news/11132).
The MUST-CTF 2024 dates and participation figures follow [MUST's event report](https://must.edu.mn/en/news/11688).

## Security notes

- Never commit `.env.local`, passwords, session secrets, Facebook Page access
  tokens, Google cookies, or identity/banking documents.
- If Google session cookies were ever pasted into a chat or ticket, revoke them
  at [Google account permissions](https://myaccount.google.com/permissions)
  and change the account password.
- The admin API is not a public content endpoint: unauthenticated reads and
  writes are rejected.
