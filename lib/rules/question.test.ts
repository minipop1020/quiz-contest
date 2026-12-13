import { describe, expect, it } from "vitest";
import { canEditQuestions, readQuestionInput } from "./question";

const fd = (over: Record<string, string> = {}) => {
  const f = new FormData();
  const base: Record<string, string> = {
    body: "  수도는?  ",
    choice1: "서울",
    choice2: "부산",
    choice3: "대구",
    choice4: "인천",
    correct: "1",
    criterion: "",
    evidence: " 수도는 서울이다. ",
    evidence_source: "교과서 3쪽",
  };
  for (const [k, v] of Object.entries({ ...base, ...over })) f.set(k, v);
  return f;
};

describe("readQuestionInput", () => {
  it("정상 입력은 앞뒤 공백을 지운 값으로 읽는다", () => {
    const r = readQuestionInput(fd());
    expect(r).toEqual({
      ok: true,
      value: {
        body: "수도는?",
        choices: ["서울", "부산", "대구", "인천"],
        correct: 1,
        criterion: "",
        evidence: "수도는 서울이다.",
        evidenceSource: "교과서 3쪽",
      },
    });
  });

  it("기준·근거·출처는 비어도 저장할 수 있다", () => {
    expect(readQuestionInput(fd({ evidence: "", evidence_source: "" })).ok).toBe(true);
  });

  it("본문이 비거나 500자를 넘으면 거부", () => {
    expect(readQuestionInput(fd({ body: "   " })).ok).toBe(false);
    expect(readQuestionInput(fd({ body: "가".repeat(500) })).ok).toBe(true);
    expect(readQuestionInput(fd({ body: "가".repeat(501) })).ok).toBe(false);
  });

  it("선택지 하나라도 비거나 500자를 넘으면 거부", () => {
    expect(readQuestionInput(fd({ choice3: " " })).ok).toBe(false);
    expect(readQuestionInput(fd({ choice4: "가".repeat(501) })).ok).toBe(false);
  });

  it("정답 번호는 1~4 정수만", () => {
    for (const c of ["0", "5", "1.5", "", "a", "-1"]) expect(readQuestionInput(fd({ correct: c })).ok).toBe(false);
    for (const c of ["1", "4", " 2 "]) expect(readQuestionInput(fd({ correct: c })).ok).toBe(true);
  });

  it("기준·근거·출처가 2000자를 넘으면 거부", () => {
    expect(readQuestionInput(fd({ criterion: "가".repeat(2001) })).ok).toBe(false);
    expect(readQuestionInput(fd({ evidence: "가".repeat(2001) })).ok).toBe(false);
    expect(readQuestionInput(fd({ evidence_source: "가".repeat(2001) })).ok).toBe(false);
  });

  it("값이 문자열이 아니면(파일 등) 거부", () => {
    const f = fd();
    f.set("body", new Blob(["x"]));
    expect(readQuestionInput(f).ok).toBe(false);
  });
});

describe("canEditQuestions", () => {
  const starts = new Date("2026-12-15T09:00:00+09:00");
  it("시작 시각 전까지만 고칠 수 있다", () => {
    expect(canEditQuestions(starts, new Date(starts.getTime() - 1))).toBe(true);
    expect(canEditQuestions(starts, starts)).toBe(false);
  });
});
