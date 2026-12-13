"use client";

import { useFormAction } from "./useFormAction";
import { signInWithEmail, signInWithGithub } from "@/app/actions/auth";
import ResultBox from "./ResultBox";

export default function LoginForm({ failed }: { failed: boolean }) {
  const { result, onSubmit, pending } = useFormAction(signInWithEmail);
  return (
    <section className="card">
      <h2>로그인</h2>
      <form onSubmit={onSubmit} className="stack">
        <label>
          이메일
          <input data-testid="login-email" name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          비밀번호
          <input data-testid="login-password" name="password" type="password" autoComplete="current-password" required />
        </label>
        <button data-testid="login-submit" type="submit" disabled={pending}>
          로그인
        </button>
      </form>
      <form action={signInWithGithub}>
        <button data-testid="login-github" type="submit">
          깃허브로 로그인
        </button>
      </form>
      <ResultBox result={result ?? (failed ? { kind: "막힘", message: "로그인하지 못했습니다" } : null)} />
    </section>
  );
}
