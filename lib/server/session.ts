import "server-only";
import { db } from "./db";
import { authClient } from "./supabase";

export type Role = "setter" | "player";
export type Me = {
  userId: string;
  email: string | null;
  profile: { displayName: string; role: Role } | null;
};

/** 현재 사용자와 프로필. 토큰은 getUser()로 Supabase에 검증받는다(getSession은 쓰지 않음). */
export async function getMe(): Promise<Me | null> {
  const supabase = await authClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: p, error: pe } = await db()
    .from("qz_profiles")
    .select("display_name, role")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (pe) throw pe;

  return {
    userId: data.user.id,
    email: data.user.email ?? null,
    profile: p ? { displayName: p.display_name, role: p.role as Role } : null,
  };
}
