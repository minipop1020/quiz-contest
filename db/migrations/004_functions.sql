-- 004: 저장만 하는 DB 함수(설계 2.4). 규칙 판단은 서버가 하고, 여기서는 원자적으로 저장한다.

-- 응시 행과 섞은 순서를 함께 넣는다. 이미 응시했으면 유일 제약이 거부한다(23505).
-- p_items: [{"question_id": "...", "position": 1, "choice_order": [3,1,4,2]}, ...]
create function public.qz_start_attempt(
  p_contest_id uuid, p_player_id uuid, p_started_at timestamptz, p_items jsonb
) returns uuid
language plpgsql set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.qz_attempts (contest_id, player_id, started_at)
  values (p_contest_id, p_player_id, p_started_at)
  returning id into v_id;

  insert into public.qz_attempt_questions (attempt_id, question_id, position, choice_order)
  select v_id,
         (e->>'question_id')::uuid,
         (e->>'position')::smallint,
         array(select x::smallint from jsonb_array_elements_text(e->'choice_order') x)
  from jsonb_array_elements(p_items) e;

  return v_id;
end $$;

-- 아직 내지 않은 응시만 제출 처리하고 답안을 넣는다. 이미 냈으면 false.
-- p_responses: [{"question_id": "...", "choice": 2}, ...]
create function public.qz_submit_attempt(
  p_attempt_id uuid, p_submitted_at timestamptz, p_score integer, p_is_late boolean, p_responses jsonb
) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.qz_attempts
     set submitted_at = p_submitted_at, score = p_score, is_late = p_is_late
   where id = p_attempt_id and submitted_at is null;
  if not found then
    return false;
  end if;

  insert into public.qz_responses (attempt_id, question_id, choice)
  select p_attempt_id, (e->>'question_id')::uuid, (e->>'choice')::smallint
  from jsonb_array_elements(p_responses) e;

  return true;
end $$;

-- 본인의 미제출 응시만 화면 이탈 횟수를 1 늘린다. 바뀐 행이 없으면 null.
create function public.qz_increment_leave(p_attempt_id uuid, p_player_id uuid) returns integer
language plpgsql set search_path = '' as $$
declare v integer;
begin
  update public.qz_attempts
     set leave_count = leave_count + 1
   where id = p_attempt_id and player_id = p_player_id and submitted_at is null
  returning leave_count into v;
  return v;
end $$;

-- Postgres는 새 함수의 실행 권한을 PUBLIC에 준다. 회수하고 서버에만 준다(H2).
revoke all on function public.qz_start_attempt(uuid, uuid, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.qz_submit_attempt(uuid, timestamptz, integer, boolean, jsonb) from public, anon, authenticated;
revoke all on function public.qz_increment_leave(uuid, uuid) from public, anon, authenticated;
grant execute on function public.qz_start_attempt(uuid, uuid, timestamptz, jsonb) to service_role;
grant execute on function public.qz_submit_attempt(uuid, timestamptz, integer, boolean, jsonb) to service_role;
grant execute on function public.qz_increment_leave(uuid, uuid) to service_role;
