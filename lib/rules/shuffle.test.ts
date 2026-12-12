import { describe, expect, it } from "vitest";
import { makeAttemptItems, shuffle } from "./shuffle";

describe("shuffle", () => {
  it("피셔–예이츠: rand가 늘 0이면 [1,2,3,4] → [2,3,4,1]", () => {
    expect(shuffle([1, 2, 3, 4], () => 0)).toEqual([2, 3, 4, 1]);
  });

  it("입력을 바꾸지 않고 같은 원소의 순열을 돌려준다", () => {
    const xs = [1, 2, 3, 4, 5];
    const out = shuffle(xs);
    expect(xs).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual(xs);
  });

  it("기본 난수로 여러 번 섞으면 결과가 한 가지만 나오지 않는다", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(shuffle([1, 2, 3, 4]).join(""));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe("makeAttemptItems", () => {
  it("문항 순서와 선택지 순서를 만든다", () => {
    const ids = ["q1", "q2", "q3", "q4", "q5"];
    const items = makeAttemptItems(ids);
    expect(items.map((i) => i.position)).toEqual([1, 2, 3, 4, 5]);
    expect(items.map((i) => i.question_id).sort()).toEqual(ids);
    for (const i of items) expect([...i.choice_order].sort()).toEqual([1, 2, 3, 4]);
  });
});
