import Anthropic from "@anthropic-ai/sdk";
import { generateCharacter } from "@/lib/claude";

// 画像は base64 で受け取る。クライアントで縮小済みだが、サーバー側でも上限を設ける
const MAX_BASE64_LENGTH = 2_000_000; // 約1.5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type AllowedType = (typeof ALLOWED_TYPES)[number];

// 簡易レート制限(インスタンス内のメモリ)。本番ではKV等に置き換える
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 6;
const hits = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

function error(code: string, status: number) {
  return Response.json({ error: code }, { status });
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (rateLimited(ip)) return error("rate_limited", 429);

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
    if (e instanceof Anthropic.RateLimitError) return error("upstream_busy", 503);
    if (e instanceof Anthropic.APIConnectionError) return error("upstream_unreachable", 502);
    console.error("character generation failed", e);
    return error("generation_failed", 500);
  }
}
