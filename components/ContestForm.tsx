"use client";

import { useFormAction } from "./useFormAction";
import { createContest } from "@/app/actions/contest";
import ResultBox from "./ResultBox";

export default function ContestForm() {
  const { result, onSubmit, pending } = useFormAction(createContest);
  return (
    <form onSubmit={onSubmit} className="stack">
      <label>
        대회 이름
        <input data-testid="contest-title" name="title" maxLength={100} required />
      </label>
      <label>
        시작 시각(한국 시각)
        <input data-testid="contest-starts" name="starts_at" type="datetime-local" required />
      </label>
      <label>
        종료 시각(한국 시각)
        <input data-testid="contest-ends" name="ends_at" type="datetime-local" required />
      </label>
      <button data-testid="contest-save" type="submit" disabled={pending}>
        저장
      </button>
      <ResultBox result={result} />
    </form>
  );
}
