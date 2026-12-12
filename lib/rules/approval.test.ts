import { describe, expect, it } from "vitest";
import { checkApproval, type DraftForApproval } from "./approval";

const source = "서울은 대한민국의 수도이다. 부산은 항구 도시이다.";
const ok: DraftForApproval = {
  body: "대한민국의 수도는 어디인가?",
  choices: ["서울", "부산", "대구", "광주"],
  criterion: "",
  evidence: "서울은 대한민국의 수도이다",
  evidenceSource: "자료 1문단",
};

describe("checkApproval", () => {
  it("네 조건을 모두 만족하면 null", () => {
    expect(checkApproval(ok, source)).toBeNull();
  });

  it("최상급 표현이 본문에 있으면 판단 기준이 있어야 한다", () => {
    const q = { ...ok, body: "가장 큰 항구 도시는?" };
    expect(checkApproval(q, source)).toEqual(expect.any(String));
    expect(checkApproval({ ...q, criterion: "  " }, source)).toEqual(expect.any(String));
    expect(checkApproval({ ...q, criterion: "자료에 적힌 내용 기준" }, source)).toBeNull();
  });

  it("최상급 표현이 선택지에만 있어도 판단 기준이 있어야 한다", () => {
    const q = { ...ok, choices: ["서울", "최초의 수도", "대구", "광주"] };
    expect(checkApproval(q, source)).toEqual(expect.any(String));
  });

  it("근거 문장은 자료에 글자 그대로 있어야 한다(앞뒤 공백은 무시)", () => {
    expect(checkApproval({ ...ok, evidence: "서울은 한국의 수도이다" }, source)).toEqual(expect.any(String));
    expect(checkApproval({ ...ok, evidence: "  서울은 대한민국의 수도이다  " }, source)).toBeNull();
    expect(checkApproval({ ...ok, evidence: "" }, source)).toEqual(expect.any(String));
  });

  it("근거의 출처가 비어 있으면 거부", () => {
    expect(checkApproval({ ...ok, evidenceSource: "  " }, source)).toEqual(expect.any(String));
  });

  it("앞뒤 공백을 뺀 선택지가 겹치면 거부", () => {
    expect(checkApproval({ ...ok, choices: ["a", "b", "a ", "c"] }, source)).toEqual(expect.any(String));
  });
});
