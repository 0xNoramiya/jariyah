# AGENTS

## What this app is

Jariyah turns a death announcement into a shared khatam. A family shares one link, each reader takes one part of the Quran, reads it in the app and ends with dua. It began from the Quran Foundation Next.js starter and uses `@quranjs/api`.

Keep changes small, explicit and easy to review.

## Project map

- Route handlers: `src/app/api/**/route.ts` and `src/app/callback/route.ts`.
- Pages: `src/app/**/page.tsx`. Client components: `src/components`.
- Claim rules: `src/lib/memorial.ts`. Database schema: `src/lib/db`, migrations in `db/migrations`.
- Ramadan khatams: `src/lib/ramadan.ts` (pure date arithmetic, shared by server and browser).
- The mushaf: `src/components/living-mushaf.tsx` draws over the painting `public/art/mushaf.webp`. Line positions come from `src/lib/mushaf-art.ts`, shared with the share images in `src/lib/og.tsx`.
- Quran Foundation access: `src/lib/qf` and `src/lib/sdk.ts`.
- The library: `src/lib/qaf/client.ts` is the only door to the Qaf library of classical books. The librarian (Claude choosing passages) is `src/lib/library/agent.ts`; the questions the library page opens on are in `src/lib/library/topics.ts`, and the passage IDs kept for them in `src/lib/library/sheets.json` (`pnpm library:research` fills it).
- For assistants: `src/app/api/mcp/route.ts` (an MCP server) and `src/lib/webmcp.ts` (tools a page offers an assistant in the reader's browser).
- Sessions: `src/lib/session.ts`. Environment: `src/lib/env.ts`.
- Copy: `src/messages/*.json`, one file per language.

## Content rules

- Quran text, translation, tafsir and audio come only from Quran Foundation APIs, at request time. Do not paste Quran text into code, messages, tests or the database. Verse numbers are fine.
- Do not write dua text, tafsir or rulings, and do not generate them with a model. Where the app points to what scholars wrote, it shows their own passages from the library (see "Library and model rules").
- Never say reward is "sent", "transferred" or "delivered" to the deceased. `src/messages/messages.test.ts` enforces this.
- No leaderboards, streaks or lists of who has not finished. Reader names never appear in public state.
- No Quran text on share images.
- Artwork in `public/art` is decoration: no people, no animals, no script. Never add generated calligraphy or generated Quran text, and look at every new image closely for stray letter-like marks before it ships.
- The pages of the painted mushaf are blank. The lines drawn on them are plain strokes and rings that stand for text. Never shape them like letters, and never set Quran text on the drawing.
- Motion is rare and slow, and every animation has a reduced-motion path. No confetti or celebration effects: completion is quiet.
- A new string goes into every language file. `en.json` is the source.

## Library and model rules

- A model searches and selects. It never authors. Nothing a model writes is shown to a reader: no summary, translation, explanation, answer or ruling. The librarian's only result is a list of passage IDs, and the server keeps only IDs the library itself returned in that run (`src/lib/library/library.test.ts` holds this).
- Scholars' passages come only from the Qaf API, at request time, and are shown as returned: in Arabic, whole, under their citation, with a link to the source. Store passage IDs, never passage text. A verse or hadith quoted inside a scholar's passage appears only as part of that passage.
- Every page that shows passages says whose words they are, that scholars differ, that it is not a ruling, and that a search assistant found them and no scholar has reviewed them.
- A question a reader asks is not stored: only its hash, beside the IDs found. The only progress shown while the librarian works is a fixed step kind.
- The announcement helper copies a name and a date out of a pasted message into the form. It never writes a remembrance line, and it never saves: the person creating the page checks every field.
- Every model call is counted against `LIBRARY_DAILY_LIMIT`. The Qaf and Claude keys are server-only, like every other secret.

## Assistants (MCP and WebMCP)

- The MCP server only reads and prepares links. It has no session and changes nothing, which is why it alone makes no origin check. Creating a page, taking a part and finishing one stay with a person, on the page.
- It returns what a visitor with the same link would see: counts and part numbers, never a reader's name, and no list of who has not read.
- A page tool (WebMCP) may fill a form or open a sheet. It never submits one.
- The paid librarian and raw library search are not offered to assistants.

## Ramadan rules

- A part not read on its night stays open. Never write "late", "missed", "behind" or a streak, in any language.
- The app counts nights. It does not say which night is Laylat al-Qadr and adds no hadith or dua text of its own. Verses shown for Ramadan are fetched by number like any other.
- Hijri dates are calculated (Umm al-Qura). The family's confirmed first day of fasting is the only source for which night it is.
- "Reading now" is a count. It never says who is reading, and it is not kept as history.
- The night palette (`.night` in `globals.css`) is for headers and share images. Quran text is always read on paper.

## SDK boundary

- `@quranjs/api/server` is used only in server code. Never import it into a client component.
- Content calls use the app's client-credentials token; User API calls use the signed-in reader's session. Do not mix them.

## Secrets and tokens

Never expose these to browser code, logs, analytics or rendered HTML: client secrets, `SESSION_SECRET`, OAuth access and refresh tokens, sealed cookie values. Tokens are never written to the database.

## Auth behaviour to preserve

- Authorization Code with PKCE, with the `/callback` route doing the exchange.
- `/api/auth/logout` ends the session at Quran ID as well as locally.
- Session cookies stay `httpOnly`, same-site and server-owned.
- A guest session (`POST /api/auth/guest`) has no Quran ID behind it: no tokens, and no User API call is ever made for it. Organiser rights hang on `viewer.account` (Quran ID or guest); `viewer.sub` is a Quran ID only and is what reading credit uses.
- Every state-changing route checks the request's origin.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
