import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
    return NextResponse.json({ error: "服务未连接" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "请先登录后再上传图片" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "无效的上传请求" }, { status: 400 });
  }

  const file = formData.get("file");
  const kind = String(formData.get("kind") || "post").replace(/[^a-z]/g, "") || "post";

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "请选择图片文件" }, { status: 400 });
  }
  if (!file.type.startsWith("image/")) {
    return NextResponse.json({ error: "仅支持上传图片格式" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "单张图片请控制在 10 MB 以内" }, { status: 400 });
  }

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `guests/${user.id}/${kind}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage.from("media").upload(path, buffer, {
    contentType: file.type || "image/jpeg",
    upsert: true,
    cacheControl: "31536000",
  });

  if (uploadError) {
    return NextResponse.json(
      { error: `图片上传失败：${uploadError.message}` },
      { status: 500 },
    );
  }

  const { data: pub } = supabase.storage.from("media").getPublicUrl(path);
  const encoded = Buffer.from(pub.publicUrl, "utf8").toString("base64url");
  return NextResponse.json({
    ok: true,
    url: `/api/media-proxy/${encoded}`,
    rawUrl: pub.publicUrl,
  });
}
