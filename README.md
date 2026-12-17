# CaTalk

**Your cat's voice, in human words.**

CaTalk is a playful web app that makes you a little closer to your cat. Take a photo and a human character inspired by your cat is born. Let the character hear your cat's meow and they answer in words, or tell them something and hear it translated into cat language, with a synthesized cat voice.

> Cat translation is just for fun. It is entertainment, not science and not veterinary advice.

## Features

| Feature | What it does |
| --- | --- |
| **Meet your cat** | A photo becomes a character: coat colors, eye color, hairstyle, personality and way of speaking are read from the photo by AI and drawn as an SVG avatar. |
| **Cat to Human** | Record a meow. Its length, pitch, loudness and rhythm are analyzed on your device, and the character turns them into a line and a mood. |
| **Human to Cat** | Type a message and get it back as cat sounds (*Mrrrow? Prrr-prrt! Mew~*) with a stage direction. It is also played aloud in a cat voice synthesized in your browser. |
| **Meow collection** | Save a recorded meow together with what it means, and play it back later. |
| **Bond and growth** | Chatting and petting raise your bond level, with a daily bonus and streaks. Levels unlock accessories, backgrounds and rank titles. |
| **Daily quests and badges** | Four quests a day pay bonus XP. Thirteen badges reward milestones. |
| **Cat toys** | The more messages you translate into cat language, the more toys your cat owns. |
| **Mood cards** | Eight moods to discover, each with a card in the collection. |
| **Rename and language** | Rename your cat any time. The whole app and the AI's writing switch between English and 日本語. |

## Screens

| Screen | Path |
| --- | --- |
| Home: daily bonus, quests, continue | `/` |
| Meet: photo to character | `/meet` |
| Talk: Cat to Human and Human to Cat | `/talk` |
| Collection: mood cards, meows, toys, quests, badges, dress-up | `/collection` |

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | [Next.js](https://nextjs.org) 16 (App Router, Route Handlers) and React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Motion | Framer Motion |
| Icons | [Lucide](https://lucide.dev) (`lucide-react`) |
| AI | Google Gemini (`@google/genai`, free tier friendly) or Anthropic Claude (`@anthropic-ai/sdk`), switchable with environment variables |
| Validation | Zod (request validation and structured AI output) |
| Audio | Web Audio API (synthesis and analysis), `MediaRecorder` (recording) |
| Storage | `localStorage` for game data, IndexedDB for saved recordings |
| Testing | Vitest, ESLint |

## How it works

1. **Photo to character.** The photo is downscaled in your browser (location data is removed), then sent to the AI, which returns a structured character design validated with Zod.
2. **Meow to words.** The recording never leaves your device. The browser extracts a few numbers (duration, number of calls, pitch, contour, loudness) and only those are sent to the AI, which writes a line in the character's voice.
3. **Words to meow.** The AI translates your message into cat sounds only. The text is cleaned so nothing but cat sounds remains, then the browser plays it with oscillators and filters; punctuation and mood shape pitch, length and loudness.
4. **No AI, no problem.** Without an API key, or when the AI is unavailable, rule-based fallbacks keep everything playable in demo mode.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:3000 in a phone-sized window. To use a real AI, copy `.env.example` to `.env.local` and add a key. The full setup, test commands and project layout are in [DEVELOPMENT.md](DEVELOPMENT.md).

Recording needs microphone permission, which browsers only allow on `localhost` or over HTTPS.

## Privacy

- Your photo is downscaled on your device and used only to create the character. It is sent to the AI provider, and this app does not store it on a server.
- Recordings are analyzed on your device. Only the extracted features, never the audio, go to the server and the AI provider.
- A recording is saved only when you tap "Save to collection". It stays in your browser (IndexedDB) and can be deleted from the collection.
- Text you type for Human to Cat is sent to the AI provider to be translated.
- The cat voice is synthesized on your device.
- Game data (character, bond, collection) and your language choice stay in your browser.
- On the free tier of some AI providers, content may be used to improve their products. Check the provider's terms before publishing this as a service.

## License

No license has been chosen yet.
