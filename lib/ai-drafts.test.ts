import { describe, expect, it } from "vitest";
import { parseDrafts } from "./ai-drafts";

const one = {
  body: "한국의 수도는?",
  choices: ["서울", "부산", "대구", "인천"],
  correct: 1,
  criterion: "",
  evidence: "한국의 수도는 서울이다.",
};

describe("parseDrafts", () => {
  it("정상 JSON에서 문항을 꺼낸다", () => {
    const r = parseDrafts(JSON.stringify({ questions: [one, { ...one, body: "둘째", correct: 4 }] }));
    expect(r).toHaveLength(2);
    expect(r[0]).toEqual(one);
    expect(r[1].correct).toBe(4);
  });

  it("코드 블록(```json)이나 앞뒤 설명 글로 감싼 JSON도 읽는다", () => {
    const text = "다음은 문항입니다.\n```json\n" + JSON.stringify({ questions: [one] }) + "\n```\n끝.";
    expect(parseDrafts(text)).toEqual([one]);
  });

  it("선택지가 4개가 아니거나 정답 번호가 1~4가 아니면 버린다", () => {
    const r = parseDrafts(
      JSON.stringify({
        questions: [
          { ...one, choices: ["가", "나", "다"] },
          { ...one, correct: 0 },
          { ...one, correct: "2" },
          { ...one, body: "" },
          one,
        ],
      }),
    );
    expect(r).toEqual([one]);
  });

  it("criterion·evidence가 없으면 빈 글로 채우고, 글자는 앞뒤 공백을 지운다", () => {
    const r = parseDrafts(JSON.stringify({ questions: [{ body: " 문항 ", choices: [" a", "b ", "c", "d"], correct: 2 }] }));
    expect(r).toEqual([{ body: "문항", choices: ["a", "b", "c", "d"], correct: 2, criterion: "", evidence: "" }]);
  });

  it("500자를 넘는 본문이나 선택지는 버린다", () => {
    expect(parseDrafts(JSON.stringify({ questions: [{ ...one, body: "가".repeat(501) }] }))).toEqual([]);
  });

  it("깨진 JSON이나 모양이 다른 응답은 빈 배열", () => {
    expect(parseDrafts("{ questions: [")).toEqual([]);
    expect(parseDrafts("문항을 만들 수 없습니다")).toEqual([]);
    expect(parseDrafts(JSON.stringify({ items: [one] }))).toEqual([]);
    expect(parseDrafts("")).toEqual([]);
  });

  it("문항은 많아야 5개까지만 쓴다", () => {
    expect(parseDrafts(JSON.stringify({ questions: Array(9).fill(one) }))).toHaveLength(5);
  });
});
