"use client";

// 응시 화면의 문항 전체(한 화면). 고른 답은 브라우저 상태에만 둔다(설계 4.6, D4).
// 제출(submit-answers)은 과제 10에서 붙인다.

export type AttemptItem = {
  questionId: string;
  body: string;
  choices: { value: number; text: string }[];
};

export default function AttemptForm({ items }: { items: AttemptItem[] }) {
  return (
    <form className="stack" onSubmit={(e) => e.preventDefault()}>
      {items.map((q, i) => (
        <fieldset key={q.questionId} data-testid="attempt-question" className="card">
          <p className="q-body">
            {i + 1}. {q.body}
          </p>
          {q.choices.map((c) => (
            <label key={c.value} data-testid="answer-choice" className="choice">
              <input type="radio" name={q.questionId} value={c.value} /> {c.text}
            </label>
          ))}
        </fieldset>
      ))}
    </form>
  );
}
