import { REVEAL_DELAY_MS, TIME_LIMIT_MS } from "./time";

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

/** 응시 화면의 선택지: 저장된 순서(choice_order)대로, 값은 섞기 전 번호(R-ATT-8). */
export function orderedChoices(choices: string[], order: number[]): { value: number; text: string }[] {
  return order.map((n) => ({ value: n, text: choices[n - 1] }));
}

type LeaveState = { away: boolean; unloading?: boolean };

/**
 * 화면 이탈: 벗어난 뒤 돌아오기 전까지는 한 번만 센다(설계 4.8).
 * 새로 고침·닫기(pagehide)는 다른 탭이나 창으로 옮겨 간 것이 아니므로(공고 2.2-8), 그 뒤의 hidden은 세지 않는다.
 */
export function nextLeave(state: LeaveState, event: "away" | "back" | "unload"): { state: LeaveState; count: boolean } {
  if (event === "back") return { state: { away: false }, count: false };
  if (event === "unload") return { state: { away: state.away, unloading: true }, count: false };
  if (state.unloading) return { state, count: false };
  return { state: { away: true }, count: !state.away };
}

/** 남은 시간(표시용, 판정에는 쓰지 않음). 지나면 0. */
export function remainingMs(startedAt: Date, now: Date): number {
  return Math.max(0, startedAt.getTime() + TIME_LIMIT_MS - now.getTime());
}
