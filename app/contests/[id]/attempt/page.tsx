import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AttemptForm, { type AttemptItem } from "@/components/AttemptForm";
import LeaveTracker from "@/components/LeaveTracker";
import RemainingTime from "@/components/RemainingTime";
import { isUuid } from "@/lib/ids";
import { orderedChoices } from "@/lib/rules/attempt";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";

// 응시 화면(설계 4.6). 응시자 본인의 응시만 보여 주고, 없으면 대회 화면으로 보낸다.
export default async function AttemptPage({ params }: PageProps<"/contests/[id]/attempt">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const me = await getMe();
  if (!me?.profile || me.profile.role !== "player") redirect(`/contests/${id}`);

  const { data: a, error: ae } = await db()
    .from("qz_attempts")
    .select("id, started_at, submitted_at, leave_count, qz_contests(title)")
    .eq("contest_id", id)
    .eq("player_id", me.userId)
    .maybeSingle();
  if (ae) throw ae;
  if (!a) redirect(`/contests/${id}`);

  const { data: aq, error: qe } = await db()
    .from("qz_attempt_questions")
    .select("question_id, position, choice_order")
    .eq("attempt_id", a.id)
    .order("position", { ascending: true });
  if (qe) throw qe;

  // 본문과 선택지만 꺼낸다. 정답(correct_choice)은 읽지도 않는다(R-ATT-7).
  const { data: qs, error: be } = await db()
    .from("qz_questions")
    .select("id, body, choices")
    .in("id", aq.map((x) => x.question_id));
  if (be) throw be;
  const byId = new Map(qs.map((q) => [q.id, q]));

  const items: AttemptItem[] = aq.map((x) => {
    const q = byId.get(x.question_id)!;
    return { questionId: q.id, body: q.body, choices: orderedChoices(q.choices, x.choice_order) };
  });
  const contest = a.qz_contests as unknown as { title: string } | null;
  const submitted = a.submitted_at !== null;

  return (
    <>
      <h1>{contest?.title ?? "응시"}</h1>
      <p>
        <Link href={`/contests/${id}`}>대회 화면으로</Link>
      </p>
      {!submitted && (
        <>
          <RemainingTime startedAt={a.started_at} serverNow={new Date().toISOString()} />
          <LeaveTracker attemptId={a.id} initial={a.leave_count} />
        </>
      )}
      <AttemptForm attemptId={a.id} contestId={id} items={items} submitted={submitted} />
    </>
  );
}
