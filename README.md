# CaTalk

うちの子(猫)の写真からキャラクターが誕生し、鳴き声を聞かせると、その子が人間の言葉でおしゃべりするWebゲームアプリ。
※ 猫語の翻訳はエンタメです。

Next.js (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion / AI は **Gemini(無料枠)または Claude** を環境変数で切り替え

## 進捗の見かた

### 1. アプリを動かして見る

```bash
npm install          # 初回のみ
npm run dev -- -p 3000   # http://localhost:3000 を開く(スマホ幅で見るのがおすすめ)
```

| 画面 | URL | フェーズ |
| --- | --- | --- |
| ホーム(デイリー・続きから) | `/` | 1 / 4 |
| 出会い(写真 → キャラ誕生) | `/meet` | 2 |
| 会話(録音 → セリフ・なでなで) | `/talk` | 3 / 4 |
| ずかん(カード・着せ替え・ログ) | `/collection` | 4 |

- AIのキー(`GEMINI_API_KEY` / `ANTHROPIC_API_KEY`)が未設定、またはAPIが使えない場合は、**デモ表示**(ルールベースのセリフ / デモキャラ)で最後まで遊べます。
- 録音にはマイク許可が必要です。`localhost` 以外で試す場合は HTTPS が必要です(iPhone Safari など)。

### 2. AIにつなぐ(任意)

プロジェクト直下の `.env.local` に書きます(git管理されません。雛形は `.env.example`)。
どれも未設定なら**デモ表示**になります。

**Gemini(無料枠で試す場合)** — キーは [Google AI Studio](https://aistudio.google.com/apikey) で発行します。

```bash
GEMINI_API_KEY=...
# GEMINI_MODEL=gemini-flash-latest   # 省略可。モデルを固定したいときに指定
```

**Claude** — 残高(クレジット)が必要です。

```bash
AI_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...
```

- 使うAIは `AI_PROVIDER=gemini|anthropic` で明示できます。未指定なら `GEMINI_API_KEY` があれば Gemini、なければ Claude です。
- 無料枠は1分/1日あたりの回数に上限があり、混み合うと「少し待ってね」の表示になります(上限はモデルごとに異なります。[公式のレート制限](https://ai.google.dev/gemini-api/docs/rate-limits)を確認してください)。
- **無料枠に送った内容は、提供側の改善に使われる場合があります**(猫の写真も対象)。公開サービスにする場合は規約を確認し、有料枠の利用を検討してください。

### 3. 品質チェック

```bash
npm test                # 単体テスト(特徴量抽出・絆/XP・保存データ・Geminiの呼び出し)
npx tsc --noEmit        # 型チェック
npm run lint            # ESLint
npm run build           # 本番ビルド(ルート一覧も出ます)
```

### 4. 開発の履歴・ブランチを見る

```bash
git log --oneline --graph --all     # フェーズごとのコミットとブランチ
git status -sb                      # 現在のブランチと未コミットの変更
git branch -a                       # ブランチ一覧
```

## フェーズ

| # | 内容 | ブランチ | 状態 |
| --- | --- | --- | --- |
| 1 | 土台(雛形・デザイン・ホーム) | `feat/plan-pet-voice-translator` | 完了 |
| 2 | 出会い(写真 → キャラ生成・SVG) | `feat/plan-pet-voice-translator` | 完了 |
| 3 | 会話(録音・特徴量・`/api/speak`) | `feat/talk-voice-features` | 完了 |
| 4 | 育成(絆XP・解放・ずかん・保存) | `feat/bond-collection` | 完了 |
| - | AIをGemini(無料枠)にも切り替え可能に | `feat/gemini-provider` | 実装済み(未コミット) |
| 5 | シェアカード(画像化・共有) | - | 未着手 |
| 6 | 仕上げ(演出調整・エラーUX・a11y) | - | 未着手 |

## プライバシー

- 写真は端末で縮小(EXIF除去)してからキャラ作りにだけ使い、このアプリのサーバーには保存しません(AI提供元へは送信されます)。
- 録音は端末の中だけで解析し、サーバーとAI提供元には「長さ・高さ・音量」などの特徴量だけを送ります。
- 保存データ(キャラ・絆・ずかん)は端末の `localStorage` にだけ残ります。
