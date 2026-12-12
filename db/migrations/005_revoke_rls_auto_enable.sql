-- 005: Supabase가 「Enable RLS on new tables automatically」를 켤 때 만든 함수
-- public.rls_auto_enable()은 SECURITY DEFINER인데, 실행 권한 목록이 기본값(PUBLIC 실행 가능)이라
-- anon, authenticated가 /rest/v1/rpc/rls_auto_enable 로 부를 수 있었다(Supabase 보안 점검 WARN, 2026-12-12).
-- 이벤트 트리거로 실행될 때는 이 권한이 필요 없으므로 브라우저 쪽 역할에서 회수한다.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
