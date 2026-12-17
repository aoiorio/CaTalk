import { generateCatSpeak } from "@/lib/ai";
import { aiErrorResponse } from "@/lib/ai/errors";
import { clientIp, rateLimited } from "@/lib/rateLimit";
import { CatSpeakRequestSchema } from "@/lib/schema";

function error(code: string, status: number) {
  return Response.json({ error: code }, { status });
}

/** Human -> cat language: translates the owner's message into cat sounds. */
export async function POST(request: Request) {
  if (rateLimited(`catspeak:${clientIp(request)}`, 20)) return error("rate_limited", 429);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("invalid_json", 400);
  }

  const parsed = CatSpeakRequestSchema.safeParse(body);
  if (!parsed.success) return error("invalid_input", 400);

  try {
    const result = await generateCatSpeak(parsed.data);
    if (!result.ok) return error(result.reason, 422);
    return Response.json({ catSpeak: result.catSpeak });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
