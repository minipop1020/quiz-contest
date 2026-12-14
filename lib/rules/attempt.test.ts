import { describe, expect, it } from "vitest";
import { canStartAttempt, isRevealed, nextLeave, orderedChoices, remainingMs } from "./attempt";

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

describe("orderedChoices", () => {
  it("저장된 순서대로 늘어놓되 값은 섞기 전 번호(1~4)다", () => {
    expect(orderedChoices(["가", "나", "다", "라"], [3, 1, 4, 2])).toEqual([
      { value: 3, text: "다" },
      { value: 1, text: "가" },
      { value: 4, text: "라" },
      { value: 2, text: "나" },
    ]);
  });
});

describe("nextLeave", () => {
  it("벗어날 때 한 번만 센다. 돌아온 뒤 다시 벗어나면 또 센다", () => {
    let s = { away: false };
    const r1 = nextLeave(s, "away"); // hidden
    expect(r1.count).toBe(true);
    const r2 = nextLeave(r1.state, "away"); // 이어서 blur도 옴
    expect(r2.count).toBe(false);
    const r3 = nextLeave(r2.state, "back");
    expect(r3.count).toBe(false);
    s = r3.state;
    expect(nextLeave(s, "away").count).toBe(true);
  });

  it("새로 고침·닫기(pagehide 뒤 hidden)는 다른 탭으로 옮겨 간 것이 아니라 세지 않는다(공고 2.2-8)", () => {
    const r1 = nextLeave({ away: false }, "unload"); // pagehide
    expect(r1.count).toBe(false);
    const r2 = nextLeave(r1.state, "away"); // 이어서 visibilitychange(hidden)
    expect(r2.count).toBe(false);
  });

  it("페이지가 다시 보이면(pageshow·visible) 다시 센다", () => {
    const r1 = nextLeave({ away: false }, "unload");
    const r2 = nextLeave(r1.state, "back"); // 뒤로 가기 캐시에서 돌아옴
    expect(nextLeave(r2.state, "away").count).toBe(true);
  });
});

describe("remainingMs", () => {
  it("시작 뒤 5분에서 지난 시간을 뺀다. 지나면 0", () => {
    expect(remainingMs(at("09:05:00"), at("09:06:30"))).toBe(210_000);
    expect(remainingMs(at("09:05:00"), at("09:10:00"))).toBe(0);
    expect(remainingMs(at("09:05:00"), at("09:11:00"))).toBe(0);
  });
});
