"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { ActionResult } from "@/lib/result";

/**
 * 서버 액션을 부르되 폼의 입력값을 지우지 않는다.
 * (<form action={...}>은 액션이 끝나면 입력값을 비워서, 「막힘」 뒤에 다시 고쳐 내기 어렵다.)
 */
export function useFormAction(action: (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>) {
  const [result, dispatch, pending] = useActionState(action, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  };
  return { result, onSubmit, pending };
}
