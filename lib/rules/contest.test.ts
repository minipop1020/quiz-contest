import { describe, expect, it } from "vitest";
import { checkContest, contestStatus } from "./contest";

const at = (hms: string) => new Date(`2026-12-15T${hms}+09:00`);
const ok = { title: "시험 대회", startsAt: at("09:00:00"), endsAt: at("09:06:00"), now: at("09:00:40") };

describe("checkContest", () => {
  it("이번 분에 시작하는 6분짜리 대회는 통과", () => {
    expect(checkContest(ok)).toBeNull();
  });

  it("지난 분에 시작하는 대회는 거부", () => {
    expect(checkContest({ ...ok, startsAt: at("08:59:00") })).toEqual(expect.any(String));
  });

  it("시작 시각 59.999초 뒤는 통과, 정확히 60초 뒤는 거부", () => {
    const s = ok.startsAt.getTime();
    expect(checkContest({ ...ok, now: new Date(s + 59_999) })).toBeNull();
    expect(checkContest({ ...ok, now: new Date(s + 60_000) })).toEqual(expect.any(String));
  });

  it("길이는 6분 이상 24시간 이하", () => {
    const s = ok.startsAt.getTime();
    const len = (ms: number) => checkContest({ ...ok, endsAt: new Date(s + ms) });
    expect(len(359_000)).toEqual(expect.any(String));
    expect(len(360_000)).toBeNull();
    expect(len(86_400_000)).toBeNull();
    expect(len(86_401_000)).toEqual(expect.any(String));
    expect(len(-60_000)).toEqual(expect.any(String));
  });

  it("이름은 공백을 뺀 1~100자", () => {
    expect(checkContest({ ...ok, title: "" })).toEqual(expect.any(String));
    expect(checkContest({ ...ok, title: "   " })).toEqual(expect.any(String));
    expect(checkContest({ ...ok, title: "가".repeat(101) })).toEqual(expect.any(String));
    expect(checkContest({ ...ok, title: "가".repeat(100) })).toBeNull();
  });
});

describe("contestStatus", () => {
  const s = at("09:00:00");
  const e = at("09:10:00");
  it("시작 전, 진행 중, 끝남", () => {
    expect(contestStatus(s, e, at("08:59:59"))).toBe("시작 전");
    expect(contestStatus(s, e, s)).toBe("진행 중");
    expect(contestStatus(s, e, at("09:09:59"))).toBe("진행 중");
    expect(contestStatus(s, e, e)).toBe("끝남");
  });
});
