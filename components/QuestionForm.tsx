"use client";

import { createQuestion } from "@/app/actions/question";
import QuestionFields from "./QuestionFields";
import { useRun } from "./ResultContext";

export default function QuestionForm({ contestId }: { contestId: string }) {
  const { run, pending } = useRun();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        run(async () => {
          const r = await createQuestion(contestId, fd);
          if (r.kind === "완료") form.reset(); // 저장되면 다음 문항을 넣을 수 있게 비운다
          return r;
        });
      }}
    >
      <QuestionFields withTestIds />
      <button data-testid="question-save" type="submit" disabled={pending}>
        문항 저장(초안)
      </button>
    </form>
  );
}
