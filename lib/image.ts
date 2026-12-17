const MAX_SIDE = 768;

export type ResizedImage = {
  /** data URL(プレビュー表示用) */
  dataUrl: string;
  /** base64 本体(API送信用) */
  base64: string;
  mediaType: "image/jpeg";
};

/**
 * 画像を縮小して JPEG に再エンコードする。
 * canvas を経由するため EXIF(撮影位置などのメタデータ)は破棄される。
 */
export async function resizeImage(file: File): Promise<ResizedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return { dataUrl, base64: dataUrl.split(",")[1], mediaType: "image/jpeg" };
}
