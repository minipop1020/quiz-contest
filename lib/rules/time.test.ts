import { describe, expect, it } from "vitest";
import { parseKstInput } from "./time";

describe("parseKstInput", () => {
  const nineKst = "2026-12-15T00:00:00.000Z";

  it("시간대 없는 datetime-local 값은 한국 시각으로 읽는다", () => {
    expect(parseKstInput("2026-12-15T09:00")?.toISOString()).toBe(nineKst);
    expect(parseKstInput("2026-12-15T09:00:30")?.toISOString()).toBe("2026-12-15T00:00:30.000Z");
  });

  it("시간대가 붙은 값은 그대로 읽는다", () => {
    expect(parseKstInput("2026-12-15T09:00:00+09:00")?.toISOString()).toBe(nineKst);
    expect(parseKstInput("2026-12-15T00:00:00Z")?.toISOString()).toBe(nineKst);
  });

  it("그 밖의 형식은 null", () => {
    for (const s of ["2026-12-15 09:00", "", "abc", "2026-13-40T25:99", "2026-12-15"]) {
      expect(parseKstInput(s)).toBeNull();
    }
  });
});
