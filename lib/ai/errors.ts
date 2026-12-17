/** Provider-agnostic errors for AI calls. The UI only looks at these codes. */
export type AiErrorCode =
  | "no_api_key" // key missing or invalid -> switch to demo mode
  | "ai_unavailable" // out of credit, region limits, etc. -> demo mode
  | "upstream_busy" // rate limited or overloaded
  | "upstream_unreachable"
  | "generation_failed";

const STATUS: Record<AiErrorCode, number> = {
  no_api_key: 503,
  ai_unavailable: 503,
  upstream_busy: 503,
  upstream_unreachable: 502,
  generation_failed: 500,
};

export class AiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    message?: string,
    options?: { cause?: unknown },
  ) {
    super(message ?? code, options);
    this.name = "AiError";
  }
}

export function aiErrorResponse(e: unknown) {
  const err = e instanceof AiError ? e : new AiError("generation_failed", undefined, { cause: e });
  if (err.code === "generation_failed") console.error("AI generation failed", e);
  else console.error(`AI unavailable (${err.code}): ${err.message}`);
  return Response.json({ error: err.code }, { status: STATUS[err.code] });
}
