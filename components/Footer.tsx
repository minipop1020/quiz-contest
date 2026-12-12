// 모든 화면의 바닥글: 배포된 커밋(build-sha)과 제출자(submitter)
export function shortSha(sha: string | undefined): string {
  return sha && sha.length >= 7 ? sha.slice(0, 7) : "local";
}

export default function Footer() {
  return (
    <footer className="footer">
      <span>
        build <span data-testid="build-sha">{shortSha(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA)}</span>
      </span>
      <span data-testid="submitter">2165 김지민</span>
    </footer>
  );
}
