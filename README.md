# CaTalk

Snap a photo of your cat and a character is born. Play your cat's meow and the character translates it into human words, or tell the character something and hear it in cat language.
*Cat translation is just for fun.*

Next.js (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion. The AI is **Gemini (free tier) or Claude**, switchable with environment variables.

## Features

| Feature | Where | What it does |
| --- | --- | --- |
| Meet your cat | `/meet` | Photo -> a character inspired by your cat (colors, hairstyle, personality, way of speaking) |
| **Cat -> Human** | `/talk` | Record a meow; features (length, pitch, loudness...) are analyzed on your device and the character turns them into a line |
| **Human -> Cat** | `/talk` (second tab) | Type what you want to say; the character translates it into cat sounds (*Mrrrow? Prrr-prrt! Mew~*) with a stage direction and a mood. The translation is also *played* in a synthesized cat voice (Web Audio, no audio files; shaped by punctuation and mood) |
| **Rename** | `/talk`, `/collection` | Tap the cat's name (✎) to rename them |
| **Languages** | Home, `/collection` | English and 日本語. Switches the UI and the language the AI writes in |
| **Meow collection** | `/collection` | Save a recorded meow with its meaning (up to 20) and play it back later |
| **Daily quests** | Home, `/collection` | Four quests a day (chat, translate, pet, save a meow) that pay bonus XP |
| **Badges & ranks** | `/collection` | 13 badges and a rank title for each bond level |
| Bond & rewards | `/talk`, `/` | Chatting and petting raise your bond level and unlock accessories and backgrounds |
| Collection | `/collection` (book icon) | Tabs: mood cards, saved meows, quests, badges, dress-up |

## Seeing the progress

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
| - | English UI + Human -> Cat translation | `feat/english-cat-speak` | Implemented (uncommitted) |
| 5 | Share card (image export, sharing) | - | Not started |
| 6 | Polish (motion, error UX, a11y) | - | Not started |

## Icons

All icons come from [Lucide](https://lucide.dev) (`lucide-react`). Game concepts are mapped to icons in `lib/icons.ts`.

## Privacy

- Your photo is downscaled on your device (EXIF removed) and used only to create the character. This app does not store it on a server (it is sent to the AI provider).
- Recordings are analyzed on your device. The server and the AI provider receive just the features (length, pitch, loudness and so on), never the audio.
- Text you type for Human -> Cat is sent to the AI provider to be translated.
- The cat voice is synthesized on your device; no audio is downloaded or uploaded.
- Recordings are never uploaded. They are saved (in this browser's IndexedDB) only when you tap "Save to collection", and can be deleted from the collection.
- Your language choice is saved in `localStorage`.
- Saved data (character, bond, collection) stays in your browser's `localStorage`.
