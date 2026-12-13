"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { submitAnswers } from "@/app/actions/attempt";
import type { ActionResult } from "@/lib/result";
import ResultBox from "./ResultBox";

// 응시 화면의 문항 전체(한 화면). 고른 답은 브라우저 상태에만 두고, 제출 때 한 번에 보낸다(설계 4.6, 4.7, D4).

export type AttemptItem = {
  questionId: string;
  body: string;
  choices: { value: number; text: string }[];
};

export default function AttemptForm({
  attemptId,
  contestId,
  items,
  submitted,
}: {
  attemptId: string;
  contestId: string;
  items: AttemptItem[];
  submitted: boolean;
}) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    // 라디오 값은 섞기 전 번호(1~4). 고르지 않은 문항은 보내지 않는다.
    const answers: Record<string, number> = {};
    for (const q of items) {
      const v = fd.get(q.questionId);
      if (typeof v === "string") answers[q.questionId] = Number(v);
    }
    startTransition(async () => {
      setResult(await submitAnswers(attemptId, answers));
    });
  };

  return (
    <form className="stack" onSubmit={onSubmit}>
      {items.map((q, i) => (
        <fieldset key={q.questionId} data-testid="attempt-question" className="card">
          <p className="q-body">
            {i + 1}. {q.body}
          </p>
          {q.choices.map((c) => (
            <label key={c.value} data-testid="answer-choice" className="choice">
              <input type="radio" name={q.questionId} value={c.value} disabled={submitted} /> {c.text}
            </label>
          ))}
        </fieldset>
      ))}
      {submitted ? (
        <p>
          <Link data-testid="my-answers-link" href={`/contests/${contestId}/my`}>
            내 답안
          </Link>
        </p>
      ) : (
        <button type="submit" data-testid="submit-answers" disabled={pending}>
          답안 제출
        </button>
      )}
      <ResultBox result={result} />
    </form>
  );
}
