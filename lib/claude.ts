import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { CharacterSchema, sanitizeCharacter, type Character } from "./schema";

// モデルはプランで決めた Sonnet 5.5(画像理解・速度重視)
export const MODEL = "claude-sonnet-5-5";

let client: Anthropic | null = null;
function getClient() {
  // ANTHROPIC_API_KEY(または ant auth login のプロファイル)から自動解決
  client ??= new Anthropic();
  return client;
}

const CHARACTER_SYSTEM = `あなたは「CaTalk」というエンタメアプリのキャラクターデザイナーです。
飼い主が送ってくれた猫の写真から、その子をイメージした「人間のキャラクター」を設計します。
- 猫の毛色・柄・目の色・表情・雰囲気を丁寧に読み取り、色や髪型に反映する
- 性格や口調は、写真の雰囲気(表情・ポーズ・毛並み)から想像してあたたかく作る
- 口調は日本語。かわいくて少しユニークに。他人を傷つける表現や、既存キャラの模倣は避ける
- 猫が写っていない/判別できない場合も、写っているもの(ぬいぐるみ等)から無理なく設計する`;

export type CharacterResult =
  | { ok: true; character: Character }
  | { ok: false; reason: "refusal" | "parse_failed" };

export async function generateCharacter(
  imageBase64: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp",
): Promise<CharacterResult> {
  const response = await getClient().messages.parse({
    model: MODEL,
    max_tokens: 2000,
    system: CHARACTER_SYSTEM,
    output_config: { format: zodOutputFormat(CharacterSchema) },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mediaType, data: imageBase64 },
          },
          {
            type: "text",
            text: "この子をモチーフにしたキャラクターを設計してください。",
          },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") return { ok: false, reason: "refusal" };
  if (!response.parsed_output) return { ok: false, reason: "parse_failed" };
  return { ok: true, character: sanitizeCharacter(response.parsed_output) };
}
