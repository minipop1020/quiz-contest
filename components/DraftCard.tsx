"use client";

import { approveQuestion, deleteQuestion, updateDraft } from "@/app/actions/question";
import QuestionFields from "./QuestionFields";
import { useRun } from "./ResultContext";

export type CardQuestion = {
  id: string;
  body: string;
  choices: string[];
  correct: number;
  criterion: string;
  evidence: string;
  evidenceSource: string;
  approved: boolean;
  origin: string;
};

/** 문항 카드 1개 = 문항 1개. 초안이면 승인·수정·삭제, 승인된 문항이면 삭제만. */
export default function DraftCard({ q, blockReason }: { q: CardQuestion; blockReason: string | null }) {
  const { run, pending } = useRun();
  return (
    <article className="card stack">
      <p className="q-body">{q.body}</p>
      <ol className="q-choices">
        {q.choices.map((c, i) => (
          <li key={i} className={i + 1 === q.correct ? "q-correct" : undefined}>
            {c}
            {i + 1 === q.correct && " (정답)"}
          </li>
        ))}
      </ol>
      <dl className="q-notes">
        <dt>판단 기준</dt>
        <dd>{q.criterion || "(없음)"}</dd>
        <dt>근거 문장</dt>
        <dd>{q.evidence || "(없음)"}</dd>
        <dt>근거의 출처</dt>
        <dd>{q.evidenceSource || "(없음)"}</dd>
      </dl>
      {!q.approved && blockReason && <p className="muted">승인하려면: {blockReason}</p>}
      <div className="row">
        {!q.approved && (
          <button data-testid="question-approve" type="button" disabled={pending} onClick={() => run(() => approveQuestion(q.id))}>
            승인
          </button>
        )}
        <button type="button" disabled={pending} onClick={() => run(() => deleteQuestion(q.id))}>
          삭제
        </button>
      </div>
      {!q.approved && (
        <details>
          <summary>수정</summary>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              run(() => updateDraft(q.id, fd));
            }}
          >
            <QuestionFields
              withTestIds={false}
              values={{
                body: q.body,
                choices: q.choices,
                correct: q.correct,
                criterion: q.criterion,
                evidence: q.evidence,
                evidenceSource: q.evidenceSource,
              }}
            />
            <button type="submit" disabled={pending}>
              고친 내용 저장
            </button>
          </form>
        </details>
      )}
    </article>
  );
}
