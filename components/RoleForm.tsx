"use client";

import { useActionState } from "react";
import { chooseRole } from "@/app/actions/auth";
import ResultBox from "./ResultBox";

export default function RoleForm({ defaultName }: { defaultName: string }) {
  const [result, action, pending] = useActionState(chooseRole, null);
  return (
    <form action={action} className="stack">
      <fieldset>
        <legend>역할(한 번 고르면 바꿀 수 없습니다)</legend>
        <label>
          <input type="radio" name="role" value="setter" required /> 출제자
        </label>
        <label>
          <input type="radio" name="role" value="player" /> 응시자
        </label>
      </fieldset>
      <label>
        표시 이름
        <input name="display_name" defaultValue={defaultName} maxLength={40} required />
      </label>
      <button type="submit" disabled={pending}>
        저장
      </button>
      <ResultBox result={result} />
    </form>
  );
}
