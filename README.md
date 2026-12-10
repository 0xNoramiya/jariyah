<p align="center">
  <a href="https://jariyah-six.vercel.app"><img src="docs/banner.jpg" alt="Jariyah. One link, thirty parts, everyone who loved them reading together." width="100%"></a>
</p>

# Jariyah

When someone dies, the people who loved them finish the Quran together.

**[Open the app](https://jariyah-six.vercel.app)** · **[Watch the demo film](https://youtu.be/C4ApL9j3lL0)** · [A memorial, partly read](https://jariyah-six.vercel.app/m/demo4235a4) · [A Ramadan khatam](https://jariyah-six.vercel.app/m/demo4deaed) · [The library](https://jariyah-six.vercel.app/library)

A family member creates a memorial and shares one link, usually alongside the death notice. Each person who opens it takes one juz, reads it on the page from Quran Foundation text and audio, and ends with a dua from the Quran. A mushaf on the memorial page fills in as parts are finished. Nobody installs anything, and a reader needs no account.

In Ramadan the same link becomes a khatam for someone the family misses, read over the nights of the month: one juz a night, each ending in dua.

Built for the BuildGood hackathon, Quran track.

<p align="center">
  <img src="docs/screenshots/home.webp" alt="The home page in the weeks before Ramadan" width="19%">
  <img src="docs/screenshots/memorial.webp" alt="A memorial page: the painted mushaf with twelve of thirty parts read" width="19%">
  <img src="docs/screenshots/ramadan.webp" alt="A Ramadan khatam under the night sky, on its ninth night" width="19%">
  <img src="docs/screenshots/library.webp" alt="The library: six questions families ask" width="19%">
  <img src="docs/screenshots/share.webp" alt="The share page: the link and a message in five languages" width="19%">
</p>

<p align="center"><sub>The live app on a phone: home, a memorial, a Ramadan khatam, the library, and sharing. The names are fictional.</sub></p>

## Contents

- [Demo film](#demo-film)
- [Try it](#try-it)
- [What works](#what-works)
- [Ramadan](#ramadan)
- [Care taken](#care-taken)
- [Quran content](#quran-content)
- [The library and the model](#the-library-and-the-model)
- [Run it](#run-it)
- [How it is put together](#how-it-is-put-together)
- [Tools used](#tools-used)
- [Licence](#licence)

## Demo film

<p align="center">
  <a href="https://youtu.be/C4ApL9j3lL0"><img src="docs/film-poster.jpg" alt="A frame of the demo film: the mushaf filling in, part by part" width="72%"></a>
</p>

<p align="center"><a href="https://youtu.be/C4ApL9j3lL0">Watch on YouTube</a> (3:56, captioned)</p>

## Try it

The app is live at https://jariyah-six.vercel.app, with two memorials for fictional names:

- an ordinary memorial, partly read: https://jariyah-six.vercel.app/m/demo4235a4
- a Ramadan khatam seen mid-month: https://jariyah-six.vercel.app/m/demo4deaed

Open the demo memorial and take any open part as a guest. No account is needed. The library is at https://jariyah-six.vercel.app/library. To try the organiser side, choose "Create a memorial" and continue as a guest, or sign in with a Quran ID.

Ramadan 1448 begins around 8 February 2027, so a khatam created today shows the weeks before the month: a countdown, and nights to choose. To see the month in progress there is a second demo memorial, seeded as if its first day of fasting was some days ago, so it opens mid-month and moves on a night each evening (the live one was on night 8 on 10 December 2026; `pnpm db:seed ramadan` opens a local one on night 12). That date is demo data written by the seed script. The app itself only accepts a first day within three days of a calculated Ramadan.

Quran content is read with the production content client, so all thirty juz and the four dua verses are served. Sign-in runs against Quran ID's pre-live environment until the production user scopes are approved, so use a pre-live Quran ID account for that path. Guest sign-in needs none. If the app is ever pointed at pre-live for content too, only juz 1 and 2 open and two verses of Surah Al-Baqarah stand in for the duas, because pre-live holds only Surahs 1 and 2.

## What works

- **Memorial page** with a living mushaf: a painted mushaf lying open, fifteen lines to a page, one line for each part. A line not yet read is faint, a line being read is in ink, and a finished line is gilded, with the part's number in the round marker that closes it. It updates live for everyone on the page.
- **Claiming a part.** One tap, an optional first name, no account. The claim is a single conditional update in Postgres, so two people can never hold the same part. A reader holds one part at a time. An unfinished part returns to the pool after the claim window (1, 3 or 7 days) and nobody is told.
- **Reading in the app.** The juz opens as 15-line mushaf pages in the QCF V2 page fonts, or verse by verse with translation. Ayah-by-ayah recitation, a short tafsir note on tap, saved position, swipe between pages.
- **Listening.** Someone who cannot read Arabic yet can listen with translation. Listens are counted on their own and never as khatam reading.
- **Dua.** Every reading ends on a screen of Quranic duas with translation and audio. Anyone can open that screen and make dua without reading.
- **Quran ID, or a guest.** Signing in is needed only to create a memorial. Someone without a Quran ID can continue as a guest instead: the session is kept by that browser and carries no account. A reader who signs in with Quran ID gets the reading added to their Quran.com activity and reading history.
- **Half-juz khatams.** The family can split the reading into 60 hizb for elderly readers, children or busy people.
- **Reading without a signal.** A reader can keep their part on the device. Pages and fonts are held by a service worker, and a finish made offline is sent when the connection returns.
- **Organiser tools.** Share message in five languages, WhatsApp share, a second message and preview card for the parts still open, QR poster, printable keepsake, notes from readers (shown only if the family approves them), release a part, invite another family member to help manage, close or delete the memorial.
- **Optional days.** If the family chooses day 7, 40, 100 or the anniversary, they get a calendar file for their own phone. Jariyah sends no messages.
- **Sadaqah jariyah link.** The family can attach a LaunchGood campaign they already run. It shows as a link; nothing is created on LaunchGood.
- **Five languages:** Indonesian, English, Malay, Arabic and Urdu, with right-to-left layout, Hijri dates beside Gregorian ones, and a large-text mode.
- **Share card** with the name, the dates and the mushaf's progress. It never carries Quran text.
- **Reading now.** A small count of readers who have their part open at that moment, without names.
- **The library.** `/library` opens on six questions families ask (may we read for someone who has died, dua for the dead, completing the Quran together, listening, what continues after death, patience in loss). Each shows what classical scholars wrote, in their own Arabic, as printed, under book, author, volume and page, from the [Qaf](https://qaf.ai) library of more than 8,000 books. The contested question shows all four schools, including the view that the recitation does not reach the dead.
- **Ask the library.** A reader writes a question in any of the five languages. Claude turns it into Arabic searches, looks along the shelves of the four schools, hadith and tafsir, reads around what it finds, and hands back passage IDs. The page then shows those passages from the library. The model's own words are never shown.
- **Paste the announcement.** On the create form, a family member can paste the WhatsApp message and have the name and date filled in for them to check. A name is kept only if those very words are in the message.
- **For assistants.** An MCP server at `/api/mcp` lets an assistant (Claude, ChatGPT, an IDE) read a khatam's progress, fetch the library's passages, and prepare a prefilled link for a family member to confirm. In browsers with WebMCP, the same tools are offered to an in-page assistant, plus one that fills the create form. No tool creates, claims or finishes anything.

Not built: surah goals (one surah read N times), masjid pages, and pushed or emailed reminders. The LaunchGood link is a plain link; the LaunchGood API is not called.

## Ramadan

Ramadan is when a family reads the Quran together, and when an empty place at the table is felt most. From about ten weeks before the month and through it, the home page leads with a khatam read over its nights. Ordinary memorials work as before, all year.

- **A part each night.** The family confirms their first day of fasting. The date is filled in from the calculated Umm al-Qura calendar and can be moved by up to three days, because a community that goes by sighting may begin a day apart. Night 1 goes with juz 1, night 2 with juz 2, and so on; with half-juz parts it is two a night. When the month has 29 nights, the last night carries the rest.
- **Choosing a night ahead.** Relatives can take their night weeks before Ramadan. A part taken early is held until its own night has passed, then returns quietly if it was not read.
- **Tonight.** During the month the memorial page shows the night's number, tonight's part and how it stands. Parts of earlier nights that are still open sit beside it under "Also open". The app has no word for late or missed, and no streaks.
- **The night edition.** The page opens under a night sky. The moon is drawn from the night's number, so it is a thin crescent on night 1 and full at the middle of the month. Two painted lanterns hang beside it. The reading screens stay on paper.
- **Verses of Ramadan.** One tap opens 2:185 and 2:186 with translation and audio, and Surah Al-Qadr as well in the last ten nights. They come from the Content API like every other verse.
- **Reading now.** While someone has their part open, the memorial page says "1 person is reading now". It is a number only and never a name.
- **Sharing.** The invitation speaks of Ramadan instead of a death just announced, the link preview is drawn at night, the poster asks people to take a night, and the share page offers a phone-shaped picture of the mushaf as it stands tonight, for a status or story. None of these carry Quran text.

A night is taken to begin at six in the evening, local time, since the app does not ask where a reader is. Only the first khatam of a memorial follows the nights; a second one in the same month is read freely.

## Care taken

Jariyah is built on what every school accepts, dua for the deceased, and leaves the contested question, whether the reward of recitation reaches them, to each reader's own intention.

- The app never says reward is sent or transferred. A test fails the build if any language file mentions reward outside the intention note and the optional dua wording.
- Duas are verses of the Quran served by the Content API (59:10, 14:41, 17:24, 71:28). Neither the app nor an AI model writes dua text, tafsir or rulings.
- Where a model is used, it searches and selects and never authors. In the library it can only hand back the IDs of passages the library itself returned; the server drops any other ID, and a test holds that line. Every passage page says whose words these are, that scholars differ, that it is not a ruling, and that **the selection was made by a search assistant and has not been reviewed by a scholar**. Passages are in Arabic only: Jariyah does not translate them, because a translation would be the model's words.
- One optional, collapsed note shows a wording used by Shafi'i scholars who ask Allah for the like of the reward. **This Arabic wording should be checked by a scholar before launch.**
- No fixed days by default. Reminders for day 7, 40, 100 and the anniversary are off unless the family turns them on, and the form says they are a custom, not a requirement.
- No leaderboard and no list of who has not finished. Readers appear as "a reader"; the family sees a first name only when the reader allows it.
- Only someone signed in creates a memorial, with Quran ID or as a guest, so every page has a person who can close or delete it. Guest sign-in can be switched off with `GUEST_SIGN_IN=off`. There is no cause-of-death field and no photo. Pages are unlisted and marked `noindex`, anyone can report one, and the organiser can close or delete it.
- Completion is quiet: every line of the mushaf is gold, the gold catches the light once, and a closing dua is offered.
- The artwork carries no people, no animals and no script. Calligraphy and Quran text are never generated: the only Arabic of the Quran on any screen is the text served by Quran Foundation. The pages of the painted mushaf are blank, and the lines the app draws on them are plain strokes and rings, never letter shapes.
- In Ramadan the app counts nights and nothing else. It does not say which night is Laylat al-Qadr, shows no hadith or dua text of its own, and has no countdown to iftar. Hijri dates are calculated, the form says so, and the family's own first day always stands.
- A Ramadan khatam is still for someone who has died. The form asks for the same name and date of passing as any memorial.

The positions this rests on, as summarised in the build plan: Dar al-Ifta Egypt on reciting for the deceased; IslamQA answer 459033 on the early Shafi'i view and the consensus on dua and charity; Al-Risalah (2025) on NU and Muhammadiyah practice in Indonesia; Darul Iftaa Zambia on khatam arranged over WhatsApp.

## Quran content

All Quran text, translation, tafsir, recitation audio and mushaf fonts come from [Quran Foundation](https://quran.foundation) APIs at request time. Nothing is stored in this repository or in the database except verse numbers. Every page credits Quran Foundation in its footer.

| Use | API |
| --- | --- |
| Mushaf pages, words, translation | `GET /content/api/v4/verses/by_page/{page}` |
| Juz and hizb boundaries | `GET /content/api/v4/juzs`, `verses/by_juz/{n}`, `verses/by_hizb/{n}` |
| Duas, verses of Ramadan | `GET /content/api/v4/verses/by_key/{key}` |
| Tafsir note | `GET /content/api/v4/tafsirs/{id}/by_ayah/{key}` |
| Translations, recitations, chapter names | `resources/translations`, `resources/recitations`, `chapters` |
| Sign-in | Quran ID, OAuth2 Authorization Code with PKCE |
| Reading credit | `POST /auth/v1/activity-days`, `POST /auth/v1/reading-sessions` |

## The library and the model

Scholars' passages come from the [Qaf API](https://docs.qaf.ai) at request time. The repository and the database hold passage IDs only, never passage text. A reader's question is not stored: only its hash, beside the IDs found for it, so the same question is not paid for twice.

| Use | API |
| --- | --- |
| Search one shelf (a genre of book), authors who died by 1350 AH | Qaf `POST /v1/search` |
| Read a passage, and the passages printed around it | Qaf `GET /v1/passages/{id}` |
| The librarian: Arabic queries, reading, choosing | Claude Opus 5.5, Messages API with tools |
| Reading a pasted announcement | Claude Opus 5.5, structured output |

The librarian runs in the app's own route (`src/lib/library/agent.ts`), with a budget of searches and readings per question, and a daily limit on model calls for the whole site (`LIBRARY_DAILY_LIMIT`, default 20). A lookup takes about half a minute and costs roughly 30 US cents in tokens. The six fixed topics were found the same way, once, by `pnpm library:research`, and cost nothing to read.

Assistants connect to `https://jariyah-six.vercel.app/api/mcp` (Streamable HTTP, no sign-in). Its tools: `library_topics`, `library_passages`, `khatam_status`, `prepare_khatam`.

## Run it

Needs Node 22, pnpm and Docker.

```bash
pnpm install
cp .env.example .env.local      # then fill in the values
docker compose up -d            # Postgres on 127.0.0.1:54329
pnpm db:migrate
pnpm db:seed                    # prints the link to a demo memorial for a fictional name
pnpm db:seed ramadan 12         # a Ramadan khatam seen on night 12 of the month
pnpm db:seed ramadan soon       # a Ramadan khatam for the coming Ramadan, before it begins
pnpm dev
```

`.env.local` takes a Quran Foundation client for sign-in (`QF_AUTH_*`), optionally a second one for content (`QF_CLIENT_*`), a `SESSION_SECRET` and a `DATABASE_URL`. `GUEST_SIGN_IN=off` removes the guest option. `QAF_API_KEY` turns on the library pages; with `ANTHROPIC_API_KEY` as well, "Ask the library" and the announcement paste appear. Without them those parts are simply absent. Register `http://localhost:3000/callback` as the redirect URI. Secrets stay in `.env.local`, which is not committed.

Checks:

```bash
pnpm lint
pnpm typecheck
pnpm test        # the claim tests run against DATABASE_URL and skip without it
pnpm build
```

When hosting, point a daily schedule at `GET /api/cron/expire` (send `Authorization: Bearer $CRON_SECRET`). Expired claims are also released whenever a memorial is opened, so the schedule only tidies pages nobody is visiting. Live updates listen for Postgres notifications, which a connection pooler does not carry: if `DATABASE_URL` is pooled (as on Neon), set `DATABASE_URL_UNPOOLED` to the direct connection as well.

## How it is put together

- `src/app` has the pages and route handlers. `/m/[slug]` is the memorial, with `read/[part]`, `dua`, `share`, `manage`, `poster` and `keepsake` under it.
- `src/lib/memorial.ts` holds every rule about claiming, finishing, releasing and expiring a part.
- `src/components/living-mushaf.tsx` draws the khatam's lines over the painting in `public/art/mushaf.webp`. Where each line sits is worked out in `src/lib/mushaf-art.ts`, which the share images use too.
- `src/lib/ramadan.ts` is the date arithmetic for Ramadan khatams: which night it is, which parts are tonight's, and the moon's phase. It has no side effects and runs on the server and in the browser.
- `src/lib/qf` is the only code that talks to the Content and User APIs. `src/lib/sdk.ts` builds the `@quranjs/api` clients.
- `src/lib/qaf/client.ts` is the only code that talks to the Qaf library. `src/lib/library` holds the librarian (`agent.ts`), the fixed topics and the passage IDs kept for them (`topics.ts`, `sheets.json`), the announcement reader, and the daily count and question cache (`store.ts`).
- `src/app/api/mcp/route.ts` is the MCP server; `src/lib/webmcp.ts` registers a page's own tools where the browser supports WebMCP.
- `src/lib/events.ts` listens on one Postgres channel per server instance and fans changes out to the pages over server-sent events.
- `public/sw.js` is the service worker for offline reading. It is registered in production builds only.
- `src/lib/session.ts` seals sessions into httpOnly cookies. Quran ID tokens never reach the browser or the database. A guest session holds a random id and nothing else.
- `src/messages` has one file per language. English fills any gap.
- `db/migrations` is plain SQL.

## Tools used

- [Claude Code](https://claude.com/claude-code) wrote the code, working from a written build plan.
- Quran Foundation Content API, User API and Quran ID, through the `@quranjs/api` SDK. The app started from `npx @quranjs/create-app`.
- [Qaf API](https://docs.qaf.ai) for classical scholars' passages, and the Claude API (`@anthropic-ai/sdk`, Claude Opus 5.5) for the librarian and the announcement reader.
- `mcp-handler` and `@modelcontextprotocol/server` for the MCP server and its WebMCP bridge.
- Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, next-intl.
- Postgres with Drizzle ORM and `postgres`; `LISTEN/NOTIFY` for live updates.
- iron-session for sealed cookies, `next/og` for share cards, `qrcode` for the poster.
- IBM Plex Sans, IBM Plex Serif, IBM Plex Sans Arabic and Noto Naskh Arabic for the interface; QCF V2 page fonts from Quran Foundation for Quran text.
- [Higgsfield](https://higgsfield.ai) made the artwork in `public/art`: the open mushaf with its blank illuminated pages, the paper grain, the gold leaf, the illuminated medallion, divider and poster frame (GPT Image 2.6), and the short silent film of light through a lattice on the home page (Seedance 2.5, from a generated still). For Ramadan it also made the same room at night with its own short film, the painted lantern and the star field. Every image and the films' frames were checked by eye for figures and stray script before use. The films are skipped for readers who ask for reduced motion or data saving.
- Vitest, ESLint, and Playwright for checking screens during development.
- The demo film was put together with HyperFrames from captures of the running app. Its narration is a synthetic voice (ElevenLabs), and its paintings and music were generated with Higgsfield. The one recitation heard in it is the app's own audio from Quran Foundation.
- The translations into Indonesian, Malay, Arabic and Urdu were drafted with Claude and need a native reader's review before launch.

## Licence

The code is released under the [MIT licence](LICENSE). Quran text, translations, tafsir and recitations belong to Quran Foundation and their publishers, and the scholars' passages to the Qaf library and its sources; none of them is in this repository.
