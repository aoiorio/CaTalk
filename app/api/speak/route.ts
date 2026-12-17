import Anthropic from "@anthropic-ai/sdk";
import { generateSpeech } from "@/lib/claude";
import { clientIp, rateLimited } from "@/lib/rateLimit";
import { SpeakRequestSchema } from "@/lib/schema";

function error(code: string, status: number) {
  return Response.json({ error: code }, { status });
}

export async function POST(request: Request) {
  if (rateLimited(`speak:${clientIp(request)}`, 20)) return error("rate_limited", 429);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("invalid_json", 400);
  }

  const parsed = SpeakRequestSchema.safeParse(body);
  if (!parsed.success) return error("invalid_input", 400);
  // 声が検出できなかった場合はモデルを呼ばない(クライアント側で案内を出す)
  if (parsed.data.features.silent) return error("silent", 422);

  try {
    const result = await generateSpeech(parsed.data);
    if (!result.ok) return error(result.reason, 422);
    return Response.json({ speech: result.speech });
  } catch (e) {
    if (
      e instanceof Anthropic.AuthenticationError ||
      (e instanceof Error && /authentication|api[_ ]key/i.test(e.message))
    ) {
      return error("no_api_key", 503);
    }
    // 残高不足など、こちらでは直せない設定上の問題。利用者にはデモ表示で案内する
    if (e instanceof Anthropic.BadRequestError && /credit balance/i.test(e.message)) {
      console.error("Anthropic API unavailable: credit balance too low");
      return error("ai_unavailable", 503);
    }
    if (e instanceof Anthropic.RateLimitError) return error("upstream_busy", 503);
    if (e instanceof Anthropic.APIConnectionError) return error("upstream_unreachable", 502);
    console.error("speech generation failed", e);
    return error("generation_failed", 500);
  }
}
