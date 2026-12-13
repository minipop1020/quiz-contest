import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { fmtKst } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { isRevealed } from "@/lib/rules/attempt";
import { REVEAL_DELAY_MS } from "@/lib/rules/time";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";

// 내 답안(설계 4.9). 언제나 "이 대회의 내 응시"만 찾는다(주소로 응시 ID를 받지 않음).
export default async function MyAnswersPage({ params }: PageProps<"/contests/[id]/my">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const me = await getMe();
  if (!me?.profile || me.profile.role !== "player") redirect(`/contests/${id}`);

  const { data: c, error: ce } = await db().from("qz_contests").select("title, ends_at").eq("id", id).maybeSingle();
  if (ce) throw ce;
  if (!c) notFound();

  const { data: a, error: ae } = await db()
    .from("qz_attempts")
    .select("id, submitted_at, score, is_late")
    .eq("contest_id", id)
    .eq("player_id", me.userId)
    .maybeSingle();
  if (ae) throw ae;

  const header = (
    <>
      <h1>{c.title}: 내 답안</h1>
      <p>
        <Link href={`/contests/${id}`}>대회 화면으로</Link>
      </p>
    </>
  );
  if (!a) return <>{header}<p>이 대회에 응시하지 않았습니다.</p></>;
  if (a.submitted_at === null)
    return (
      <>
        {header}
        <p>
          아직 제출하지 않았습니다. <Link href={`/contests/${id}/attempt`}>이어 풀기</Link>
        </p>
      </>
    );

  const endsAt = new Date(c.ends_at);
  const revealed = isRevealed(endsAt, new Date());

  const { data: aq, error: qe } = await db()
    .from("qz_attempt_questions")
    .select("question_id, position")
    .eq("attempt_id", a.id)
    .order("position", { ascending: true });
  if (qe) throw qe;
  const ids = aq.map((x) => x.question_id);

  // 공개 전에는 정답 열을 꺼내지도 않는다(R-ANS-4).
  const { data: qs, error: be } = revealed
    ? await db().from("qz_questions").select("id, body, choices, correct_choice").in("id", ids)
    : await db().from("qz_questions").select("id, body, choices").in("id", ids);
  if (be) throw be;
  const byId = new Map(qs.map((q) => [q.id, q as { id: string; body: string; choices: string[]; correct_choice?: number }]));

  const { data: rs, error: re } = await db().from("qz_responses").select("question_id, choice").eq("attempt_id", a.id);
  if (re) throw re;
  const mine = new Map(rs.map((r) => [r.question_id, r.choice]));

  return (
    <>
      {header}
      <div data-testid="my-answers" className="stack">
        <p>
          점수: <strong data-testid="my-score">{a.score}</strong>점{a.is_late && " (지각 제출이라 0점)"}
        </p>
        {!revealed && (
          <p className="muted">
            문항별 정답은 {fmtKst(new Date(endsAt.getTime() + REVEAL_DELAY_MS).toISOString())}(종료 5분 뒤)부터 보입니다.
          </p>
        )}
        {aq.map((x, i) => {
          const q = byId.get(x.question_id)!;
          const choice = mine.get(x.question_id);
          return (
            <div key={x.question_id} data-testid="my-answer-row" className="card">
              <p className="q-body">
                {i + 1}. {q.body}
              </p>
              <p>
                내 답: <span data-testid="my-choice">{choice ? q.choices[choice - 1] : "고르지 않음"}</span>
              </p>
              {revealed && q.correct_choice !== undefined && (
                <p>
                  정답: <span data-testid="correct-choice">{q.choices[q.correct_choice - 1]}</span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
