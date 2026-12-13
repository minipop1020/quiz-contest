import Link from "next/link";
import { notFound } from "next/navigation";
import { isUuid } from "@/lib/ids";
import { rankLeaderboard } from "@/lib/rules/leaderboard";
import { db } from "@/lib/server/db";

// 순위표(설계 4.10). 누구나 본다. 제한 시간 안에 낸 응시만, 값은 순위·이름·점수·걸린 시간뿐.
export default async function LeaderboardPage({ params }: PageProps<"/contests/[id]/leaderboard">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { data: c, error: ce } = await db().from("qz_contests").select("title").eq("id", id).maybeSingle();
  if (ce) throw ce;
  if (!c) notFound();

  const { data: as, error: ae } = await db()
    .from("qz_attempts")
    .select("player_id, score, started_at, submitted_at")
    .eq("contest_id", id)
    .not("submitted_at", "is", null)
    .eq("is_late", false);
  if (ae) throw ae;

  const { data: ps, error: pe } = as.length
    ? await db().from("qz_profiles").select("user_id, display_name").in("user_id", as.map((x) => x.player_id))
    : { data: [], error: null };
  if (pe) throw pe;
  const names = new Map(ps.map((p) => [p.user_id, p.display_name]));

  const rows = rankLeaderboard(
    as.map((x) => ({
      displayName: names.get(x.player_id) ?? "",
      score: x.score as number,
      startedAt: new Date(x.started_at),
      submittedAt: new Date(x.submitted_at as string),
    })),
  );

  return (
    <>
      <h1>{c.title}: 순위표</h1>
      <p>
        <Link href={`/contests/${id}`}>대회 화면으로</Link>
      </p>
      <p className="muted">제한 시간(5분) 안에 낸 응시만 보입니다. 점수가 같으면 걸린 시간이 짧은 쪽이 앞섭니다.</p>
      {rows.length === 0 ? (
        <p>아직 순위가 없습니다.</p>
      ) : (
        <table className="board">
          <thead>
            <tr>
              <th>순위</th>
              <th>이름</th>
              <th>점수</th>
              <th>걸린 시간(초)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} data-testid="leaderboard-row">
                <td data-testid="rank">{r.rank}</td>
                <td data-testid="name">{r.name}</td>
                <td data-testid="score">{r.score}</td>
                <td data-testid="elapsed">{r.elapsed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
