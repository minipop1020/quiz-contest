import { REVEAL_DELAY_MS } from "./time";

/** 응시 시작 검사(설계 4.5). 통과하면 null, 아니면 화면에 보일 이유. */
export function canStartAttempt(x: {
  role: "setter" | "player" | null;
  startsAt: Date;
  endsAt: Date;
  approvedCount: number;
  hasAttempt: boolean;
  now: Date;
}): string | null {
  if (x.role !== "player") return "응시자만 응시할 수 있습니다";
  const now = x.now.getTime();
  if (now < x.startsAt.getTime()) return "아직 대회가 시작하지 않았습니다";
  if (now >= x.endsAt.getTime()) return "대회가 끝났습니다";
  if (x.approvedCount < 5 || x.approvedCount > 20) return "승인된 문항이 5~20개가 아닙니다";
  if (x.hasAttempt) return "이미 응시했습니다";
  return null;
}

/** 정답 공개 여부: 종료 시각 5분 뒤부터. */
export function isRevealed(endsAt: Date, now: Date): boolean {
  return now.getTime() >= endsAt.getTime() + REVEAL_DELAY_MS;
}
