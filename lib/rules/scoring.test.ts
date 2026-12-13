import { describe, expect, it } from "vitest";
import { elapsedSeconds, isLate, scoreAnswers, readAnswers } from "./scoring";

const s = new Date("2026-12-15T00:00:00Z");
const after = (ms: number) => new Date(s.getTime() + ms);

describe("isLate", () => {
  it("정확히 300초는 제한 시간 안, 1ms라도 넘으면 지각", () => {
    expect(isLate(s, after(300_000))).toBe(false);
    expect(isLate(s, after(300_001))).toBe(true);
  });
});

describe("scoreAnswers", () => {
  it("맞힌 개수를 센다. 고르지 않은 문항은 틀린 것", () => {
    const correct = { a: 1, b: 3, c: 3, d: 4 };
    expect(scoreAnswers({ a: 1, b: 2, c: 3 }, correct)).toBe(2);
    expect(scoreAnswers({}, correct)).toBe(0);
  });

  it("정답 목록에 없는 문항의 답은 점수에 넣지 않는다", () => {
    expect(scoreAnswers({ x: 1, a: 1 }, { a: 1 })).toBe(1);
  });
});

describe("elapsedSeconds", () => {
  it("밀리초를 초로 바꾸고 소수점은 버린다", () => {
    expect(elapsedSeconds(s, after(300_999))).toBe(300);
    expect(elapsedSeconds(s, after(999))).toBe(0);
  });
});

describe("readAnswers", () => {
  const ids = ["q1", "q2", "q3"];
  it("이 응시의 문항에 1~4 정수만 받는다. 고르지 않은 문항은 빠져도 된다", () => {
    expect(readAnswers({ q1: 2, q3: 4 }, ids)).toEqual({ q1: 2, q3: 4 });
    expect(readAnswers({}, ids)).toEqual({});
  });
  it("다른 문항, 범위 밖 번호, 정수가 아닌 값, 객체가 아닌 입력은 거부(null)", () => {
    expect(readAnswers({ qX: 1 }, ids)).toBeNull();
    expect(readAnswers({ q1: 5 }, ids)).toBeNull();
    expect(readAnswers({ q1: 0 }, ids)).toBeNull();
    expect(readAnswers({ q1: 1.5 }, ids)).toBeNull();
    expect(readAnswers({ q1: "1" }, ids)).toBeNull();
    expect(readAnswers(null, ids)).toBeNull();
    expect(readAnswers([1, 2], ids)).toBeNull();
  });
  it("__proto__ 같은 키로 속이지 못한다", () => {
    expect(readAnswers(JSON.parse('{"__proto__": 1}'), ids)).toBeNull();
  });
});
