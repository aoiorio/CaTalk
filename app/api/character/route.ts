import { aiErrorResponse } from "@/lib/ai/errors";
import { generateCharacter } from "@/lib/ai";
import { isLang } from "@/lib/i18n/lang";
import { clientIp, rateLimited } from "@/lib/rateLimit";

// The image arrives as base64. The client already downscales it, but the server enforces a limit too
const MAX_BASE64_LENGTH = 2_000_000; // about 1.5 MB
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

  const { image, mediaType, lang } = (body ?? {}) as {
    image?: unknown;
    mediaType?: unknown;
    lang?: unknown;
  };
  if (
    typeof image !== "string" ||
    !ALLOWED_TYPES.includes(mediaType as AllowedType)
  ) {
    return error("invalid_input", 400);
  }
  if (image.length > MAX_BASE64_LENGTH) return error("image_too_large", 413);

  try {
    const result = await generateCharacter(image, mediaType as AllowedType, isLang(lang) ? lang : "en");
    if (!result.ok) return error(result.reason, 422);
    return Response.json({ character: result.character });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
