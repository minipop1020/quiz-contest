"use client";

import { saveSource } from "@/app/actions/question";
import { useRun } from "./ResultContext";

export default function SourceForm({ contestId, source }: { contestId: string; source: string }) {
  const { run, pending } = useRun();
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        run(() => saveSource(contestId, fd));
      }}
    >
      <label>
        대회의 자료(붙여 넣은 글, 2만 자 이하)
        <textarea data-testid="source-text" name="source_text" rows={8} maxLength={20000} defaultValue={source} />
      </label>
      <button data-testid="source-save" type="submit" disabled={pending}>
        자료 저장
      </button>
    </form>
  );
}
