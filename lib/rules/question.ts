// 문항 입력 검사(설계 4.3). 서버 액션의 3단계(입력 검증)에서 쓴다.

export type QuestionInput = {
  body: string;
  choices: string[];
  correct: number;
  criterion: string;
  evidence: string;
  evidenceSource: string;
};

export type ReadResult = { ok: true; value: QuestionInput } | { ok: false; reason: string };

const TEXT_MAX = 500;
const NOTE_MAX = 2000;

function text(fd: FormData, name: string): string | null {
  const v = fd.get(name);
  return typeof v === "string" ? v.trim() : v === null ? "" : null;
}

/** 폼 값을 읽어 검사한다. 칸 이름: body, choice1~4, correct, criterion, evidence, evidence_source */
export function readQuestionInput(fd: FormData): ReadResult {
  const body = text(fd, "body");
  const choices = [1, 2, 3, 4].map((i) => text(fd, `choice${i}`));
  const correctRaw = text(fd, "correct");
  const criterion = text(fd, "criterion");
  const evidence = text(fd, "evidence");
  const evidenceSource = text(fd, "evidence_source");

  if ([body, correctRaw, criterion, evidence, evidenceSource, ...choices].some((v) => v === null)) {
    return { ok: false, reason: "입력 형식이 맞지 않음" };
  }
  if (!body || body.length > TEXT_MAX) return { ok: false, reason: "본문은 1~500자여야 합니다" };
  if (choices.some((c) => !c || c.length > TEXT_MAX)) return { ok: false, reason: "선택지 4개는 모두 1~500자여야 합니다" };
  if (!/^[1-4]$/.test(correctRaw!)) return { ok: false, reason: "정답 번호는 1~4 가운데 하나여야 합니다" };
  if ([criterion, evidence, evidenceSource].some((v) => v!.length > NOTE_MAX)) {
    return { ok: false, reason: "판단 기준, 근거, 출처는 2000자 이하여야 합니다" };
  }
  return {
    ok: true,
    value: {
      body,
      choices: choices as string[],
      correct: Number(correctRaw),
      criterion: criterion!,
      evidence: evidence!,
      evidenceSource: evidenceSource!,
    },
  };
}

/** 문항·자료는 대회 시작 시각 전까지만 고칠 수 있다(R-Q-10). */
export function canEditQuestions(startsAt: Date, now: Date): boolean {
  return now.getTime() < startsAt.getTime();
}
