import { MAX_DURATION_MS, MIN_DURATION_MS, START_GRACE_MS } from "./time";

/** 대회 개최 검사. 통과하면 null, 아니면 화면에 보일 이유. */
export function checkContest(x: { title: string; startsAt: Date; endsAt: Date; now: Date }): string | null {
  const title = x.title.trim();
  if (title.length < 1 || title.length > 100) return "대회 이름은 1~100자여야 합니다";
  if (x.now.getTime() - x.startsAt.getTime() >= START_GRACE_MS) return "시작 시각이 이미 지났습니다";
  const len = x.endsAt.getTime() - x.startsAt.getTime();
  if (len < MIN_DURATION_MS || len > MAX_DURATION_MS) return "대회 길이는 6분 이상 24시간 이하여야 합니다";
  return null;
}

export type ContestStatus = "시작 전" | "진행 중" | "끝남";

/** 대회 상태: starts_at ≤ 지금 < ends_at 이면 진행 중. */
export function contestStatus(startsAt: Date, endsAt: Date, now: Date): ContestStatus {
  if (now.getTime() < startsAt.getTime()) return "시작 전";
  if (now.getTime() < endsAt.getTime()) return "진행 중";
  return "끝남";
}
