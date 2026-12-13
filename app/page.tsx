import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import LoginForm from "@/components/LoginForm";
import { fmtKst } from "@/lib/format";
import { contestStatus } from "@/lib/rules/contest";
import { db } from "@/lib/server/db";
import { getMe } from "@/lib/server/session";

export default async function Home({ searchParams }: PageProps<"/">) {
  const me = await getMe();
  if (me && !me.profile) redirect("/onboarding");
  const sp = await searchParams;

  // 대회 목록 전체(쪽 나누기·개수 제한 없음, 시작 시각이 늦은 순)
  const { data: contests, error } = await db()
    .from("qz_contests")
    .select("id, title, starts_at, ends_at")
    .order("starts_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  const now = new Date();

  return (
    <>
      <h1>퀴즈 대회</h1>
      {me?.profile ? (
        <section className="card row">
          <span>
            {me.profile.displayName} ({me.profile.role === "setter" ? "출제자" : "응시자"})
          </span>
          {me.profile.role === "setter" && (
            <Link data-testid="contest-new" href="/contests/new">
              대회 열기
            </Link>
          )}
          <form action={signOut}>
            <button data-testid="logout" type="submit">
              로그아웃
            </button>
          </form>
        </section>
      ) : (
        <LoginForm failed={sp.login === "failed"} />
      )}

      <h2>대회 목록</h2>
      {contests.length === 0 ? (
        <p>아직 대회가 없습니다.</p>
      ) : (
        <ul className="contests">
          {contests.map((c) => (
            <li key={c.id}>
              <Link data-testid="contest-link" href={`/contests/${c.id}`}>
                {c.title}
              </Link>{" "}
              <span className="status">{contestStatus(new Date(c.starts_at), new Date(c.ends_at), now)}</span>{" "}
              <span className="muted">
                {fmtKst(c.starts_at)} ~ {fmtKst(c.ends_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
