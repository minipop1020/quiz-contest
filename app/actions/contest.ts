"use server";

import { redirect } from "next/navigation";
import { fromDbError, res, type ActionResult } from "@/lib/result";
import { checkContest } from "@/lib/rules/contest";
import { parseKstInput } from "@/lib/rules/time";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";

/** 대회 개최(설계 4.2). 성공하면 그 대회 화면으로 간다. */
export async function createContest(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  // 1~2. 로그인과 역할
  const me = await getMe();
  if (!me?.profile) return res("막힘", "로그인이 필요합니다");
  if (me.profile.role !== "setter") return res("막힘", "출제자만 대회를 열 수 있습니다");

  // 3. 입력 검증
  const title = String(formData.get("title") ?? "");
  const startsAt = parseKstInput(String(formData.get("starts_at") ?? ""));
  const endsAt = parseKstInput(String(formData.get("ends_at") ?? ""));
  if (!startsAt || !endsAt) return res("막힘", "시각 형식이 맞지 않음");

  // 5. 규칙(4. 소유자 확인은 새로 만드는 것이라 해당 없음)
  const reason = checkContest({ title, startsAt, endsAt, now: new Date() });
  if (reason) return res("막힘", reason);

  // 6. 쓰기
  const { data, error } = await db()
    .from("qz_contests")
    .insert({
      setter_id: me.userId,
      title: title.trim(),
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
    })
    .select("id")
    .single();
  if (error) return fromDbError(error);

  // 7. 결과
  redirect(`/contests/${data.id}`);
}
