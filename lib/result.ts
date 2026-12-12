// 서버 액션이 돌려주는 결과(설계 5절). 화면의 result 요소에 「kind: message」로 보인다.
export type ResultKind = "제출" | "지각" | "막힘" | "실패" | "완료" | "오류";
export type ActionResult = { kind: ResultKind; message: string };

export function res(kind: ResultKind, message: string): ActionResult {
  return { kind, message };
}

const BLOCK_CODES: Record<string, string> = {
  "23505": "이미 처리된 요청입니다",
  "23503": "대상이 없거나 맞지 않습니다",
  "23514": "입력 값이 규칙에 맞지 않습니다",
};

/** DB 오류를 결과로 바꾼다. 규칙 때문에 거부된 것은 반드시 「막힘」, 내부 내용은 브라우저에 보내지 않는다. */
export function fromDbError(e: unknown): ActionResult {
  const err = (e ?? {}) as { code?: string; message?: string };
  const message = typeof err.message === "string" ? err.message : "";
  if (message.startsWith("QZ_BLOCKED:")) return res("막힘", message.slice("QZ_BLOCKED:".length).trim());
  if (err.code && BLOCK_CODES[err.code]) return res("막힘", BLOCK_CODES[err.code]);
  console.error("[db error]", e);
  return res("오류", "처리하지 못했습니다");
}
