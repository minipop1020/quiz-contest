import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions/auth";
import LoginForm from "@/components/LoginForm";
import { getMe } from "@/lib/server/session";

// 첫 화면. 대회 목록은 과제 6에서 넣는다.
export default async function Home({ searchParams }: PageProps<"/">) {
  const me = await getMe();
  if (me && !me.profile) redirect("/onboarding");
  const sp = await searchParams;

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
    </>
  );
}
