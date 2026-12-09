# Jariyah

When someone dies, the people who loved them finish the Quran together.

A family member creates a memorial and shares one link, usually alongside the death notice. Each person who opens it takes one juz, reads it on the page from Quran Foundation text and audio, and ends with a dua from the Quran. A mushaf on the memorial page fills in as parts are finished. Nobody installs anything, and a reader needs no account.

Built for the BuildGood hackathon, Quran track.

## What works

- **Memorial page** with a living mushaf: two facing pages, fifteen bands each. An open part is a faint outline, a part being read has a thin ink line, a finished part turns gold. It updates live for everyone on the page.
- **Claiming a part.** One tap, an optional first name, no account. The claim is a single conditional update in Postgres, so two people can never hold the same part. A reader holds one part at a time. An unfinished part returns to the pool after the claim window (1, 3 or 7 days) and nobody is told.
- **Reading in the app.** The juz opens as 15-line mushaf pages in the QCF V2 page fonts, or verse by verse with translation. Ayah-by-ayah recitation, a short tafsir note on tap, saved position, swipe between pages.
- **Listening.** Someone who cannot read Arabic yet can listen with translation. Listens are counted on their own and never as khatam reading.
- **Dua.** Every reading ends on a screen of Quranic duas with translation and audio. Anyone can open that screen and make dua without reading.
- **Quran ID.** Signing in is needed only to create a memorial. A reader who signs in gets the reading added to their Quran.com activity and reading history.
- **Half-juz khatams.** The family can split the reading into 60 hizb for elderly readers, children or busy people.
- **Reading without a signal.** A reader can keep their part on the device. Pages and fonts are held by a service worker, and a finish made offline is sent when the connection returns.
- **Organiser tools.** Share message in five languages, WhatsApp share, a second message and preview card for the parts still open, QR poster, printable keepsake, notes from readers (shown only if the family approves them), release a part, invite another family member to help manage, close or delete the memorial.
- **Optional days.** If the family chooses day 7, 40, 100 or the anniversary, they get a calendar file for their own phone. Jariyah sends no messages.
- **Sadaqah jariyah link.** The family can attach a LaunchGood campaign they already run. It shows as a link; nothing is created on LaunchGood.
- **Five languages:** Indonesian, English, Malay, Arabic and Urdu, with right-to-left layout, Hijri dates beside Gregorian ones, and a large-text mode.
- **Share card** with the name, the dates and the mushaf's progress. It never carries Quran text.

Not built: surah goals (one surah read N times), masjid pages, and pushed or emailed reminders. The LaunchGood link is a plain link; the LaunchGood API is not called.

## Care taken

Jariyah is built on what every school accepts, dua for the deceased, and leaves the contested question, whether the reward of recitation reaches them, to each reader's own intention.

- The app never says reward is sent or transferred. A test fails the build if any language file mentions reward outside the intention note and the optional dua wording.
- Duas are verses of the Quran served by the Content API (59:10, 14:41, 17:24, 71:28). Neither the app nor an AI model writes dua text, tafsir or rulings.
- One optional, collapsed note shows a wording used by Shafi'i scholars who ask Allah for the like of the reward. **This Arabic wording should be checked by a scholar before launch.**
- No fixed days by default. Reminders for day 7, 40, 100 and the anniversary are off unless the family turns them on, and the form says they are a custom, not a requirement.
- No leaderboard and no list of who has not finished. Readers appear as "a reader"; the family sees a first name only when the reader allows it.
- Only a signed-in family member creates a memorial. There is no cause-of-death field and no photo. Pages are unlisted and marked `noindex`, anyone can report one, and the organiser can close or delete it.
- Completion is quiet: the mushaf is gold, the leaf catches the light once, and a closing dua is offered.
- The artwork carries no people, no animals and no script. Calligraphy and Quran text are never generated: the only Arabic of the Quran on any screen is the text served by Quran Foundation.

The positions this rests on, as summarised in the build plan: Dar al-Ifta Egypt on reciting for the deceased; IslamQA answer 459033 on the early Shafi'i view and the consensus on dua and charity; Al-Risalah (2025) on NU and Muhammadiyah practice in Indonesia; Darul Iftaa Zambia on khatam arranged over WhatsApp.

## Quran content

All Quran text, translation, tafsir, recitation audio and mushaf fonts come from [Quran Foundation](https://quran.foundation) APIs at request time. Nothing is stored in this repository or in the database except verse numbers. Every page credits Quran Foundation in its footer.

| Use | API |
| --- | --- |
| Mushaf pages, words, translation | `GET /content/api/v4/verses/by_page/{page}` |
| Juz and hizb boundaries | `GET /content/api/v4/juzs`, `verses/by_juz/{n}`, `verses/by_hizb/{n}` |
| Duas | `GET /content/api/v4/verses/by_key/{key}` |
| Tafsir note | `GET /content/api/v4/tafsirs/{id}/by_ayah/{key}` |
| Translations, recitations, chapter names | `resources/translations`, `resources/recitations`, `chapters` |
| Sign-in | Quran ID, OAuth2 Authorization Code with PKCE |
| Reading credit | `POST /auth/v1/activity-days`, `POST /auth/v1/reading-sessions` |

## For judges

Open the demo memorial and take any open part as a guest. No account is needed. To try the organiser side, sign in with a Quran ID and choose "Create a memorial".

Quran content is read with the production content client, so all thirty juz and the four dua verses are served. Sign-in runs against Quran ID's pre-live environment until the production user scopes are approved, so use a pre-live Quran ID account. If the app is ever pointed at pre-live for content too, only juz 1 and 2 open and two verses of Surah Al-Baqarah stand in for the duas, because pre-live holds only Surahs 1 and 2.

## Run it

Needs Node 22, pnpm and Docker.

```bash
pnpm install
cp .env.example .env.local      # then fill in the values
docker compose up -d            # Postgres on 127.0.0.1:54329
pnpm db:migrate
pnpm db:seed                    # prints the link to a demo memorial for a fictional name
pnpm dev
```

`.env.local` takes a Quran Foundation client for sign-in (`QF_AUTH_*`), optionally a second one for content (`QF_CLIENT_*`), a `SESSION_SECRET` and a `DATABASE_URL`. Register `http://localhost:3000/callback` as the redirect URI. Secrets stay in `.env.local`, which is not committed.

Checks:

```bash
pnpm lint
pnpm typecheck
pnpm test        # the claim tests run against DATABASE_URL and skip without it
pnpm build
```

When hosting, point a daily schedule at `GET /api/cron/expire` (send `Authorization: Bearer $CRON_SECRET`). Expired claims are also released whenever a memorial is opened, so the schedule only tidies pages nobody is visiting. `DATABASE_URL` must be a direct connection, not a pooled one, for live updates to work.

## How it is put together

- `src/app` has the pages and route handlers. `/m/[slug]` is the memorial, with `read/[part]`, `dua`, `share`, `manage`, `poster` and `keepsake` under it.
- `src/lib/memorial.ts` holds every rule about claiming, finishing, releasing and expiring a part.
- `src/lib/qf` is the only code that talks to the Content and User APIs. `src/lib/sdk.ts` builds the `@quranjs/api` clients.
- `src/lib/events.ts` listens on one Postgres channel per server instance and fans changes out to the pages over server-sent events.
- `public/sw.js` is the service worker for offline reading. It is registered in production builds only.
- `src/lib/session.ts` seals sessions into httpOnly cookies. Quran ID tokens never reach the browser or the database.
- `src/messages` has one file per language. English fills any gap.
- `db/migrations` is plain SQL.

## Tools used

- [Claude Code](https://claude.com/claude-code) wrote the code, working from a written build plan.
- Quran Foundation Content API, User API and Quran ID, through the `@quranjs/api` SDK. The app started from `npx @quranjs/create-app`.
- Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, next-intl.
- Postgres with Drizzle ORM and `postgres`; `LISTEN/NOTIFY` for live updates.
- iron-session for sealed cookies, `next/og` for share cards, `qrcode` for the poster.
- IBM Plex Sans, IBM Plex Serif, IBM Plex Sans Arabic and Noto Naskh Arabic for the interface; QCF V2 page fonts from Quran Foundation for Quran text.
- [Higgsfield](https://higgsfield.ai) made the artwork in `public/art`: the paper grain, the gold leaf, the illuminated medallion, divider and poster frame (GPT Image 2.6), and the short silent film of light through a lattice on the home page (Seedance 2.5, from a generated still). Every image and the film's frames were checked by eye for figures and stray script before use. The film is skipped for readers who ask for reduced motion or data saving.
- Vitest, ESLint, and Playwright for checking screens during development.
- The translations into Indonesian, Malay, Arabic and Urdu were drafted with Claude and need a native reader's review before launch.
