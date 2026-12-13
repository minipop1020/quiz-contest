"use server";

import { revalidatePath } from "next/cache";
import { isUuid } from "@/lib/ids";
import { fromDbError, res, type ActionResult } from "@/lib/result";
import { checkApproval } from "@/lib/rules/approval";
import { readQuestionInput } from "@/lib/rules/question";
import { db } from "@/lib/server/db";
import { assertOwnerBeforeStart, isResult, requireSetter } from "@/lib/server/guards";

const SOURCE_MAX = 20_000;

/** 문항 ID로 대회 ID와 승인 여부를 찾는다. */
async function findQuestion(questionId: string) {
  return db().from("qz_questions").select("*").eq("id", questionId).maybeSingle();
}

/** 자료 저장(source-save). */
export async function saveSource(contestId: string, formData: FormData): Promise<ActionResult> {
  const me = await requireSetter();
  if (isResult(me)) return me;
  const source = formData.get("source_text");
  if (!isUuid(contestId) || typeof source !== "string") return res("막힘", "입력 형식이 맞지 않음");
  if (source.length > SOURCE_MAX) return res("막힘", "자료는 2만 자 이하여야 합니다");
  const blocked = await assertOwnerBeforeStart(contestId, me);
  if (blocked) return blocked;

  const { error } = await db().from("qz_contests").update({ source_text: source }).eq("id", contestId);
  if (error) return fromDbError(error);
  revalidatePath(`/contests/${contestId}`);
  return res("완료", "자료를 저장했습니다");
}

/** 새 문항 저장(question-save). 언제나 초안으로 저장한다. */
export async function createQuestion(contestId: string, formData: FormData): Promise<ActionResult> {
  const me = await requireSetter();
  if (isResult(me)) return me;
  if (!isUuid(contestId)) return res("막힘", "입력 형식이 맞지 않음");
  const input = readQuestionInput(formData);
  if (!input.ok) return res("막힘", input.reason);
  const blocked = await assertOwnerBeforeStart(contestId, me);
  if (blocked) return blocked;

  const q = input.value;
  const { error } = await db().from("qz_questions").insert({
    contest_id: contestId,
    body: q.body,
    choices: q.choices,
    correct_choice: q.correct,
    criterion: q.criterion,
    evidence: q.evidence,
    evidence_source: q.evidenceSource,
    approved: false,
    origin: "manual",
  });
  if (error) return fromDbError(error);
  revalidatePath(`/contests/${contestId}`);
  return res("완료", "초안으로 저장했습니다. 승인해야 대회에 쓰입니다");
}

/** 초안 수정. 승인된 문항은 고칠 수 없다. */
export async function updateDraft(questionId: string, formData: FormData): Promise<ActionResult> {
  const me = await requireSetter();
  if (isResult(me)) return me;
  if (!isUuid(questionId)) return res("막힘", "입력 형식이 맞지 않음");
  const input = readQuestionInput(formData);
  if (!input.ok) return res("막힘", input.reason);
  const { data: old, error: fe } = await findQuestion(questionId);
  if (fe) return fromDbError(fe);
  if (!old) return res("막힘", "문항이 없습니다");
  const blocked = await assertOwnerBeforeStart(old.contest_id, me);
  if (blocked) return blocked;
  if (old.approved) return res("막힘", "승인된 문항은 고칠 수 없습니다");

  const q = input.value;
  const { data, error } = await db()
    .from("qz_questions")
    .update({
      body: q.body,
      choices: q.choices,
      correct_choice: q.correct,
      criterion: q.criterion,
      evidence: q.evidence,
      evidence_source: q.evidenceSource,
    })
    .eq("id", questionId)
    .eq("approved", false)
    .select("id");
  if (error) return fromDbError(error);
  if (!data.length) return res("막힘", "승인된 문항은 고칠 수 없습니다");
  revalidatePath(`/contests/${old.contest_id}`);
  return res("완료", "초안을 고쳤습니다");
}

/** 문항 삭제(초안이든 승인된 문항이든 시작 전이면). */
export async function deleteQuestion(questionId: string): Promise<ActionResult> {
  const me = await requireSetter();
  if (isResult(me)) return me;
  if (!isUuid(questionId)) return res("막힘", "입력 형식이 맞지 않음");
  const { data: old, error: fe } = await findQuestion(questionId);
  if (fe) return fromDbError(fe);
  if (!old) return res("막힘", "문항이 없습니다");
  const blocked = await assertOwnerBeforeStart(old.contest_id, me);
  if (blocked) return blocked;

  const { error } = await db().from("qz_questions").delete().eq("id", questionId);
  if (error) return fromDbError(error);
  revalidatePath(`/contests/${old.contest_id}`);
  return res("완료", "문항을 지웠습니다");
}

/** 초안 승인(question-approve). 승인 조건(설계 4.3)을 서버에서 다시 검사한다. */
export async function approveQuestion(questionId: string): Promise<ActionResult> {
  const me = await requireSetter();
  if (isResult(me)) return me;
  if (!isUuid(questionId)) return res("막힘", "입력 형식이 맞지 않음");
  const { data: q, error: fe } = await findQuestion(questionId);
  if (fe) return fromDbError(fe);
  if (!q) return res("막힘", "문항이 없습니다");
  const blocked = await assertOwnerBeforeStart(q.contest_id, me);
  if (blocked) return blocked;
  if (q.approved) return res("막힘", "이미 승인된 문항입니다");

  const { data: c, error: ce } = await db().from("qz_contests").select("source_text").eq("id", q.contest_id).single();
  if (ce) return fromDbError(ce);
  const reason = checkApproval(
    { body: q.body, choices: q.choices, criterion: q.criterion, evidence: q.evidence, evidenceSource: q.evidence_source },
    c.source_text,
  );
  if (reason) return res("막힘", reason);

  const { data, error } = await db()
    .from("qz_questions")
    .update({ approved: true })
    .eq("id", questionId)
    .eq("approved", false)
    .select("id");
  if (error) return fromDbError(error);
  if (!data.length) return res("막힘", "이미 승인된 문항입니다");
  revalidatePath(`/contests/${q.contest_id}`);
  return res("완료", "승인했습니다");
}
