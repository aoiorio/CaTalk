import { aiErrorResponse } from "@/lib/ai/errors";
import { generateSpeech } from "@/lib/ai";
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
  // If no voice was detected, do not call the model (the client shows guidance instead)
  if (parsed.data.features.silent) return error("silent", 422);

  try {
    const result = await generateSpeech(parsed.data);
    if (!result.ok) return error(result.reason, 422);
    return Response.json({ speech: result.speech });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
