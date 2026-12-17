import Anthropic from "@anthropic-ai/sdk";
import { generateCharacter } from "@/lib/claude";
import { clientIp, rateLimited } from "@/lib/rateLimit";

// 画像は base64 で受け取る。クライアントで縮小済みだが、サーバー側でも上限を設ける
const MAX_BASE64_LENGTH = 2_000_000; // 約1.5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type AllowedType = (typeof ALLOWED_TYPES)[number];

function error(code: string, status: number) {
  return Response.json({ error: code }, { status });
}

export async function POST(request: Request) {
  if (rateLimited(`character:${clientIp(request)}`, 6)) return error("rate_limited", 429);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("invalid_json", 400);
  }

  const { image, mediaType } = (body ?? {}) as {
    image?: unknown;
    mediaType?: unknown;
  };
  if (
    typeof image !== "string" ||
    !ALLOWED_TYPES.includes(mediaType as AllowedType)
  ) {
    return error("invalid_input", 400);
  }
  if (image.length > MAX_BASE64_LENGTH) return error("image_too_large", 413);

  try {
    const result = await generateCharacter(image, mediaType as AllowedType);
    if (!result.ok) return error(result.reason, 422);
    return Response.json({ character: result.character });
  } catch (e) {
    // キー未設定は SDK が一般 Error(認証方法を解決できない)で投げる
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
    console.error("character generation failed", e);
    return error("generation_failed", 500);
  }
}
