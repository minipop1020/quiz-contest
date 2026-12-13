import { TIME_LIMIT_MS } from "./time";

/** 지각: 응시 시작부터 제출까지 300초를 넘김(밀리초로 비교). */
export function isLate(startedAt: Date, submittedAt: Date): boolean {
  return submittedAt.getTime() - startedAt.getTime() > TIME_LIMIT_MS;
}

/** 맞힌 개수. answers와 correct 모두 문항 ID → 섞기 전 번호(1~4). */
export function scoreAnswers(answers: Record<string, number>, correct: Record<string, number>): number {
  return Object.keys(correct).filter((id) => answers[id] === correct[id]).length;
}

/** 걸린 시간(초, 소수점 버림). */
export function elapsedSeconds(startedAt: Date, submittedAt: Date): number {
  return Math.floor((submittedAt.getTime() - startedAt.getTime()) / 1000);
}

/** 제출한 답(설계 4.7): 이 응시의 문항 ID → 1~4 정수만. 하나라도 어긋나면 null. 고르지 않은 문항은 빠져도 됨. */
export function readAnswers(input: unknown, questionIds: string[]): Record<string, number> | null {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return null;
  const allowed = new Set(questionIds);
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(input)) {
    if (!allowed.has(id)) return null;
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > 4) return null;
    out[id] = v;
  }
  return out;
}
