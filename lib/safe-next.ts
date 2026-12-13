/** 로그인 뒤 돌아갈 곳. 우리 사이트 안의 경로(/로 시작, // 나 /\ 로 시작하지 않음)만 받는다(H18). */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}
