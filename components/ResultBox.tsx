import type { ActionResult } from "@/lib/result";

/** 서버 액션 결과를 「kind: message」로 보여 준다. 결과가 없어도 자리(data-testid="result")는 둔다. */
export default function ResultBox({ result }: { result: ActionResult | null }) {
  return (
    <p data-testid="result" className="result" aria-live="polite">
      {result ? `${result.kind}: ${result.message}` : ""}
    </p>
  );
}
