# CaTalk

うちの子(猫)の写真からキャラクターが誕生し、鳴き声を聞かせると、その子が人間の言葉でおしゃべりするWebゲームアプリ。
※ 猫語の翻訳はエンタメです。

Next.js (App Router) + TypeScript + Tailwind CSS v4 + Framer Motion / AI は Claude API(`claude-sonnet-5-5`)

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

- `ANTHROPIC_API_KEY` が未設定、またはAPIが使えない場合は、**デモ表示**(ルールベースのセリフ / デモキャラ)で最後まで遊べます。
- 録音にはマイク許可が必要です。`localhost` 以外で試す場合は HTTPS が必要です(iPhone Safari など)。

### 2. AIにつなぐ(任意)

プロジェクト直下に `.env.local` を作成します(git管理されません)。

```bash
ANTHROPIC_API_KEY=sk-ant-...
```

### 3. 品質チェック

```bash
npm test                # 単体テスト(鳴き声の特徴量抽出・絆/XP・保存データ)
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
| 4 | 育成(絆XP・解放・ずかん・保存) | `feat/bond-collection` | 実装済み(未コミット) |
| 5 | シェアカード(画像化・共有) | - | 未着手 |
| 6 | 仕上げ(演出調整・エラーUX・a11y) | - | 未着手 |

## プライバシー

- 写真は端末で縮小(EXIF除去)してからキャラ作りにだけ使い、サーバーには保存しません。
- 録音は端末の中だけで解析し、サーバーには「長さ・高さ・音量」などの特徴量だけを送ります。
- 保存データ(キャラ・絆・ずかん)は端末の `localStorage` にだけ残ります。
