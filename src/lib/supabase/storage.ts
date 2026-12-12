import { createClient } from "@/lib/supabase/client";

const MEDIA_BUCKET = "media";
const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif|svg|bmp|heic|heif)$/i;

async function uploadToLocalFallback(file: File): Promise<{ url?: string; error?: string }> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/admin/upload", {
      method: "POST",
      body: formData,
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      return { error: data.error || `本地保存失败（HTTP ${res.status}）` };
    }
    return { url: data.url };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "本地图片保存异常" };
  }
}

/**
 * 原图直传到 Supabase Storage 的 `media` 桶（不压缩、不转码、不限制图片体积）；
 * 若 Supabase Storage 失败或超时，自动无缝回落到本地 public/uploads/，保留 100% 原始画质与色彩空间。
 */
export async function uploadToMediaBucket(
  file: File,
  folder: "covers" | "inline" | "profile" = "inline",
): Promise<{ url?: string; error?: string; fallbackLocal?: boolean }> {
  const isImage = file.type.startsWith("image/") || IMAGE_EXT_RE.test(file.name);
  if (!isImage) {
    return { error: "仅支持上传图片文件（PNG / JPG / WebP / GIF / AVIF）。" };
  }

  const supabase = createClient();

  if (supabase) {
    try {
      const ext =
        file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
      const rand = Math.random().toString(36).slice(2, 8);
      const path = `${folder}/${Date.now()}-${rand}.${ext}`;

      const uploadPromise = supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
        cacheControl: "31536000",
        upsert: false,
        contentType: file.type || undefined,
      });

      const timeoutPromise = new Promise<{ error: { message: string } }>((resolve) => {
        window.setTimeout(() => {
          resolve({ error: { message: "上传 Supabase Storage 超时" } });
        }, 45000);
      });

      const { error: uploadError } = await Promise.race([uploadPromise, timeoutPromise]);

      if (!uploadError) {
        const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
        return { url: data.publicUrl };
      }
    } catch {
      // 网络断开或跨域超时，进入下方本地兜底
    }
  }

  // Supabase 不可达或超时时，自动无缝回落到本地 public/uploads/
  const localRes = await uploadToLocalFallback(file);
  if (localRes.url) {
    return { url: localRes.url, fallbackLocal: true };
  }

  return {
    error: localRes.error || "图片上传失败，请检查网络或确认 Storage 公开桶 media 已创建。",
  };
}

/**
 * 上传音频文件（MP3 / M4A / OGG / WAV）到 Supabase Storage 的 `media` 桶。
 */
export async function uploadAudioToMediaBucket(
  file: File,
): Promise<{ url?: string; error?: string }> {
  const supabase = createClient();
  if (!supabase) {
    return { error: "尚未配置 Supabase，无法上传音频。" };
  }

  if (!file.type.startsWith("audio/")) {
    return { error: "仅支持上传音频文件（MP3 / M4A / OGG / WAV）。" };
  }

  try {
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "mp3";
    const rand = Math.random().toString(36).slice(2, 8);
    const path = `audio/${Date.now()}-${rand}.${ext}`;

    const { error: uploadError } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
      cacheControl: "31536000",
      upsert: false,
      contentType: file.type,
    });

    if (uploadError) {
      return { error: `音频上传失败：${uploadError.message}` };
    }

    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
    return { url: data.publicUrl };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "音频上传网络异常" };
  }
}

/**
 * 上传背景视频（MP4 / WebM / MOV）到 Supabase Storage 的 `media` 桶。
 */
export async function uploadVideoToMediaBucket(
  file: File,
): Promise<{ url?: string; error?: string }> {
  const supabase = createClient();
  if (!supabase) {
    return { error: "尚未配置 Supabase，无法上传视频。" };
  }

  if (!file.type.startsWith("video/")) {
    return { error: "仅支持上传视频文件（MP4 / WebM / MOV）。" };
  }

  try {
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
    const rand = Math.random().toString(36).slice(2, 8);
    const path = `videos/${Date.now()}-${rand}.${ext}`;

    const { error: uploadError } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
      cacheControl: "31536000",
      upsert: false,
      contentType: file.type,
    });

    if (uploadError) {
      return { error: `视频上传失败：${uploadError.message}` };
    }

    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
    return { url: data.publicUrl };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "视频上传网络异常" };
  }
}
