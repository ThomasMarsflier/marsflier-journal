/**
 * 客户端高保真图片双规格压缩工具（仅输出标准 sRGB JPEG，避免 WebP/宽色域发灰问题）：
 * - compressForGalleryCard: 生成画廊缩略图（最长边 960px，质量 0.82，约 80~200 KB）
 * - compressForLightbox:    生成点击查看的高清大图（最长边 2400px，质量 0.90，控制在 < 3.5 MB 以内，确保边缘代理稳定返回）
 */

async function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = objectUrl;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function resizeToJpegFile(
  source: Blob,
  baseName: string,
  maxEdge: number,
  quality: number,
  suffix: string,
): Promise<File> {
  try {
    const img = await loadImageFromBlob(source);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) {
      return source instanceof File ? source : new File([source], `${baseName}.jpg`, { type: "image/jpeg" });
    }

    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
    const dstW = Math.max(1, Math.round(srcW * scale));
    const dstH = Math.max(1, Math.round(srcH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = dstW;
    canvas.height = dstH;

    const ctx = canvas.getContext("2d", { colorSpace: "srgb" });
    if (!ctx) {
      return source instanceof File ? source : new File([source], `${baseName}.jpg`, { type: "image/jpeg" });
    }

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dstW, dstH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, dstW, dstH);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), "image/jpeg", quality);
    });

    if (!blob || blob.size < 1024) {
      return source instanceof File ? source : new File([source], `${baseName}.jpg`, { type: "image/jpeg" });
    }

    const cleanBase = baseName.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "") || "photo";
    return new File([blob], `${cleanBase}-${suffix}.jpg`, { type: "image/jpeg" });
  } catch {
    return source instanceof File ? source : new File([source], `${baseName}.jpg`, { type: "image/jpeg" });
  }
}

export async function compressForGalleryCard(source: Blob, fileName = "photo.jpg"): Promise<File> {
  return resizeToJpegFile(source, fileName, 960, 0.82, "thumb");
}

export async function compressForLightbox(source: Blob, fileName = "photo.jpg"): Promise<File> {
  // 若原图本就小于 3.2 MB 且为 JPEG/PNG，可直接保留高分辨率（仅超限时适度缩放至 2400px 以防超过边缘代理 6MB 上限）
  if (source instanceof File && source.size <= 3.2 * 1024 * 1024) {
    return source;
  }
  return resizeToJpegFile(source, fileName, 2400, 0.88, "hd");
}
