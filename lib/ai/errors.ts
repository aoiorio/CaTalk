/** プロバイダーに依存しない、AI呼び出しのエラー。画面側はこのコードだけを見る */
export type AiErrorCode =
  | "no_api_key" // キー未設定・無効 → デモ表示に切り替える
  | "ai_unavailable" // 残高不足・地域制限など、こちらでは直せない問題 → デモ表示
  | "upstream_busy" // レート制限・混雑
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
