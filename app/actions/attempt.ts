"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { fromDbError, res, type ActionResult } from "@/lib/result";
import { canStartAttempt } from "@/lib/rules/attempt";
import { isLate, readAnswers, scoreAnswers } from "@/lib/rules/scoring";
import { makeAttemptItems } from "@/lib/rules/shuffle";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";

// 응시 액션(설계 4.5, 4.7, 4.8). 시각은 앱 서버 시각 하나로 정한다.

/** 응시 시작. 성공하면 응시 화면으로 보낸다. */
export async function startAttempt(contestId: unknown): Promise<ActionResult> {
  // 1~2. 로그인, 역할
  const me = await getMe();
  if (!me?.profile) return res("막힘", "로그인이 필요합니다");
  if (me.profile.role !== "player") return res("막힘", "응시자만 응시할 수 있습니다");
  // 3. 입력 검증
  if (!isUuid(contestId)) return res("막힘", "대회가 없습니다");

  // 4~5. 규칙(응시자 본인의 응시를 만드는 것이라 따로 소유자는 없음)
  const { data: c, error: ce } = await db()
    .from("qz_contests")
    .select("starts_at, ends_at")
    .eq("id", contestId)
    .maybeSingle();
  if (ce) return fromDbError(ce);
  if (!c) return res("막힘", "대회가 없습니다");

  const { data: qs, error: qe } = await db()
    .from("qz_questions")
    .select("id")
    .eq("contest_id", contestId)
    .eq("approved", true);
  if (qe) return fromDbError(qe);

  const { data: mine, error: ae } = await db()
    .from("qz_attempts")
    .select("id")
    .eq("contest_id", contestId)
    .eq("player_id", me.userId)
    .maybeSingle();
  if (ae) return fromDbError(ae);

  const now = new Date();
  const reason = canStartAttempt({
    role: me.profile.role,
    startsAt: new Date(c.starts_at),
    endsAt: new Date(c.ends_at),
    approvedCount: qs.length,
    hasAttempt: mine !== null,
    now,
  });
  if (reason) return res("막힘", reason);

  // 6. 쓰기: 응시 행과 섞은 순서를 한 번에 저장한다.
  const { error: se } = await db().rpc("qz_start_attempt", {
    p_contest_id: contestId,
    p_player_id: me.userId,
    p_started_at: now.toISOString(),
    p_items: makeAttemptItems(qs.map((q) => q.id)),
  });
  if (se) {
    // 동시에 두 번 눌러 유일 제약에 걸린 경우
    if ((se as { code?: string }).code === "23505") return res("막힘", "이미 응시했습니다");
    return fromDbError(se);
  }

  // 7. 응시 화면으로
  redirect(`/contests/${contestId}/attempt`);
}

/** 화면 이탈 1회 기록. 본인의 미제출 응시가 아니면 아무것도 바꾸지 않고 null. */
export async function recordLeave(attemptId: unknown): Promise<{ leaveCount: number } | null> {
  const me = await getMe();
  if (!me?.profile || me.profile.role !== "player") return null;
  if (!isUuid(attemptId)) return null;
  // 본인·미제출 검사는 DB 함수가 player_id와 submitted_at으로 한다.
  const { data, error } = await db().rpc("qz_increment_leave", { p_attempt_id: attemptId, p_player_id: me.userId });
  if (error) {
    console.error("[leave]", error);
    return null;
  }
  return typeof data === "number" ? { leaveCount: data } : null;
}

/** 답안 제출(설계 4.7). 점수, 시각, 지각 여부는 요청에서 받지 않고 서버가 정한다. */
export async function submitAnswers(attemptId: unknown, answers: unknown): Promise<ActionResult> {
  // 판정 시각: 요청이 서버에 도착한 때(R-SUB-3). 아래 조회 시간은 응시자에게 불리하게 더하지 않는다.
  const now = new Date();

  // 1~2. 로그인, 역할
  const me = await getMe();
  if (!me?.profile) return res("막힘", "로그인이 필요합니다");
  if (me.profile.role !== "player") return res("막힘", "응시자만 답안을 낼 수 있습니다");
  // 3. 입력 검증(1차)
  if (!isUuid(attemptId)) return res("막힘", "응시가 없습니다");

  // 4. 소유자: 본인의 응시인가, 아직 내지 않았는가
  const { data: a, error: ae } = await db()
    .from("qz_attempts")
    .select("id, contest_id, started_at, submitted_at")
    .eq("id", attemptId)
    .eq("player_id", me.userId)
    .maybeSingle();
  if (ae) return fromDbError(ae);
  if (!a) return res("막힘", "응시가 없습니다");
  if (a.submitted_at !== null) return res("막힘", "이미 냈습니다");

  // 5. 규칙: 이 응시의 문항과 1~4 번호만 받는다
  const { data: aq, error: qe } = await db()
    .from("qz_attempt_questions")
    .select("question_id")
    .eq("attempt_id", a.id);
  if (qe) return fromDbError(qe);
  const ids = aq.map((x) => x.question_id);
  const picked = readAnswers(answers, ids);
  if (!picked) return res("막힘", "답안 형식이 맞지 않습니다");

  // 정답은 서버 안에서만 읽어 채점한다.
  const { data: qs, error: ce } = await db().from("qz_questions").select("id, correct_choice").in("id", ids);
  if (ce) return fromDbError(ce);
  const correct = Object.fromEntries(qs.map((q) => [q.id, q.correct_choice]));
  const late = isLate(new Date(a.started_at), now);
  const score = late ? 0 : scoreAnswers(picked, correct);

  // 6. 쓰기: 아직 내지 않은 응시만 바뀐다(동시에 두 번 내도 한 번만 접수)
  const { data: ok, error: se } = await db().rpc("qz_submit_attempt", {
    p_attempt_id: a.id,
    p_submitted_at: now.toISOString(),
    p_score: score,
    p_is_late: late,
    p_responses: Object.entries(picked).map(([question_id, choice]) => ({ question_id, choice })),
  });
  if (se) return fromDbError(se);
  if (ok !== true) return res("막힘", "이미 냈습니다");

  revalidatePath(`/contests/${a.contest_id}`, "layout");
  // 7. 결과
  if (late) return res("지각", "제한 시간이 지나 0점으로 기록했습니다");
  return res("제출", `${score}점입니다`);
}
