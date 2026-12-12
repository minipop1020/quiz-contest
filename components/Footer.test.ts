import { describe, expect, it } from "vitest";
import { shortSha } from "./Footer";

describe("shortSha", () => {
  it("커밋 번호의 앞 7자리를 보여 준다", () => {
    expect(shortSha("8eddd79a1b2c3d4e5f60718293a4b5c6d7e8f901")).toBe("8eddd79");
  });
  it("값이 없으면 local", () => {
    expect(shortSha(undefined)).toBe("local");
    expect(shortSha("")).toBe("local");
  });
});
