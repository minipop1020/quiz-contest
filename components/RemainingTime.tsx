"use client";

import { useEffect, useState } from "react";
import { remainingMs } from "@/lib/rules/attempt";

/** 남은 시간(참고용 표시). 판정은 제출 때 서버 시각으로 한다. */
export default function RemainingTime({ startedAt, serverNow }: { startedAt: string; serverNow: string }) {
  const start = new Date(startedAt);
  const [left, setLeft] = useState(() => remainingMs(start, new Date(serverNow)));

  useEffect(() => {
    // 브라우저 시계가 틀려도 되게 서버 시각과의 차이를 한 번 재서 쓴다.
    const offset = new Date(serverNow).getTime() - Date.now();
    const tick = () => setLeft(remainingMs(new Date(startedAt), new Date(Date.now() + offset)));
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [startedAt, serverNow]);

  if (left === 0) return <p className="muted">제한 시간 5분이 지났습니다. 지금 내면 지각(0점)으로 기록됩니다.</p>;
  const s = Math.ceil(left / 1000);
  return (
    <p className="muted">
      남은 시간(참고): {Math.floor(s / 60)}분 {String(s % 60).padStart(2, "0")}초
    </p>
  );
}
