"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/lib/result";
import ResultBox from "./ResultBox";

// 한 화면에 result는 1개만 둔다. 여러 폼(자료, 문항, 승인, 삭제)이 같은 result를 쓴다.
type Run = (job: () => Promise<ActionResult>) => void;
const Ctx = createContext<{ run: Run; pending: boolean } | null>(null);

export function ResultProvider({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const run: Run = (job) =>
    startTransition(async () => {
      const r = await job();
      setResult(r);
    });
  return (
    <Ctx.Provider value={{ run, pending }}>
      <ResultBox result={result} />
      {children}
    </Ctx.Provider>
  );
}

export function useRun() {
  const v = useContext(Ctx);
  if (!v) throw new Error("ResultProvider 안에서만 쓸 수 있습니다");
  return v;
}
