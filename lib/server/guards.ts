import "server-only";
import { fromDbError, res, type ActionResult } from "@/lib/result";
import { canEditQuestions } from "@/lib/rules/question";
import { db } from "./db";
import { getMe, type Me } from "./session";

// 서버 액션 공통 검사(설계 1.3). "use server" 파일이 아니므로 브라우저에서 직접 부를 수 없다.

/** 1~2단계: 로그인한 출제자인지. 아니면 「막힘」 결과. */
export async function requireSetter(): Promise<Me | ActionResult> {
  const me = await getMe();
  if (!me?.profile) return res("막힘", "로그인이 필요합니다");
  if (me.profile.role !== "setter") return res("막힘", "출제자만 할 수 있습니다");
  return me;
}

export const isResult = (v: unknown): v is ActionResult => typeof v === "object" && v !== null && "kind" in v;

/** 4~5단계: 그 대회의 출제자이고 시작 전인지. 통과하면 null. */
export async function assertOwnerBeforeStart(contestId: string, me: Me): Promise<ActionResult | null> {
  const { data: c, error } = await db()
    .from("qz_contests")
    .select("setter_id, starts_at")
    .eq("id", contestId)
    .maybeSingle();
  if (error) return fromDbError(error);
  if (!c) return res("막힘", "대회가 없습니다");
  if (c.setter_id !== me.userId) return res("막힘", "이 대회의 출제자만 할 수 있습니다");
  if (!canEditQuestions(new Date(c.starts_at), new Date())) return res("막힘", "시작한 대회의 문항과 자료는 바꿀 수 없습니다");
  return null;
}
