"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/ids";
import { fromDbError, res, type ActionResult } from "@/lib/result";
import { db } from "@/lib/server/db";
import { assertOwnerBeforeStart, isResult, requireSetter } from "@/lib/server/guards";
import { requestDrafts } from "@/lib/server/openrouter";

const SOURCE_MAX = 20_000;
const FAIL = "AI 초안을 만들지 못했습니다. 아래 칸에 손으로 문항을 넣어 주세요.";

/** AI 초안(ai-draft). 칸의 자료를 먼저 저장하고, 그 자료로 초안을 만든다(설계 4.4). */
export async function draftWithAi(contestId: string, formData: FormData): Promise<ActionResult> {
  // 1~2. 로그인, 출제자
  const me = await requireSetter();
  if (isResult(me)) return me;
  // 3. 입력 검증
  const source = formData.get("source_text");
  if (!isUuid(contestId) || typeof source !== "string") return res("막힘", "입력 형식이 맞지 않음");
  if (source.length > SOURCE_MAX) return res("막힘", "자료는 2만 자 이하여야 합니다");
  // 4~5. 소유자, 시작 전
  const blocked = await assertOwnerBeforeStart(contestId, me);
  if (blocked) return blocked;

  // 6. 자료 저장
  const { error: se } = await db().from("qz_contests").update({ source_text: source }).eq("id", contestId);
  if (se) return fromDbError(se);
  revalidatePath(`/contests/${contestId}`);
  if (!source.trim()) return res("실패", `자료가 비어 있음. ${FAIL}`);

  let drafts;
  try {
    drafts = await requestDrafts(source);
  } catch (e) {
    console.error("[ai draft]", e instanceof Error ? e.message : e); // 키 값은 찍지 않는다
    return res("실패", FAIL);
  }
  if (drafts.length === 0) return res("실패", FAIL);

  const { error } = await db()
    .from("qz_questions")
    .insert(
      drafts.map((d) => ({
        contest_id: contestId,
        body: d.body,
        choices: d.choices,
        correct_choice: d.correct,
        criterion: d.criterion,
        evidence: d.evidence,
        evidence_source: "", // 출처는 출제자가 적는다(D7)
        approved: false,
        origin: "ai",
      })),
    );
  if (error) return fromDbError(error);
  // 7. 결과
  revalidatePath(`/contests/${contestId}`);
  return res("완료", `AI 초안 ${drafts.length}개를 만들었습니다. 근거의 출처를 적고 승인해 주세요`);
}
