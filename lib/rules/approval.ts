export const SUPERLATIVES = ["가장", "최초", "최고", "제일", "최대", "최소"];

export type DraftForApproval = {
  body: string;
  choices: string[];
  criterion: string;
  evidence: string;
  evidenceSource: string;
};

/** 승인 검사(설계 4.3). 통과하면 null, 아니면 화면에 보일 이유. */
export function checkApproval(q: DraftForApproval, sourceText: string): string | null {
  const texts = [q.body, ...q.choices];
  if (texts.some((t) => SUPERLATIVES.some((w) => t.includes(w))) && !q.criterion.trim()) {
    return "최상급 표현이 있어 판단 기준을 적어야 합니다";
  }
  const evidence = q.evidence.trim();
  if (!evidence) return "근거 문장을 적어야 합니다";
  if (!sourceText.includes(evidence)) return "근거 문장이 자료에 글자 그대로 없습니다";
  if (!q.evidenceSource.trim()) return "근거의 출처를 적어야 합니다";
  if (new Set(q.choices.map((c) => c.trim())).size !== q.choices.length) return "선택지가 서로 겹칩니다";
  return null;
}
