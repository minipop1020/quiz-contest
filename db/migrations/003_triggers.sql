-- 003: 불변 규칙 트리거(설계 2.3). 거부 메시지는 모두 'QZ_BLOCKED:'로 시작한다.

-- T1: 역할과 사용자 ID는 바꿀 수 없다
create function public.qz_t1_profiles_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from old.role or new.user_id is distinct from old.user_id then
    raise exception 'QZ_BLOCKED: 역할은 바꿀 수 없습니다';
  end if;
  return new;
end $$;
create trigger qz_t1 before update on public.qz_profiles
  for each row execute function public.qz_t1_profiles_immutable();

-- T2: 시작한 대회의 문항은 추가·수정·삭제할 수 없다
create function public.qz_t2_questions_frozen() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and exists (
       select 1 from public.qz_contests c where c.id = old.contest_id and c.starts_at <= now()) then
    raise exception 'QZ_BLOCKED: 시작한 대회의 문항은 바꿀 수 없습니다';
  end if;
  if tg_op in ('INSERT', 'UPDATE') and exists (
       select 1 from public.qz_contests c where c.id = new.contest_id and c.starts_at <= now()) then
    raise exception 'QZ_BLOCKED: 시작한 대회의 문항은 바꿀 수 없습니다';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger qz_t2 before insert or update or delete on public.qz_questions
  for each row execute function public.qz_t2_questions_frozen();

-- T3: 시작한 대회는 고칠 수 없고, 출제자는 언제나 바꿀 수 없다
create function public.qz_t3_contests_frozen() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.setter_id is distinct from old.setter_id then
    raise exception 'QZ_BLOCKED: 출제자는 바꿀 수 없습니다';
  end if;
  if old.starts_at <= now() then
    raise exception 'QZ_BLOCKED: 시작한 대회는 바꿀 수 없습니다';
  end if;
  return new;
end $$;
create trigger qz_t3 before update on public.qz_contests
  for each row execute function public.qz_t3_contests_frozen();

-- T4: 낸 답안은 고치거나 지울 수 없다
create function public.qz_t4_responses_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'QZ_BLOCKED: 낸 답안은 바꿀 수 없습니다';
end $$;
create trigger qz_t4 before update or delete on public.qz_responses
  for each row execute function public.qz_t4_responses_immutable();

-- T5: 제출한 응시는 고칠 수 없고, 대회·응시자·시작 시각은 언제나 바꿀 수 없다
create function public.qz_t5_attempts_immutable() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.submitted_at is not null then
    raise exception 'QZ_BLOCKED: 제출한 응시는 바꿀 수 없습니다';
  end if;
  if new.contest_id is distinct from old.contest_id
     or new.player_id is distinct from old.player_id
     or new.started_at is distinct from old.started_at then
    raise exception 'QZ_BLOCKED: 응시의 대회, 응시자, 시작 시각은 바꿀 수 없습니다';
  end if;
  return new;
end $$;
create trigger qz_t5 before update on public.qz_attempts
  for each row execute function public.qz_t5_attempts_immutable();

-- 트리거 함수도 직접 부를 수 없게 실행 권한을 회수한다
revoke all on function public.qz_t1_profiles_immutable() from public, anon, authenticated;
revoke all on function public.qz_t2_questions_frozen() from public, anon, authenticated;
revoke all on function public.qz_t3_contests_frozen() from public, anon, authenticated;
revoke all on function public.qz_t4_responses_immutable() from public, anon, authenticated;
revoke all on function public.qz_t5_attempts_immutable() from public, anon, authenticated;
