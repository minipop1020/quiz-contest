import { describe, expect, it } from "vitest";
import { fmtKst } from "./format";

describe("fmtKst", () => {
  it("한국 시각으로 연월일과 24시간제 시각을 보여 준다", () => {
    const s = fmtKst("2026-12-15T00:30:00Z");
    expect(s).toContain("2026");
    expect(s).toContain("12");
    expect(s).toContain("15");
    expect(s).toContain("09:30");
  });

  it("Date도 받는다", () => {
    expect(fmtKst(new Date("2026-12-15T14:05:00Z"))).toContain("23:05");
  });
});
