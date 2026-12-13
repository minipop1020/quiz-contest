import { describe, expect, it } from "vitest";
import { isUuid } from "./ids";

describe("isUuid", () => {
  it("UUID 형식만 받는다", () => {
    expect(isUuid("3f2b8c1e-9a4d-4c2b-8f1a-0b2c3d4e5f60")).toBe(true);
    for (const v of ["not-a-uuid", "", "3f2b8c1e-9a4d-4c2b-8f1a-0b2c3d4e5f6", "' or 1=1 --", null, undefined, 5]) {
      expect(isUuid(v)).toBe(false);
    }
  });
});
