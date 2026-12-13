import { checkApproval } from "@/lib/rules/approval";
import DraftCard, { type CardQuestion } from "./DraftCard";
import QuestionForm from "./QuestionForm";
import { ResultProvider } from "./ResultContext";
import SourceForm from "./SourceForm";

/** 그 대회의 출제자가 시작 전에 보는 영역(설계 3절). */
export default function SetterPanel({
  contestId,
  source,
  questions,
}: {
  contestId: string;
  source: string;
  questions: CardQuestion[];
}) {
  const drafts = questions.filter((q) => !q.approved);
  const approved = questions.filter((q) => q.approved);
  return (
    <ResultProvider>
      <section className="stack">
        <h2>자료</h2>
        <SourceForm contestId={contestId} source={source} />
      </section>

      <section className="stack">
        <h2>새 문항</h2>
        <QuestionForm contestId={contestId} />
      </section>

      <section className="stack">
        <h2>초안 {drafts.length}개</h2>
        {drafts.length === 0 && <p className="muted">초안이 없습니다.</p>}
        {drafts.map((q) => (
          <DraftCard
            key={q.id}
            q={q}
            blockReason={checkApproval(
              { body: q.body, choices: q.choices, criterion: q.criterion, evidence: q.evidence, evidenceSource: q.evidenceSource },
              source,
            )}
          />
        ))}
      </section>

      <section className="stack">
        <h2>승인된 문항 {approved.length}개</h2>
        <p className="muted">응시를 시작하려면 승인된 문항이 5개 이상 20개 이하여야 합니다.</p>
        {approved.map((q) => (
          <DraftCard key={q.id} q={q} blockReason={null} />
        ))}
      </section>
    </ResultProvider>
  );
}
