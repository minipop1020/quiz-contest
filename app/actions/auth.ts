"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { res, fromDbError, type ActionResult } from "@/lib/result";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";
import { authClient } from "@/lib/server/supabase";

/** 이메일·비밀번호 로그인. 성공하면 첫 화면으로 간다. */
export async function signInWithEmail(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password || email.length > 320 || password.length > 200) {
    return res("막힘", "이메일과 비밀번호를 넣어 주세요");
  }
  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return res("막힘", "이메일이나 비밀번호가 맞지 않음");
  redirect("/");
}

/** 깃허브 로그인. 깃허브 인증 화면으로 보낸다. */
export async function signInWithGithub(): Promise<void> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const supabase = await authClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: { redirectTo: `${proto}://${host}/auth/callback` },
  });
  if (error || !data.url) redirect("/?login=failed");
  redirect(data.url);
}

/** 로그아웃 뒤 첫 화면으로. */
export async function signOut(): Promise<void> {
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect("/");
}

/** 첫 로그인 뒤 역할과 표시 이름을 한 번만 고른다(R-ROLE-1~3). 이미 프로필이 있으면 막힘. */
export async function chooseRole(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const me = await getMe();
  if (!me) return res("막힘", "로그인이 필요합니다");
  if (me.profile) return res("막힘", "역할은 이미 정해졌고 바꿀 수 없습니다");

  const role = String(formData.get("role") ?? "");
  const displayName = String(formData.get("display_name") ?? "").trim();
  if (role !== "setter" && role !== "player") return res("막힘", "역할을 골라 주세요");
  if (displayName.length < 1 || displayName.length > 40) return res("막힘", "표시 이름은 1~40자여야 합니다");

  const { error } = await db().from("qz_profiles").insert({ user_id: me.userId, display_name: displayName, role });
  if (error) return error.code === "23505" ? res("막힘", "역할은 이미 정해졌고 바꿀 수 없습니다") : fromDbError(error);
  redirect("/");
}
