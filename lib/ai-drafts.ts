// AI 응답에서 문항 초안을 꺼내는 순수 함수(설계 4.4의 4번). 모양이 맞는 문항만 쓴다.

export type AiDraft = { body: string; choices: string[]; correct: number; criterion: string; evidence: string };

const MAX_DRAFTS = 5;
const TEXT_MAX = 500;
const NOTE_MAX = 2000;

/** 글에서 JSON 부분만 꺼낸다: 코드 블록이 있으면 그 안, 없으면 첫 '{'부터 마지막 '}'까지. */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch {
    return null;
  }
}

const str = (v: unknown, max: number): string | null => {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length <= max ? t : null;
};

function toDraft(q: unknown): AiDraft | null {
  if (typeof q !== "object" || q === null) return null;
  const o = q as Record<string, unknown>;
  const body = str(o.body, TEXT_MAX);
  if (!body) return null;
  if (!Array.isArray(o.choices) || o.choices.length !== 4) return null;
  const choices = o.choices.map((c) => str(c, TEXT_MAX));
  if (choices.some((c) => !c)) return null;
  if (typeof o.correct !== "number" || !Number.isInteger(o.correct) || o.correct < 1 || o.correct > 4) return null;
  const criterion = str(o.criterion, NOTE_MAX);
  const evidence = str(o.evidence, NOTE_MAX);
  if (criterion === null || evidence === null) return null;
  return { body, choices: choices as string[], correct: o.correct, criterion, evidence };
}

/** AI 응답 글 → 쓸 만한 초안 목록(최대 5개). 읽을 수 없으면 빈 배열. */
export function parseDrafts(text: string): AiDraft[] {
  const data = extractJson(text);
  if (typeof data !== "object" || data === null || !Array.isArray((data as { questions?: unknown }).questions)) return [];
  return (data as { questions: unknown[] }).questions
    .map(toDraft)
    .filter((d): d is AiDraft => d !== null)
    .slice(0, MAX_DRAFTS);
}
