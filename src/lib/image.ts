// ─── Client-side image downscaling (browser only) ───────────────────────────
// Phone camera photos are 4–8 MB; base64 adds ~33%, which blows past Vercel's
// 4.5 MB request-body limit. Every image upload must go through this first.

/** Downscale to `maxDim` px on the long side and re-encode as JPEG.
 *  Returns a data URL (`data:image/jpeg;base64,...`). */
export async function resizeImage(file: Blob, maxDim = 1280, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL("image/jpeg", quality)
}

/** Splits a data URL into its MIME type and raw base64 payload. */
export function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataUrl)
  return m ? { mimeType: m[1], base64: m[2] } : { mimeType: "image/jpeg", base64: dataUrl }
}
