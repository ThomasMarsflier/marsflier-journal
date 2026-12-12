import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

/**
 * 管理员本地图片上传兜底接口（当 Supabase Storage 超时或网络不可达时自动启用）
 * 写入 public/uploads/，返回可直接渲染的 /uploads/<filename> 路径。
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !isAdminUser(user)) {
        return NextResponse.json({ error: "无权上传（仅限创作者管理员）" }, { status: 403 });
      }
    }

    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "未收到图片文件" }, { status: 400 });
    }

    const rawExt = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "";
    const allowedExt = new Set(["png", "jpg", "jpeg", "webp", "gif", "avif", "svg"]);
    const ext = allowedExt.has(rawExt) ? rawExt : "jpg";

    const bytes = Buffer.from(await file.arrayBuffer());
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const rand = Math.random().toString(36).slice(2, 8);
    const filename = `${Date.now()}-${rand}.${ext}`;
    await writeFile(path.join(uploadsDir, filename), bytes);

    return NextResponse.json({ url: `/uploads/${filename}`, storage: "local" });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "本地图片保存失败" },
      { status: 500 },
    );
  }
}
