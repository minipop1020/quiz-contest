-- 001: 테이블(설계 2.1). 굵은 필수 열은 공고 2.7.3의 이름 그대로.

create table public.qz_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role         text not null check (role in ('setter', 'player')),
  created_at   timestamptz not null default now()
);

create table public.qz_contests (
  id          uuid primary key default gen_random_uuid(),
  setter_id   uuid not null references public.qz_profiles(user_id),
  title       text not null check (char_length(title) between 1 and 100),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  source_text text not null default '' check (char_length(source_text) <= 20000),
  created_at  timestamptz not null default now(),
  check (ends_at - starts_at between interval '6 minutes' and interval '24 hours')
);

create table public.qz_questions (
  id              uuid primary key default gen_random_uuid(),
  contest_id      uuid not null references public.qz_contests(id),
  body            text not null check (char_length(body) between 1 and 500),
  choices         text[] not null check (array_length(choices, 1) = 4),
  correct_choice  smallint not null check (correct_choice between 1 and 4),
  approved        boolean not null default false,
  criterion       text not null default '',
  evidence        text not null default '',
  evidence_source text not null default '',
  origin          text not null default 'manual' check (origin in ('manual', 'ai')),
  created_at      timestamptz not null default now()
);

create table public.qz_attempts (
  id           uuid primary key default gen_random_uuid(),
  contest_id   uuid not null references public.qz_contests(id),
  player_id    uuid not null references public.qz_profiles(user_id),
  started_at   timestamptz not null,
  submitted_at timestamptz,
  score        integer check (score >= 0),
  is_late      boolean,
  leave_count  integer not null default 0 check (leave_count >= 0),
  unique (contest_id, player_id),
  check ((submitted_at is null and score is null and is_late is null)
      or (submitted_at is not null and score is not null and is_late is not null))
);

-- 새로 더한 테이블: 응시마다 섞은 순서
create table public.qz_attempt_questions (
  attempt_id   uuid not null references public.qz_attempts(id),
  question_id  uuid not null references public.qz_questions(id),
  position     smallint not null,
  choice_order smallint[] not null check (array_length(choice_order, 1) = 4),
  primary key (attempt_id, question_id),
  unique (attempt_id, position)
);

create table public.qz_responses (
  attempt_id  uuid not null,
  question_id uuid not null,
  choice      smallint not null check (choice between 1 and 4),
  primary key (attempt_id, question_id),
  foreign key (attempt_id, question_id)
    references public.qz_attempt_questions(attempt_id, question_id)
);

create index qz_contests_starts_at_idx on public.qz_contests (starts_at desc);
create index qz_questions_contest_idx on public.qz_questions (contest_id);
