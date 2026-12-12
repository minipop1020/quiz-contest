import { describe, expect, it } from "vitest";
import { rankLeaderboard, type LbInput } from "./leaderboard";

const s = new Date("2026-12-15T00:00:00Z").getTime();
const row = (displayName: string, score: number, ms: number, startOffset = 0): LbInput => ({
  displayName,
  score,
  startedAt: new Date(s + startOffset),
  submittedAt: new Date(s + startOffset + ms),
});

describe("rankLeaderboard", () => {
  it("점수 높은 순, 같으면 걸린 시간 짧은 순, 공동 순위 다음은 건너뛴다", () => {
    const out = rankLeaderboard([
      row("D", 2, 50_000),
      row("C", 3, 120_000),
      row("A", 3, 100_000),
      row("B", 3, 100_000, 1_000),
    ]);
    expect(out.map((r) => [r.name, r.rank, r.score, r.elapsed])).toEqual([
      ["A", 1, 3, 100],
      ["B", 1, 3, 100],
      ["C", 3, 3, 120],
      ["D", 4, 2, 50],
    ]);
  });

  it("초 단위로 버린 시간이 같으면 같은 순위, 표시 순서는 먼저 낸 사람", () => {
    const out = rankLeaderboard([row("늦게", 3, 100_900, 5_000), row("먼저", 3, 100_100)]);
    expect(out.map((r) => [r.name, r.rank, r.elapsed])).toEqual([
      ["먼저", 1, 100],
      ["늦게", 1, 100],
    ]);
  });

  it("돌려주는 값은 rank, name, score, elapsed뿐", () => {
    expect(Object.keys(rankLeaderboard([row("A", 1, 1_000)])[0]).sort()).toEqual(["elapsed", "name", "rank", "score"]);
  });
});
