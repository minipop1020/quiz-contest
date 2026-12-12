import { describe, expect, it } from "vitest";
import { canStartAttempt, isRevealed } from "./attempt";

const at = (hms: string) => new Date(`2026-12-15T${hms}+09:00`);
const ok = {
  role: "player" as const,
  startsAt: at("09:00:00"),
  endsAt: at("09:10:00"),
  approvedCount: 5,
  hasAttempt: false,
  now: at("09:05:00"),
};

describe("canStartAttempt", () => {
  it("조건을 모두 만족하면 null", () => {
    expect(canStartAttempt(ok)).toBeNull();
  });

  it("응시자만 응시할 수 있다", () => {
    expect(canStartAttempt({ ...ok, role: "setter" })).toEqual(expect.any(String));
    expect(canStartAttempt({ ...ok, role: null })).toEqual(expect.any(String));
  });

  it("시작 시각 정각부터 종료 시각 직전까지만", () => {
    expect(canStartAttempt({ ...ok, now: at("08:59:59") })).toEqual(expect.any(String));
    expect(canStartAttempt({ ...ok, now: ok.startsAt })).toBeNull();
    expect(canStartAttempt({ ...ok, now: new Date(ok.endsAt.getTime() - 1) })).toBeNull();
    expect(canStartAttempt({ ...ok, now: ok.endsAt })).toEqual(expect.any(String));
  });

  it("승인된 문항이 5~20개여야 한다", () => {
    expect(canStartAttempt({ ...ok, approvedCount: 4 })).toEqual(expect.any(String));
    expect(canStartAttempt({ ...ok, approvedCount: 20 })).toBeNull();
    expect(canStartAttempt({ ...ok, approvedCount: 21 })).toEqual(expect.any(String));
  });

  it("이미 응시했으면 거부", () => {
    expect(canStartAttempt({ ...ok, hasAttempt: true })).toEqual(expect.any(String));
  });
});

describe("isRevealed", () => {
  it("종료 시각 5분 뒤부터 공개", () => {
    const e = at("09:10:00");
    expect(isRevealed(e, new Date(e.getTime() + 299_999))).toBe(false);
    expect(isRevealed(e, new Date(e.getTime() + 300_000))).toBe(true);
  });
});
