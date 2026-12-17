# Development guide

How to run, configure, test and extend CaTalk. For what the app is and how it works, see [README.md](README.md).

## Running the app and checking progress

### 1. Run the app

```bash
npm install              # first time only
npm run dev -- -p 3000   # open http://localhost:3000 (a phone-sized window works best)
```

| Screen | URL |
| --- | --- |
| Home (daily bonus, continue) | `/` |
| Meet (photo -> character) | `/meet` |
| Talk (Cat -> Human and Human -> Cat) | `/talk` |
| Collection | `/collection` |

- With no AI key (or when the AI is unavailable), the app switches to **demo mode** (rule-based lines, a demo character and a rule-based cat translator) so you can still play through everything.
- Recording needs microphone permission. Outside `localhost`, HTTPS is required (iPhone Safari, for example).

### 2. Connect an AI (optional)

Put the settings in `.env.local` in the project root (it is git-ignored; `.env.example` is a template).

**Gemini (free tier)**: get a key from [Google AI Studio](https://aistudio.google.com/apikey).

```bash
GEMINI_API_KEY=...
# GEMINI_MODEL=gemini-flash-lite-latest   # optional: pin a specific model
```

**Claude**: requires credit.

```bash
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

- `AI_PROVIDER=gemini|anthropic` chooses explicitly. If unset, Gemini is used when `GEMINI_API_KEY` is present, otherwise Claude.
- The default Gemini model is `gemini-flash-lite-latest`: it answers in 1-2 seconds. `gemini-flash-latest` also works but is several times slower. Requests time out after 20 seconds and a 503 is retried once.
- The free tier has per-minute and per-day request limits (they differ by model). When it is busy you will see a "please wait" message. See the [official rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).
- **Content sent on the free tier may be used by the provider to improve its products** (including your cat photos and the text you type). If you publish this as a service, check the terms and consider a paid tier.

### 3. Quality checks

```bash
npm test                # unit tests (voice features, bond/XP, saved data, cat-speak, Gemini calls)
npx tsc --noEmit        # type check
npm run lint            # ESLint
npm run build           # production build (also lists the routes)
```

### 4. History and branches

```bash
git log --oneline --graph --all     # commits and branches per phase
git status -sb                      # current branch and uncommitted changes
git branch -a                       # all branches
```

## Phases

| # | Content | Branch | Status |
| --- | --- | --- | --- |
| 1 | Foundation (scaffold, design, home) | `feat/plan-pet-voice-translator` | Done |
| 2 | Meet (photo -> character, SVG) | `feat/plan-pet-voice-translator` | Done |
| 3 | Talk (recording, features, `/api/speak`) | `feat/talk-voice-features` | Done |
| 4 | Growth (bond XP, rewards, collection, saving) | `feat/bond-collection` | Done |
| - | Switchable AI: Gemini (free tier) or Claude | `feat/gemini-provider` | Done |
| - | English UI, Human -> Cat translation and cat voice, English / 日本語, saved meows, quests, badges, toys, Lucide icons | `feat/english-cat-speak` | Done |
| - | README overview and this guide | `docs/readme-overview` | Done |
| 5 | Share card (image export, sharing) | - | Not started |
| 6 | Polish (motion, error UX, a11y) | - | Not started |


## Project layout

| Path | What lives there |
| --- | --- |
| `app/` | Next.js App Router pages (`/`, `/meet`, `/talk`, `/collection`), API routes (`/api/character`, `/api/speak`, `/api/catspeak`), icons |
| `components/` | UI: character avatar (SVG), speech bubbles, bond bar, quests, badges, toys, toasts, name editor, language switch |
| `lib/ai/` | AI layer: provider switch (Gemini / Claude), prompts, error codes, tests with a fake Gemini server |
| `lib/audio/` | Recording hook, voice feature extraction, cat voice synthesis |
| `lib/game/` | Bond XP and levels, rewards, quests, badges, toys (pure functions with tests) |
| `lib/i18n/` | English and Japanese messages and the language hook |
| `lib/` | Zod schemas, storage (`localStorage` + IndexedDB), rule-based fallbacks, icon map |

## Conventions

- **Language of the app**: every user-facing string lives in `lib/i18n/messages.ts` with an English and a Japanese entry. A test checks that both languages define the same keys and placeholders.
- **Icons**: Lucide only (`lib/icons.ts` maps game concepts to icons).
- **Game logic stays pure**: it takes a saved cat and returns a new one, so it is easy to test. Screens only call these functions.
- **Next.js version**: this project uses a Next.js version with breaking changes. Read the matching guide in `node_modules/next/dist/docs/` before changing framework-level code (see `AGENTS.md`).
- **Secrets**: keys go in `.env.local` only. It is git-ignored; never commit it.

## Troubleshooting

- After installing a package, if the tests fail with a missing `rolldown` native binding (an npm optional-dependency bug), reinstall cleanly: `rm -rf node_modules package-lock.json && npm install`.
- If `npm run dev` says another dev server is running, use the URL it prints or stop that process first.
