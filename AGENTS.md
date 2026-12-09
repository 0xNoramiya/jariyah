# AGENTS

## What this app is

Jariyah turns a death announcement into a shared khatam. A family shares one link, each reader takes one part of the Quran, reads it in the app and ends with dua. It began from the Quran Foundation Next.js starter and uses `@quranjs/api`.

Keep changes small, explicit and easy to review.

## Project map

- Route handlers: `src/app/api/**/route.ts` and `src/app/callback/route.ts`.
- Pages: `src/app/**/page.tsx`. Client components: `src/components`.
- Claim rules: `src/lib/memorial.ts`. Database schema: `src/lib/db`, migrations in `db/migrations`.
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
- Motion is rare and slow, and every animation has a reduced-motion path. No confetti or celebration effects: completion is quiet.
- A new string goes into every language file. `en.json` is the source.

## SDK boundary

- `@quranjs/api/server` is used only in server code. Never import it into a client component.
- Content calls use the app's client-credentials token; User API calls use the signed-in reader's session. Do not mix them.

## Secrets and tokens

Never expose these to browser code, logs, analytics or rendered HTML: client secrets, `SESSION_SECRET`, OAuth access and refresh tokens, sealed cookie values. Tokens are never written to the database.

## Auth behaviour to preserve

- Authorization Code with PKCE, with the `/callback` route doing the exchange.
- `/api/auth/logout` ends the session at Quran ID as well as locally.
- Session cookies stay `httpOnly`, same-site and server-owned.
- Every state-changing route checks the request's origin.

## Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
