import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isAdminUser } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

const COOKIE_NAME = "marsflier_discourse_ok";

function getExpectedPasscode(): string {
  return (process.env.DISCOURSE_PASSCODE || "970314").trim();
}

export async function GET() {
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (isAdminUser(user)) {
    return NextResponse.json({ unlocked: true });
  }

  const store = await cookies();
  const unlocked = store.get(COOKIE_NAME)?.value === "1";
  return NextResponse.json({ unlocked });
}

export async function POST(request: Request) {
  let body: { passcode?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求格式错误" }, { status: 400 });
  }

  const submitted = (body.passcode ?? "").trim();
  if (!submitted || submitted !== getExpectedPasscode()) {
    return NextResponse.json(
      { error: "访问密码不正确，请核对后重试或向创作者提交访问申请。" },
      { status: 401 },
    );
  }

  const res = NextResponse.json({ ok: true, unlocked: true });
  res.cookies.set(COOKIE_NAME, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
