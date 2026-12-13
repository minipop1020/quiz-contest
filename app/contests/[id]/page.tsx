import Link from "next/link";
import { notFound } from "next/navigation";
import type { CardQuestion } from "@/components/DraftCard";
import SetterPanel from "@/components/SetterPanel";
import StartAttempt from "@/components/StartAttempt";
import { fmtKst } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { canStartAttempt } from "@/lib/rules/attempt";
import { contestStatus } from "@/lib/rules/contest";
import { canEditQuestions } from "@/lib/rules/question";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";

// AI 초안 액션이 이 화면에서 불리므로 넉넉히 둔다(오픈라우터 호출은 25초에서 끊음).
export const maxDuration = 60;

// 대회 화면. 보는 사람에 따라 다른 영역을 보여 준다(설계 3절).
export default async function ContestPage({ params }: PageProps<"/contests/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { data: c, error } = await db()
    .from("qz_contests")
    .select("id, setter_id, title, starts_at, ends_at, source_text")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!c) notFound();

  const me = await getMe();
  const now = new Date();
  const startsAt = new Date(c.starts_at);
  const isOwner = me?.userId === c.setter_id;

  // 문항과 정답은 그 대회의 출제자에게만 읽어 온다(다른 사람에게는 DB에서 꺼내지도 않음).
  let questions: CardQuestion[] = [];
  if (isOwner) {
    const { data, error: qe } = await db()
      .from("qz_questions")
      .select("id, body, choices, correct_choice, criterion, evidence, evidence_source, approved, origin")
      .eq("contest_id", id)
      .order("created_at", { ascending: true });
    if (qe) throw qe;
    questions = data.map((q) => ({
      id: q.id,
      body: q.body,
      choices: q.choices,
      correct: q.correct_choice,
      criterion: q.criterion,
      evidence: q.evidence,
      evidenceSource: q.evidence_source,
      approved: q.approved,
      origin: q.origin,
    }));
  }

  // 응시자 영역: 내 응시가 있으면 이어 풀기나 내 답안, 없으면 응시 시작 단추.
  let player: { attempt: { submitted: boolean } | null; reason: string | null } | null = null;
  if (me?.profile?.role === "player") {
    const { data: a, error: ae } = await db()
      .from("qz_attempts")
      .select("submitted_at")
      .eq("contest_id", id)
      .eq("player_id", me.userId)
      .maybeSingle();
    if (ae) throw ae;
    if (a) {
      player = { attempt: { submitted: a.submitted_at !== null }, reason: null };
    } else {
      // 승인된 문항은 개수만 센다(내용은 꺼내지 않음).
      const { count, error: ce } = await db()
        .from("qz_questions")
        .select("id", { count: "exact", head: true })
        .eq("contest_id", id)
        .eq("approved", true);
      if (ce) throw ce;
      const reason = canStartAttempt({
        role: "player",
        startsAt,
        endsAt: new Date(c.ends_at),
        approvedCount: count ?? 0,
        hasAttempt: false,
        now,
      });
      player = { attempt: null, reason };
    }
  }

  return (
    <>
      <h1>{c.title}</h1>
      <p>
        {fmtKst(c.starts_at)} ~ {fmtKst(c.ends_at)} · {contestStatus(startsAt, new Date(c.ends_at), now)}
      </p>
      <p>
        <Link data-testid="leaderboard-link" href={`/contests/${c.id}/leaderboard`}>
          순위표
        </Link>
        {isOwner && (
          <>
            {" · "}
            <Link href={`/contests/${c.id}/attempts`}>응시 목록</Link>
          </>
        )}
      </p>

      {player && !player.attempt && <StartAttempt contestId={c.id} reason={player.reason} />}
      {player?.attempt && !player.attempt.submitted && (
        <p>
          <Link href={`/contests/${c.id}/attempt`}>이어 풀기</Link>
        </p>
      )}
      {player?.attempt?.submitted && (
        <p>
          <Link data-testid="my-answers-link" href={`/contests/${c.id}/my`}>
            내 답안
          </Link>
        </p>
      )}

      {isOwner && canEditQuestions(startsAt, now) && (
        <SetterPanel contestId={c.id} source={c.source_text} questions={questions} />
      )}

      {isOwner && !canEditQuestions(startsAt, now) && (
        <section className="stack">
          <h2>문항(시작한 대회라 고칠 수 없음)</h2>
          {questions.filter((q) => q.approved).map((q) => (
            <article key={q.id} className="card">
              <p className="q-body">{q.body}</p>
              <ol className="q-choices">
                {q.choices.map((ch, i) => (
                  <li key={i}>
                    {ch}
                    {i + 1 === q.correct && " (정답)"}
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </section>
      )}
    </>
  );
}
