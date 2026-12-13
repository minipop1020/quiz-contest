"use client";

import { useEffect, useRef, useState } from "react";
import { recordLeave } from "@/app/actions/attempt";
import { nextLeave } from "@/lib/rules/attempt";

/** 응시 화면을 벗어난 횟수를 센다(설계 4.8). 막지는 않고, 돌아오기 전까지는 한 번만 센다. */
export default function LeaveTracker({ attemptId, initial }: { attemptId: string; initial: number }) {
  const [count, setCount] = useState(initial);
  const state = useRef({ away: false });

  useEffect(() => {
    const on = (event: "away" | "back") => {
      const r = nextLeave(state.current, event);
      state.current = r.state;
      if (r.count) {
        recordLeave(attemptId).then((x) => {
          if (x) setCount(x.leaveCount);
        });
      }
    };
    const onVisibility = () => on(document.hidden ? "away" : "back");
    const onBlur = () => on("away");
    const onFocus = () => on("back");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
    };
  }, [attemptId]);

  return <p className="muted">응시 화면을 {count}번 벗어났습니다. 이 횟수는 출제자에게 보입니다.</p>;
}
