import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtKst } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";

// 응시 목록(R-LEAVE-4). 그 대회의 출제자만 본다. 다른 사람에게는 「막힘」 안내만.
export default async function AttemptsPage({ params }: PageProps<"/contests/[id]/attempts">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { data: c, error: ce } = await db().from("qz_contests").select("title, setter_id").eq("id", id).maybeSingle();
  if (ce) throw ce;
  if (!c) notFound();

  const me = await getMe();
  const header = (
    <>
      <h1>{c.title}: 응시 목록</h1>
      <p>
        <Link href={`/contests/${id}`}>대회 화면으로</Link>
      </p>
    </>
  );
  if (me?.userId !== c.setter_id) {
    return (
      <>
        {header}
        <p data-testid="result" className="result">
          막힘: 이 대회의 출제자만 볼 수 있습니다
        </p>
      </>
    );
  }

  const { data: as, error: ae } = await db()
    .from("qz_attempts")
    .select("id, player_id, started_at, submitted_at, score, is_late, leave_count")
    .eq("contest_id", id)
    .order("started_at", { ascending: true });
  if (ae) throw ae;
  const { data: ps, error: pe } = as.length
    ? await db().from("qz_profiles").select("user_id, display_name").in("user_id", as.map((x) => x.player_id))
    : { data: [], error: null };
  if (pe) throw pe;
  const names = new Map(ps.map((p) => [p.user_id, p.display_name]));

  return (
    <>
      {header}
      {as.length === 0 ? (
        <p>아직 응시가 없습니다.</p>
      ) : (
        <table className="board">
          <thead>
            <tr>
              <th>이름</th>
              <th>시작 시각</th>
              <th>상태</th>
              <th>점수</th>
              <th>화면 이탈 횟수</th>
            </tr>
          </thead>
          <tbody>
            {as.map((x) => (
              <tr key={x.id}>
                <td>{names.get(x.player_id) ?? ""}</td>
                <td>{fmtKst(x.started_at)}</td>
                <td>{x.submitted_at === null ? "응시 중" : x.is_late ? "지각" : "제출"}</td>
                <td>{x.score ?? ""}</td>
                <td data-testid="leave-count">{x.leave_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
