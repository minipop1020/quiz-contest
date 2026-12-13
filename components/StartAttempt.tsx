"use client";

import { useState, useTransition } from "react";
import { startAttempt } from "@/app/actions/attempt";
import type { ActionResult } from "@/lib/result";
import ResultBox from "./ResultBox";

/** 새 응시 단추(start-attempt). 조건이 안 맞으면 누를 수 없게 하고 이유를 옆에 보여 준다. */
export default function StartAttempt({ contestId, reason }: { contestId: string; reason: string | null }) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="stack">
      <p>
        <button
          type="button"
          data-testid="start-attempt"
          disabled={reason !== null || pending}
          onClick={() =>
            startTransition(async () => {
              // 성공하면 서버가 응시 화면으로 보내고, 아니면 결과가 돌아온다.
              setResult(await startAttempt(contestId));
            })
          }
        >
          응시 시작
        </button>{" "}
        {reason && <span className="muted">{reason}</span>}
      </p>
      <p className="muted">응시 시간은 시작한 때부터 5분입니다. 한 번만 응시할 수 있습니다.</p>
      <ResultBox result={result} />
    </div>
  );
}
