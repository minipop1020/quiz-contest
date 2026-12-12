import { elapsedSeconds } from "./scoring";

export type LbInput = { displayName: string; score: number; startedAt: Date; submittedAt: Date };
export type LbRow = { rank: number; name: string; score: number; elapsed: number };

/** 순위표(설계 4.10). 입력은 제출했고 지각이 아닌 응시만. */
export function rankLeaderboard(rows: LbInput[]): LbRow[] {
  const items = rows.map((r) => ({
    name: r.displayName,
    score: r.score,
    elapsed: elapsedSeconds(r.startedAt, r.submittedAt),
    submitted: r.submittedAt.getTime(),
  }));
  items.sort((a, b) => b.score - a.score || a.elapsed - b.elapsed || a.submitted - b.submitted);
  return items.map((r) => ({
    rank: 1 + items.filter((o) => o.score > r.score || (o.score === r.score && o.elapsed < r.elapsed)).length,
    name: r.name,
    score: r.score,
    elapsed: r.elapsed,
  }));
}
