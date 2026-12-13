"use client";

import { useRef } from "react";
import { draftWithAi } from "@/app/actions/ai";
import { saveSource } from "@/app/actions/question";
import { useRun } from "./ResultContext";

export default function SourceForm({ contestId, source }: { contestId: string; source: string }) {
  const { run, pending } = useRun();
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={formRef}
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
      <div className="row">
        <button data-testid="source-save" type="submit" disabled={pending}>
          자료 저장
        </button>
        <button
          data-testid="ai-draft"
          type="button"
          disabled={pending}
          onClick={() => {
            const fd = new FormData(formRef.current!);
            run(() => draftWithAi(contestId, fd));
          }}
        >
          AI 초안 만들기
        </button>
        {pending && <span className="muted">처리 중… AI 초안은 30초쯤 걸릴 수 있습니다</span>}
      </div>
    </form>
  );
}
