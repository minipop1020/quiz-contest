import Link from "next/link";
import { notFound } from "next/navigation";
import { fmtKst } from "@/lib/format";
import { isUuid } from "@/lib/ids";
import { contestStatus } from "@/lib/rules/contest";
import { db } from "@/lib/server/db";

// 대회 화면. 보는 사람에 따라 달라지는 영역(출제자·응시자)은 과제 7, 9에서 넣는다.
export default async function ContestPage({ params }: PageProps<"/contests/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { data: c, error } = await db()
    .from("qz_contests")
    .select("id, title, starts_at, ends_at")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!c) notFound();

  const now = new Date();
  return (
    <>
      <h1>{c.title}</h1>
      <p>
        {fmtKst(c.starts_at)} ~ {fmtKst(c.ends_at)} · {contestStatus(new Date(c.starts_at), new Date(c.ends_at), now)}
      </p>
      <p>
        <Link data-testid="leaderboard-link" href={`/contests/${c.id}/leaderboard`}>
          순위표
        </Link>
      </p>
    </>
  );
}
