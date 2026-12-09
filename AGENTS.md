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
- Sessions: `src/lib/session.ts`. Environment: `src/lib/env.ts`.
- Copy: `src/messages/*.json`, one file per language.

## Content rules

- Quran text, translation, tafsir and audio come only from Quran Foundation APIs, at request time. Do not paste Quran text into code, messages, tests or the database. Verse numbers are fine.
- Do not write dua text, tafsir or rulings, and do not generate them with a model.
- Never say reward is "sent", "transferred" or "delivered" to the deceased. `src/messages/messages.test.ts` enforces this.
- No leaderboards, streaks or lists of who has not finished. Reader names never appear in public state.
- No Quran text on share images.
- Artwork in `public/art` is decoration: no people, no animals, no script. Never add generated calligraphy or generated Quran text, and look at every new image closely for stray letter-like marks before it ships.
- The pages of the painted mushaf are blank. The lines drawn on them are plain strokes and rings that stand for text. Never shape them like letters, and never set Quran text on the drawing.
- Motion is rare and slow, and every animation has a reduced-motion path. No confetti or celebration effects: completion is quiet.
- A new string goes into every language file. `en.json` is the source.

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
