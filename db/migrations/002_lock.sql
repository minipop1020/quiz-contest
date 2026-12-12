-- 002: 잠금(설계 2.2). RLS를 켜고 허용 정책은 만들지 않는다.
-- 브라우저 쪽 역할(anon, authenticated)의 권한은 모두 회수하고 서버(service_role)에만 준다.
do $$
declare t text;
begin
  foreach t in array array['qz_profiles', 'qz_contests', 'qz_questions',
                           'qz_attempts', 'qz_attempt_questions', 'qz_responses']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;
