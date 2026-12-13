import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { getMe } from "@/lib/server/session";
import { authClient } from "@/lib/server/supabase";

/** 깃허브 인증 뒤 돌아오는 곳. 인증 코드를 세션으로 바꾸고, 프로필이 없으면 역할 고르기로 보낸다. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"));
  if (code) {
    const supabase = await authClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const me = await getMe();
      return NextResponse.redirect(new URL(me && !me.profile ? "/onboarding" : next, url.origin));
    }
  }
  return NextResponse.redirect(new URL("/?login=failed", url.origin));
}
