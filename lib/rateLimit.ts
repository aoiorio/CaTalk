// 簡易レート制限(インスタンス内のメモリ)。本番ではKV等に置き換える
const WINDOW_MS = 60_000;
const hits = new Map<string, number[]>();

export function rateLimited(key: string, max: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > max;
}

export function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}
