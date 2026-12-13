import { redirect } from "next/navigation";
import RoleForm from "@/components/RoleForm";
import { getMe } from "@/lib/server/session";
import { authClient } from "@/lib/server/supabase";

export default async function OnboardingPage() {
  const me = await getMe();
  if (!me) redirect("/");
  if (me.profile) redirect("/");

  const { data } = await (await authClient()).auth.getUser();
  const meta = data.user?.user_metadata ?? {};
  const defaultName = String(meta.user_name ?? meta.full_name ?? meta.name ?? "").slice(0, 40);

  return (
    <>
      <h1>역할 고르기</h1>
      <p>처음 로그인했습니다. 역할과 표시 이름을 정해 주세요.</p>
      <RoleForm defaultName={defaultName} />
    </>
  );
}
