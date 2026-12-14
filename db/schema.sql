-- 마감 판 DB 정의(공고 2.7.2). 2026-12-14에 Supabase MCP `execute_sql`로 운영 DB(프로젝트 uvcrapqfdaqtobqbxueh)의
-- 시스템 목록(pg_attribute, pg_constraint, pg_indexes, pg_trigger, pg_get_functiondef, role_table_grants)을 읽어 옮겼다.
-- 만든 순서와 까닭은 db/migrations/001~005에 있다.
--
-- 접근 제한 요약
-- - 모든 qz_ 테이블: RLS 켬, 허용 정책 0개(pg_policies 0행), anon·authenticated 테이블 권한 없음.
-- - 읽기·쓰기는 Next.js 서버가 secret 키(service_role)로만 한다.
-- - 함수 3개(qz_start_attempt, qz_submit_attempt, qz_increment_leave)는 service_role만 실행할 수 있다.
-- - 트리거 함수 5개는 누구에게도 직접 실행 권한이 없다(트리거로만 실행).

-- ───────────── 테이블과 제약 ─────────────

create table public.qz_profiles (
  user_id uuid not null,
  display_name text not null,
  role text not null,
  created_at timestamp with time zone default now() not null,
  constraint qz_profiles_pkey PRIMARY KEY (user_id),
  constraint qz_profiles_display_name_check CHECK (((char_length(display_name) >= 1) AND (char_length(display_name) <= 40))),
  constraint qz_profiles_role_check CHECK ((role = ANY (ARRAY['setter'::text, 'player'::text]))),
  constraint qz_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);

create table public.qz_contests (
  id uuid default gen_random_uuid() not null,
  setter_id uuid not null,
  title text not null,
  starts_at timestamp with time zone not null,
  ends_at timestamp with time zone not null,
  source_text text default ''::text not null,
  created_at timestamp with time zone default now() not null,
  constraint qz_contests_pkey PRIMARY KEY (id),
  constraint qz_contests_check CHECK ((((ends_at - starts_at) >= '00:06:00'::interval) AND ((ends_at - starts_at) <= '24:00:00'::interval))),
  constraint qz_contests_source_text_check CHECK ((char_length(source_text) <= 20000)),
  constraint qz_contests_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 100))),
  constraint qz_contests_setter_id_fkey FOREIGN KEY (setter_id) REFERENCES qz_profiles(user_id)
);

create table public.qz_questions (
  id uuid default gen_random_uuid() not null,
  contest_id uuid not null,
  body text not null,
  choices text[] not null,
  correct_choice smallint not null,
  approved boolean default false not null,
  criterion text default ''::text not null,
  evidence text default ''::text not null,
  evidence_source text default ''::text not null,
  origin text default 'manual'::text not null,
  created_at timestamp with time zone default now() not null,
  constraint qz_questions_pkey PRIMARY KEY (id),
  constraint qz_questions_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 500))),
  constraint qz_questions_choices_check CHECK ((array_length(choices, 1) = 4)),
  constraint qz_questions_correct_choice_check CHECK (((correct_choice >= 1) AND (correct_choice <= 4))),
  constraint qz_questions_origin_check CHECK ((origin = ANY (ARRAY['manual'::text, 'ai'::text]))),
  constraint qz_questions_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id)
);

create table public.qz_attempts (
  id uuid default gen_random_uuid() not null,
  contest_id uuid not null,
  player_id uuid not null,
  started_at timestamp with time zone not null,
  submitted_at timestamp with time zone,
  score integer,
  is_late boolean,
  leave_count integer default 0 not null,
  constraint qz_attempts_pkey PRIMARY KEY (id),
  constraint qz_attempts_contest_id_player_id_key UNIQUE (contest_id, player_id),
  constraint qz_attempts_check CHECK ((((submitted_at IS NULL) AND (score IS NULL) AND (is_late IS NULL)) OR ((submitted_at IS NOT NULL) AND (score IS NOT NULL) AND (is_late IS NOT NULL)))),
  constraint qz_attempts_leave_count_check CHECK ((leave_count >= 0)),
  constraint qz_attempts_score_check CHECK ((score >= 0)),
  constraint qz_attempts_contest_id_fkey FOREIGN KEY (contest_id) REFERENCES qz_contests(id),
  constraint qz_attempts_player_id_fkey FOREIGN KEY (player_id) REFERENCES qz_profiles(user_id)
);

create table public.qz_attempt_questions (
  attempt_id uuid not null,
  question_id uuid not null,
  "position" smallint not null,
  choice_order smallint[] not null,
  constraint qz_attempt_questions_pkey PRIMARY KEY (attempt_id, question_id),
  constraint qz_attempt_questions_attempt_id_position_key UNIQUE (attempt_id, "position"),
  constraint qz_attempt_questions_choice_order_check CHECK ((array_length(choice_order, 1) = 4)),
  constraint qz_attempt_questions_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES qz_attempts(id),
  constraint qz_attempt_questions_question_id_fkey FOREIGN KEY (question_id) REFERENCES qz_questions(id)
);

create table public.qz_responses (
  attempt_id uuid not null,
  question_id uuid not null,
  choice smallint not null,
  constraint qz_responses_pkey PRIMARY KEY (attempt_id, question_id),
  constraint qz_responses_choice_check CHECK (((choice >= 1) AND (choice <= 4))),
  constraint qz_responses_attempt_id_question_id_fkey FOREIGN KEY (attempt_id, question_id) REFERENCES qz_attempt_questions(attempt_id, question_id)
);

-- ───────────── 색인 ─────────────

CREATE INDEX qz_contests_starts_at_idx ON public.qz_contests USING btree (starts_at DESC);
CREATE INDEX qz_questions_contest_idx ON public.qz_questions USING btree (contest_id);

-- ───────────── 접근 제한(RLS, 정책, 테이블 권한) ─────────────

alter table public.qz_attempt_questions enable row level security;
alter table public.qz_attempts enable row level security;
alter table public.qz_contests enable row level security;
alter table public.qz_profiles enable row level security;
alter table public.qz_questions enable row level security;
alter table public.qz_responses enable row level security;

-- 허용 정책(create policy)은 하나도 없다.

revoke all on table public.qz_profiles, public.qz_contests, public.qz_questions,
  public.qz_attempts, public.qz_attempt_questions, public.qz_responses from anon, authenticated;
-- service_role의 현재 권한: SELECT, INSERT, UPDATE, DELETE(그리고 새 테이블 기본값에서 온 REFERENCES, TRIGGER, TRUNCATE)
grant select, insert, update, delete on table public.qz_profiles, public.qz_contests, public.qz_questions,
  public.qz_attempts, public.qz_attempt_questions, public.qz_responses to service_role;

-- ───────────── 트리거 함수(규칙을 DB에서 한 번 더 막음) ─────────────

CREATE OR REPLACE FUNCTION public.qz_t1_profiles_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.role is distinct from old.role or new.user_id is distinct from old.user_id then
    raise exception 'QZ_BLOCKED: 역할은 바꿀 수 없습니다';
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.qz_t2_questions_frozen()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$
;
CREATE OR REPLACE FUNCTION public.qz_t3_contests_frozen()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if new.setter_id is distinct from old.setter_id then
    raise exception 'QZ_BLOCKED: 출제자는 바꿀 수 없습니다';
  end if;
  if old.starts_at <= now() then
    raise exception 'QZ_BLOCKED: 시작한 대회는 바꿀 수 없습니다';
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.qz_t4_responses_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  raise exception 'QZ_BLOCKED: 낸 답안은 바꿀 수 없습니다';
end $function$
;
CREATE OR REPLACE FUNCTION public.qz_t5_attempts_immutable()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$
;

CREATE TRIGGER qz_t1 BEFORE UPDATE ON public.qz_profiles FOR EACH ROW EXECUTE FUNCTION qz_t1_profiles_immutable();
CREATE TRIGGER qz_t2 BEFORE INSERT OR DELETE OR UPDATE ON public.qz_questions FOR EACH ROW EXECUTE FUNCTION qz_t2_questions_frozen();
CREATE TRIGGER qz_t3 BEFORE UPDATE ON public.qz_contests FOR EACH ROW EXECUTE FUNCTION qz_t3_contests_frozen();
CREATE TRIGGER qz_t4 BEFORE DELETE OR UPDATE ON public.qz_responses FOR EACH ROW EXECUTE FUNCTION qz_t4_responses_immutable();
CREATE TRIGGER qz_t5 BEFORE UPDATE ON public.qz_attempts FOR EACH ROW EXECUTE FUNCTION qz_t5_attempts_immutable();

revoke all on function public.qz_t1_profiles_immutable() from public, anon, authenticated;
revoke all on function public.qz_t2_questions_frozen() from public, anon, authenticated;
revoke all on function public.qz_t3_contests_frozen() from public, anon, authenticated;
revoke all on function public.qz_t4_responses_immutable() from public, anon, authenticated;
revoke all on function public.qz_t5_attempts_immutable() from public, anon, authenticated;

-- ───────────── 서버만 부르는 함수(여러 행을 한 번에 쓰기) ─────────────

CREATE OR REPLACE FUNCTION public.qz_increment_leave(p_attempt_id uuid, p_player_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v integer;
begin
  update public.qz_attempts
     set leave_count = leave_count + 1
   where id = p_attempt_id and player_id = p_player_id and submitted_at is null
  returning leave_count into v;
  return v;
end $function$
;
CREATE OR REPLACE FUNCTION public.qz_start_attempt(p_contest_id uuid, p_player_id uuid, p_started_at timestamp with time zone, p_items jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$
;
CREATE OR REPLACE FUNCTION public.qz_submit_attempt(p_attempt_id uuid, p_submitted_at timestamp with time zone, p_score integer, p_is_late boolean, p_responses jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
end $function$
;

revoke all on function public.qz_start_attempt(uuid, uuid, timestamptz, jsonb) from public, anon, authenticated;
revoke all on function public.qz_submit_attempt(uuid, timestamptz, integer, boolean, jsonb) from public, anon, authenticated;
revoke all on function public.qz_increment_leave(uuid, uuid) from public, anon, authenticated;
grant execute on function public.qz_start_attempt(uuid, uuid, timestamptz, jsonb) to service_role;
grant execute on function public.qz_submit_attempt(uuid, timestamptz, integer, boolean, jsonb) to service_role;
grant execute on function public.qz_increment_leave(uuid, uuid) to service_role;

-- Supabase가 「Enable RLS on new tables automatically」로 만든 함수의 실행 권한 회수(migrations/005)
revoke all on function public.rls_auto_enable() from public, anon, authenticated;
