import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("safeNext", () => {
  it("우리 사이트 안의 경로는 그대로", () => {
    expect(safeNext("/contests/1")).toBe("/contests/1");
    expect(safeNext("/")).toBe("/");
  });

  it("외부 주소나 빈 값은 / 로 바꾼다(H18)", () => {
    for (const v of ["//evil.com", "https://evil.com", "/\\evil.com", "evil.com", "", null]) {
      expect(safeNext(v)).toBe("/");
    }
  });
});
