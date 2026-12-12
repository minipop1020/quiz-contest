# 설계: 공정한 온라인 퀴즈 대회 웹 앱

- 근거 문서: `docs/PRD.md`(커밋 `17b434b`), `docs/기말 과제 공고 261204.pdf`(커밋 `7d8f1fd`)
- 작성일: 2026-12-10
- 요구 번호(`R-…`)는 PRD의 것이다. 허점 번호(`H…`)와 결정 번호(`D…`)는 이 문서에서 정한다.

---

## 0. 결정 기록

| 번호 | 결정 | 까닭 |
|---|---|---|
| D1 | **서버 전담 + DB 잠금.** 브라우저는 DB 테이블에 접근하지 못한다. 모든 읽기와 쓰기는 Next.js 서버가 secret 키로 하고, 규칙도 서버(`lib/rules/`)에서 검사한다. 간단한 불변 규칙은 DB 제약과 트리거로 한 번 더 막는다. | 채점자는 publishable 키로 DB에 직접 요청할 수 있다. 테이블을 통째로 잠그면 RLS 정책을 하나하나 맞출 필요가 없다. 규칙이 TypeScript 한 곳에 모여 읽고 시험하기 쉽다. |
| D2 | **시계는 앱 서버 하나.** 진행 여부, 지각, 정답 공개 판정과 `started_at`·`submitted_at` 기록은 모두 앱 서버 시각(`new Date()`)으로 한다. DB 트리거의 "시작 뒤 수정 금지"만 DB 시각 `now()`를 쓴다(두 번째 방어선이라 몇 밀리초 차이는 문제없음). | 시계를 섞으면 경계에서 판정이 갈린다. |
| D3 | **시작 시각 허용 오차 60초.** `starts_at > 서버 시각 − 60초`이면 받는다. | `datetime-local` 칸은 분 단위라 초가 잘린다. 이 규칙이면 "이번 분"은 항상 받고 "지난 분"은 항상 거부한다. 공고 2.2-3 「지금 이후」를 분 단위 입력에 맞게 해석한 것이다. |
| D4 | **넣지 않는 기능**: 대회 시각 수정, 승인 취소, 대회 삭제, 고른 답의 자동 저장. | 공고가 요구하지 않는다. 기능이 없으면 "시작 뒤 금지"도 저절로 지켜진다(공고 2.4의 「숨기기」). |
| D5 | **넣는 기능**: 시작 전 초안 수정과 문항 삭제. | AI 초안에 근거를 채워야 하고, 승인한 문항이 20개를 넘으면 줄일 수 있어야 한다. |
| D6 | **채점용 표지 `question-*`는 새 문항 양식에만 붙인다.** 초안 카드 안의 수정 칸에는 붙이지 않는다. | 같은 표지가 여러 개 있으면 채점 프로그램이 칸을 잘못 찾는다. |
| D7 | **AI 초안의 근거의 출처는 비워 둔다.** | AI는 자료를 어디서 가져왔는지 모른다. 지어내면 안 된다. 출제자가 채운 뒤 승인한다. |
| D8 | **Supabase의 이메일 확인 설정은 켜 둔다.** 채점용 계정은 관리 기능으로 "확인됨" 상태로 만든다. | 채점용 계정은 확인 메일 없이 로그인되고(공고 4.2-1), 다른 사람이 Auth API로 가입한 계정은 확인 전에는 로그인하지 못한다. |
| D9 | **역할은 첫 로그인 뒤 고른다.** 응시는 `player`만 한다. 지각은 `> 300초`. 정답은 공개 뒤에도 출제자와 응시자 본인의 `my-answers`에만 보인다. | PRD 9절의 결정(2026-12-10). |
| D10 | **Supabase 프로젝트는 이 앱 전용으로 새로 만든다**(지역: 서울, 2026-12-12 결정). | 계정에 있는 기존 프로젝트 `study`는 다른 앱의 테이블이 있고 깃허브 로그인이 꺼져 있어 재사용해도 아끼는 시간이 없다. 상태가 원인 모를 「Unhealthy」로 나온다. 채점자에게 내는 publishable 키가 이 앱 전용이 된다. 무료 요금제 한도(활성 2개)에 자리가 있다. 공고 2.7.2는 새 프로젝트를 요구하지도 막지도 않는다. |

---

## 1. 전체 구조

```
브라우저 ──(쿠키의 로그인 세션)──▶ Next.js 서버 (Vercel)
   │                              ├─ 1. 누구인지: supabase.auth.getUser()
   │                              ├─ 2. 규칙 검사: lib/rules/ (순수 함수)
   │                              └─ 3. DB 읽기·쓰기: secret 키 (lib/server/db.ts)
   │
   └─ publishable 키: 로그인(Supabase Auth)에만 씀
                                   Supabase DB: qz_ 테이블 RLS 켬, 허용 정책 0개, anon·authenticated 권한 회수
```

### 1.1 스택

| 구분 | 선택 |
|---|---|
| 앱 | Next.js(App Router), TypeScript, React 서버 컴포넌트 |
| 쓰기 | 서버 액션(`'use server'`) |
| 로그인 | Supabase Auth(깃허브 OAuth, 이메일·비밀번호), `@supabase/ssr`로 쿠키 세션 |
| DB | Supabase Postgres |
| AI | 오픈라우터 Chat Completions API를 `fetch`로 호출(SDK를 쓰지 않음) |
| 배포 | Vercel(기본 브랜치 `main` → Production) |
| 시험 | Vitest(규칙 함수), Supabase MCP(DB 설정), Playwright MCP(배포 앱) |
| 꾸밈 | 기본 CSS만 쓴다(Tailwind 등을 넣지 않음) |

추가하는 패키지는 `@supabase/supabase-js`, `@supabase/ssr`, `server-only`, `vitest`뿐이다.

### 1.2 폴더 구조

```
app/
  layout.tsx                    공통 레이아웃(바닥글: build-sha, submitter)
  page.tsx                      첫 화면: 대회 목록 + 로그인
  auth/callback/route.ts        깃허브 인증 뒤 돌아오는 곳
  onboarding/page.tsx           역할과 표시 이름 고르기
  contests/new/page.tsx         대회 개최
  contests/[id]/page.tsx        대회 화면
  contests/[id]/attempt/page.tsx      응시 화면
  contests/[id]/my/page.tsx           내 답안
  contests/[id]/leaderboard/page.tsx  순위표
  contests/[id]/attempts/page.tsx     응시 목록(출제자)
  actions/                      서버 액션: auth.ts, contest.ts, question.ts, attempt.ts, ai.ts
components/                     화면 조각(ResultBox, AttemptForm, LeaveTracker 등)
lib/
  rules/                        순수 규칙 함수와 단위 시험(*.test.ts)
  server/                       서버 전용: db.ts(secret 키), session.ts(현재 사용자와 프로필), supabase.ts(@supabase/ssr)
  format.ts                     한국 시각 표시
db/
  migrations/                   개발 중 적용한 SQL(번호 순)
  schema.sql                    마감 판의 DB 정의(마감 직전에 내보냄, R-DB-5)
scripts/
  create-test-accounts.mjs      채점용 계정 5개 만들기(비밀번호는 환경 변수에서 읽음)
```

### 1.3 서버 액션의 공통 순서

서버 액션도 누구나 직접 호출할 수 있는 공개 주소다. 그래서 **모든 서버 액션은 아래 순서를 빠짐없이 지킨다.** 화면에서 단추를 숨긴 것은 믿지 않는다.

1. 로그인 확인: `supabase.auth.getUser()`(서버가 Supabase에 토큰을 검증받는 함수)로 사용자를 얻는다. 쿠키만 읽는 `getSession()`은 쓰지 않는다.
2. 프로필과 역할 확인: `qz_profiles`에서 역할을 읽는다.
3. 입력 검증: 형식, 길이, 범위를 검사한다(H8, H19).
4. 소유자 확인: 대회는 `setter_id`, 응시는 `player_id`가 현재 사용자인지 본다(H3).
5. 규칙 검사: `lib/rules/`의 함수로 검사한다.
6. DB 쓰기: `lib/server/db.ts`의 secret 키 클라이언트로 쓴다.
7. 결과 돌려주기: `{ kind, message }`(5절).

---

## 2. 데이터 모델

공고의 필수 열(공고 2.7.3)은 이름을 그대로 쓴다. 표의 굵은 열이 필수 열이다.

### 2.1 테이블

```sql
create table qz_profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,  -- 필수
  display_name text not null check (char_length(display_name) between 1 and 40), -- 필수
  role         text not null check (role in ('setter', 'player')),             -- 필수
  created_at   timestamptz not null default now()
);

create table qz_contests (
  id          uuid primary key default gen_random_uuid(),                       -- 필수
  setter_id   uuid not null references qz_profiles(user_id),                    -- 필수
  title       text not null check (char_length(title) between 1 and 100),       -- 필수
  starts_at   timestamptz not null,                                             -- 필수
  ends_at     timestamptz not null,                                             -- 필수
  source_text text not null default '' check (char_length(source_text) <= 20000), -- 대회의 자료
  created_at  timestamptz not null default now(),
  check (ends_at - starts_at between interval '6 minutes' and interval '24 hours')
);

create table qz_questions (
  id              uuid primary key default gen_random_uuid(),                   -- 필수
  contest_id      uuid not null references qz_contests(id),                     -- 필수
  body            text not null check (char_length(body) between 1 and 500),    -- 필수
  choices         text[] not null check (array_length(choices, 1) = 4),         -- 필수
  correct_choice  smallint not null check (correct_choice between 1 and 4),     -- 필수(섞기 전 번호)
  approved        boolean not null default false,                               -- 필수
  criterion       text not null default '',                                     -- 판단 기준
  evidence        text not null default '',                                     -- 근거 문장
  evidence_source text not null default '',                                     -- 근거의 출처
  origin          text not null default 'manual' check (origin in ('manual', 'ai')),
  created_at      timestamptz not null default now()
);

create table qz_attempts (
  id           uuid primary key default gen_random_uuid(),                      -- 필수
  contest_id   uuid not null references qz_contests(id),                        -- 필수
  player_id    uuid not null references qz_profiles(user_id),                   -- 필수
  started_at   timestamptz not null,                                            -- 필수(앱 서버 시각)
  submitted_at timestamptz,                                                     -- 필수(앱 서버 시각)
  score        integer check (score >= 0),                                      -- 필수
  is_late      boolean,                                                         -- 지각 여부
  leave_count  integer not null default 0 check (leave_count >= 0),             -- 화면 이탈 횟수
  unique (contest_id, player_id),                                               -- 한 번만 응시(R-ATT-3)
  check ((submitted_at is null and score is null and is_late is null)
      or (submitted_at is not null and score is not null and is_late is not null))
);

-- 새로 더한 테이블: 응시마다 섞은 순서(R-ATT-6)
create table qz_attempt_questions (
  attempt_id   uuid not null references qz_attempts(id),
  question_id  uuid not null references qz_questions(id),
  position     smallint not null,                                               -- 보이는 순서(1부터)
  choice_order smallint[] not null check (array_length(choice_order, 1) = 4),   -- 예: {3,1,4,2}
  primary key (attempt_id, question_id),
  unique (attempt_id, position)
);

create table qz_responses (
  attempt_id  uuid not null,                                                    -- 필수
  question_id uuid not null,                                                    -- 필수
  choice      smallint not null check (choice between 1 and 4),                 -- 필수(섞기 전 번호)
  primary key (attempt_id, question_id),
  -- 그 응시에 들어 있는 문항에만 답할 수 있음(H8)
  foreign key (attempt_id, question_id) references qz_attempt_questions(attempt_id, question_id)
);
```

**관계**: 프로필 1 — N 대회(출제자), 대회 1 — N 문항, 대회 1 — N 응시, 프로필 1 — N 응시(응시자), 응시 1 — N 응시 문항(섞은 순서), 응시 문항 1 — 0..1 답안.

**PRD와 다른 점**(README에 적음, R-DB-4): 필수 테이블과 열은 그대로 두었고 옮긴 열은 없다. `qz_attempt_questions` 테이블과 `source_text`, `criterion`, `evidence`, `evidence_source`, `origin`, `is_late`, `leave_count` 열을 더했다.

### 2.2 잠금(RLS와 권한)

```sql
-- 모든 qz_ 테이블에 대해
alter table <표> enable row level security;          -- 허용 정책은 만들지 않는다
revoke all on <표> from anon, authenticated;          -- 테이블 권한도 회수한다
grant select, insert, update, delete on <표> to service_role;  -- 서버에만 권한을 준다
```

- 프로젝트를 만들 때 「Grant API access to new tables automatically」를 껐다(2026-12-12). Supabase MCP로 `pg_default_acl`을 조회해 확인한 결과(2026-12-12), `postgres`가 `public`에 만드는 새 테이블의 기본 권한은 `anon`, `authenticated`, **`service_role` 모두** `Dxtm`(TRUNCATE, REFERENCES, TRIGGER, MAINTAIN)뿐이고 SELECT·INSERT·UPDATE·DELETE는 없다.
  - 그래서 서버(`service_role`)의 권한을 위처럼 **직접 줘야 한다.** 주지 않으면 secret 키로도 읽고 쓸 수 없다.
  - `anon`, `authenticated`에 남는 `Dxtm`도 `revoke all`로 함께 회수한다.
  - 같은 조회에서 `postgres`가 만드는 함수의 기본값은 `postgres`만 실행 권한을 받는 항목이었다. 그러나 Postgres에는 함수 실행 권한을 `PUBLIC`에 주는 기본 동작이 따로 있으므로, 2.4절대로 `PUBLIC`에서 직접 회수한다.
- 「Enable RLS on new tables automatically」는 켰다. 이벤트 트리거 `ensure_rls`(`rls_auto_enable`)가 켜져 있는 것을 같은 날 Supabase MCP로 확인했다. 위 SQL로도 켜지만, 빠뜨린 테이블이 생겨도 막아 준다.
- 테이블을 만든 뒤에는 실제 권한(`information_schema.role_table_grants`)과 RLS 상태를 다시 조회해 확인한다.
- secret 키(`service_role`)는 RLS를 건너뛰므로, 위 권한만 있으면 서버는 그대로 읽고 쓴다.
- publishable 키(`anon`)나 로그인한 사용자 토큰(`authenticated`)으로 직접 요청하면 권한 오류가 난다(H1).

### 2.3 불변 규칙 트리거(두 번째 방어선)

모든 트리거는 거부할 때 `QZ_BLOCKED:`로 시작하는 메시지로 예외를 낸다. 서버는 이 메시지를 「막힘」으로 바꾼다(5절).

| 번호 | 대상 | 막는 것 | PRD |
|---|---|---|---|
| T1 | `qz_profiles` 수정 | `role`이나 `user_id` 변경 | R-ROLE-3 |
| T2 | `qz_questions` 추가·수정·삭제 | 그 대회의 `starts_at <= now()`일 때 모두 | R-Q-10 |
| T3 | `qz_contests` 수정 | `starts_at <= now()`인 대회의 모든 수정, 그리고 언제든 `setter_id` 변경 | R-CON-6 |
| T4 | `qz_responses` 수정·삭제 | 모두 | R-SUB-6 |
| T5 | `qz_attempts` 수정 | 제출된 응시의 모든 수정, 그리고 언제든 `contest_id`·`player_id`·`started_at` 변경 | R-SUB-6, R-SUB-7 |

### 2.4 DB 함수(저장만 하는 함수)

여러 행을 한 트랜잭션으로 써야 하는 곳에만 쓴다. 규칙 판단은 서버가 하고, 함수는 넘겨받은 값을 원자적으로 저장한다.

| 함수 | 하는 일 |
|---|---|
| `qz_start_attempt(contest_id, player_id, started_at, items jsonb)` | 응시 행과 응시 문항 행(섞은 순서)을 함께 넣는다. 이미 응시했으면 유일 제약이 거부한다. |
| `qz_submit_attempt(attempt_id, submitted_at, score, is_late, responses jsonb)` | `submitted_at is null`인 응시만 갱신하고 답안 행을 넣는다. 갱신된 행이 없으면 `false`(이미 제출함)를 돌려준다. 두 번 동시에 내도 하나만 통과한다. |
| `qz_increment_leave(attempt_id, player_id)` | `player_id`가 같고 미제출인 응시만 `leave_count = leave_count + 1`. 새 값을 돌려준다. |

```sql
-- Postgres는 새 함수의 실행 권한을 기본으로 PUBLIC에 준다. 반드시 회수한다(H2).
revoke all on function <함수> from public, anon, authenticated;
grant execute on function <함수> to service_role;
-- 모든 함수에 set search_path = '' 를 붙이고, 테이블은 public.qz_… 로 적는다.
```

---

## 3. 화면과 경로

모든 화면의 바닥글(공통 레이아웃)에 `build-sha`(커밋 번호 앞 7자리, 값이 없으면 `local`)와 `submitter`(「2165 김지민」)를 둔다(R-HOME-5).

| 경로 | 누가 | 내용과 표지 |
|---|---|---|
| `/` | 모두 | 대회 목록 전체(쪽 나누기·개수 제한 없음, 시작 시각이 늦은 순). 대회마다 `contest-link`(대회 이름), 상태(시작 전/진행 중/끝남), 시작·종료 시각(한국 시각)<br>로그인 안 함: `login-email`, `login-password`, `login-submit`, `login-github`, `result`<br>로그인함: 표시 이름, `logout`, 출제자에게 `contest-new` |
| `/auth/callback` | — | 인증 코드를 세션으로 바꾼다. 프로필이 없으면 `/onboarding`, 있으면 `/`로 보낸다. 돌아갈 곳은 `/`로 시작하는 상대 경로만 받는다(H18). |
| `/onboarding` | 프로필 없는 사용자 | 역할(출제자/응시자)과 표시 이름. 프로필이 이미 있으면 `/`로 보내고, 직접 요청이면 「막힘」 |
| `/contests/new` | 출제자 | `contest-title`, `contest-starts`·`contest-ends`(`datetime-local`), `contest-save`, `result`. 저장하면 대회 화면으로 감 |
| `/contests/[id]` | 모두 | 대회 이름, 시작·종료 시각, 상태, `leaderboard-link`. 나머지는 아래처럼 보는 사람에 따라 다름 |
| ├ 그 대회의 출제자, 시작 전 | | `source-text`, `source-save`, `ai-draft`, 새 문항 양식(`question-body`, `question-choice-1`, `question-choice-2`, `question-choice-3`, `question-choice-4`, `question-correct`, `question-criterion`, `question-evidence`, `question-evidence-source`, `question-save`), `result`<br>초안 카드(카드 1개 = 초안 1개): 본문 **글자**, 선택지, 정답 번호, 기준·근거·출처, `question-approve`, 「수정」(표지 없는 칸), 「삭제」<br>승인된 문항 목록(승인 단추 없음, 「삭제」만)<br>「응시 목록」 링크 |
| ├ 그 대회의 출제자, 시작 뒤 | | 문항과 정답을 읽기 전용으로 보여 줌. 고치는 단추는 모두 없음. 「응시 목록」 링크 |
| ├ 응시자, 응시 전 | | `start-attempt`. 조건이 안 맞으면 누를 수 없게 하고 이유를 옆에 보여 줌. `result` |
| ├ 응시자, 응시 중 | | 「이어 풀기」 링크(표지 없음) |
| ├ 응시자, 제출 뒤 | | `my-answers-link` |
| └ 외부인, 다른 출제자 | | 대회 정보와 `leaderboard-link`만 |
| `/contests/[id]/attempt` | 응시자 본인 | 저장된 순서대로 `attempt-question` 전체를 한 화면에(본문 글자 포함). 각 문항 안에 `answer-choice` 4개(라디오 단추와 선택지 글을 감싼 `label`)<br>남은 시간(참고용 표시), 「응시 화면을 N번 벗어났습니다. 이 횟수는 출제자에게 보입니다.」, `submit-answers`, `result`<br>제출 뒤에는 제출 단추 대신 `my-answers-link`. 응시가 없으면 대회 화면으로 보냄 |
| `/contests/[id]/my` | 응시자 본인 | `my-answers` 안에 `my-score`, 문항마다 `my-answer-row`(본문, `my-choice`, 공개 뒤 `correct-choice`). 공개 전 안내문은 행 **밖**에 둔다 |
| `/contests/[id]/leaderboard` | 모두 | `leaderboard-row`마다 `rank`, `name`, `score`, `elapsed`(숫자만) |
| `/contests/[id]/attempts` | 그 대회의 출제자 | 응시마다 표시 이름, 시작 시각, 상태(응시 중/제출/지각), 점수, `leave-count`. 다른 사람이 들어오면 「막힘」 안내만 |

**표지 주의점**
1. `question-*` 표지는 새 문항 양식에만 붙인다(D6).
2. `my-answer-row` 안에는 공개 전에 「정답」, 「오답」, 「맞음」, 「틀림」, ✓를 두지 않는다(R-ANS-4).
3. `answer-choice`는 선택지 글을 감싼 `label`에 붙인다. 채점 프로그램이 글자로 찾아 누를 수 있게 하기 위해서다.
4. 초안 카드 안에 다른 초안의 본문을 두지 않는다(R-Q-6).
5. `start-attempt`는 새 응시 단추에만 붙인다. 「이어 풀기」에는 붙이지 않는다(R-ATT-2).

---

## 4. 핵심 흐름

### 4.1 로그인
- **이메일·비밀번호**: 서버 액션이 `signInWithPassword`를 부르고 세션을 쿠키에 담는다. 실패하면 「막힘: 이메일이나 비밀번호가 맞지 않음」.
- **깃허브**: 서버 액션이 `signInWithOAuth({ provider: 'github', options: { redirectTo: <배포 주소>/auth/callback } })`로 받은 주소로 보낸다. Supabase의 허용 주소 목록에는 Vercel 배포 주소와 `http://localhost:3000`만 넣는다.
- **역할 고르기**(`/onboarding`): 프로필이 없을 때만 행을 넣는다(insert만 하고 update는 없음). 표시 이름의 기본값은 깃허브 이름이다.
- **로그아웃**: `signOut` 뒤 `/`로 보낸다.

### 4.2 대회 개최
1. 역할이 `setter`인지 확인한다.
2. 시각을 읽는다(`lib/rules/time.ts`의 `parseKstInput`).
   - `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$`(시간대 없음) → 뒤에 `+09:00`을 붙여 읽는다.
   - 끝이 `Z` 또는 `±hh:mm`이면 그대로 읽는다.
   - 그 밖의 형식은 「막힘: 시각 형식이 맞지 않음」.
3. 검사한다(`lib/rules/contest.ts`).
   - `starts_at > 지금 − 60초`(D3)
   - `6분 ≤ ends_at − starts_at ≤ 24시간`
   - 이름 1~100자
4. 저장하고 대회 화면으로 보낸다.

### 4.3 자료, 문항, 승인
모두 "그 대회의 출제자이고, `지금 < starts_at`"일 때만 된다. 아니면 「막힘」.

- **자료 저장**(`source-save`): `qz_contests.source_text`에 저장한다. 2만 자 이하.
- **문항 저장**(`question-save`): 본문 1~500자, 선택지 4개가 모두 1~500자, 정답 번호 1~4. 기준·근거·출처는 비어도 저장한다. 언제나 초안(`approved = false`)이 된다.
- **초안 수정**: 같은 검사를 하고, 초안(`approved = false`)만 고칠 수 있다.
- **문항 삭제**: 초안이든 승인된 문항이든 시작 전이면 지울 수 있다.
- **승인**(`question-approve`, `lib/rules/approval.ts`의 `checkApproval`): 아래를 모두 만족해야 한다. 하나라도 어기면 「막힘: (이유)」.
  1. 본문이나 선택지에 「가장」, 「최초」, 「최고」, 「제일」, 「최대」, 「최소」 가운데 하나가 있으면 `criterion.trim()`이 비어 있지 않다.
  2. `evidence.trim()`이 비어 있지 않고, 그 대회의 `source_text`에 **글자 그대로** 들어 있다(`source_text.includes(evidence.trim())`).
  3. `evidence_source.trim()`이 비어 있지 않다.
  4. 선택지 4개를 `trim()`한 값이 서로 다르다.

### 4.4 AI 초안(`ai-draft`)
1. 4.3의 조건(출제자, 시작 전)을 확인하고, 칸의 자료를 먼저 `source_text`에 저장한다. 자료가 비어 있으면 「실패: 자료가 비어 있음」.
2. 오픈라우터 `https://openrouter.ai/api/v1/chat/completions`를 서버에서 부른다.
   - 모델은 `OPENROUTER_MODEL`, 키는 `OPENROUTER_API_KEY`.
   - 25초가 지나면 끊는다(`AbortController`). 이 액션의 페이지는 `maxDuration = 60`으로 둔다.
3. 요청 내용: 자료에서 4지선다 문항 3개를 JSON(`{"questions":[{"body","choices":[4개],"correct":1~4,"criterion","evidence"}]}`)으로 만들 것. `evidence`는 자료의 문장을 **그대로** 옮길 것. 최상급 표현을 쓰면 `criterion`을 채울 것.
4. 응답에서 JSON을 꺼내 모양을 검사한다. 쓸 만한 문항만 초안으로 저장한다(`origin = 'ai'`, `evidence_source = ''`, D7).
5. 성공하면 「완료: AI 초안 N개를 만들었습니다」를 보여 준다. 키가 없음, 시간 초과, HTTP 오류, JSON 오류, 쓸 만한 문항 0개 가운데 무엇이든 「실패: AI 초안을 만들지 못했습니다. 아래 칸에 손으로 문항을 넣어 주세요.」를 보여 준다.

### 4.5 응시 시작(`start-attempt`)
1. 검사한다(`lib/rules/attempt.ts`의 `canStartAttempt`).
   - 역할이 `player`다.
   - `starts_at ≤ 지금 < ends_at`이다.
   - 승인된 문항이 5개 이상 20개 이하다.
   - 이 대회에 응시한 적이 없다.
2. 승인된 문항 순서와 문항마다 선택지 순서를 섞는다. `crypto.getRandomValues`를 쓴 피셔–예이츠 섞기(`lib/rules/shuffle.ts`)다.
3. `qz_start_attempt`로 저장한다(`started_at = 앱 서버 시각`). 유일 제약 위반이면 「막힘: 이미 응시했습니다」.
4. 응시 화면으로 보낸다.

### 4.6 응시 화면
- 서버는 `qz_attempt_questions`와 `qz_questions`에서 **본문과 선택지만** 꺼낸다. `correct_choice`는 꺼내지 않는다(R-ATT-7, H9).
- 선택지는 `choice_order` 순서대로 보여 주되, 라디오 단추의 값은 섞기 전 번호(1~4)다(R-ATT-8).
- 고른 답은 화면(브라우저 상태)에만 둔다. 새로 고치면 고른 답은 사라지지만 응시와 순서는 그대로다(D4).
- 제한 시간이 지나도 문항과 선택지와 제출 단추를 그대로 보여 준다(R-SUB-4).
- 남은 시간은 서버가 준 `started_at`과 서버 시각의 차이로 계산해서 보여 준다. 표시만 하고 판정에는 쓰지 않는다.

### 4.7 제출(`submit-answers`)
1. 입력: `{ attemptId, answers: { [questionId]: 1~4 } }`. 고르지 않은 문항은 빠져도 된다(틀린 것으로 침).
2. 검사한다.
   - 본인의 응시인가.
   - 아직 제출하지 않았는가.
   - `questionId`가 모두 이 응시의 문항인가.
   - 번호가 1~4인가.
3. 판정한다(`lib/rules/scoring.ts`).
   - `지금 = 앱 서버 시각`
   - `is_late = (지금 − started_at) > 300초`(소수점을 버리지 않은 밀리초로 비교, R-SUB-3)
   - `score = is_late ? 0 : 맞힌 개수`
4. `qz_submit_attempt`로 저장한다. `false`가 돌아오면 「막힘: 이미 냈습니다」.
5. 결과: 「제출: N점」 또는 「지각: 제한 시간이 지나 0점으로 기록했습니다」.
- 대회 종료 시각은 제출 때 보지 않는다. 제한 시간만 본다(R-SUB-5).
- 점수, 시각, 지각 여부는 요청에서 받지 않는다(H7).

### 4.8 화면 이탈 기록
- 응시 화면의 클라이언트 컴포넌트(`LeaveTracker`)가 `document.visibilitychange`(숨겨짐)와 `window.blur`를 듣는다.
- "벗어남" 상태에서 다시 돌아올 때(`visible`·`focus`)까지는 1번만 센다.
- 서버 액션 `recordLeave(attemptId)`가 `qz_increment_leave`를 부르고 새 값을 화면에 보여 준다. 본인의 미제출 응시가 아니면 아무것도 바꾸지 않는다(R-LEAVE-5, H12).

### 4.9 내 답안과 정답 공개
- `공개 = 지금 ≥ ends_at + 5분`(`lib/rules/attempt.ts`의 `isRevealed`)
- 본인의 응시이고 제출한 경우에만 보여 준다. 미제출이면 「아직 제출하지 않았습니다」(행 없음).
- 공개 전에는 `correct_choice`를 **꺼내지 않는다**. 공개 뒤에만 꺼내 `correct-choice`로 보여 준다.
- 다른 사람의 응시를 볼 경로는 없다. 응시 ID를 주소에 받지 않고, 언제나 "이 대회의 내 응시"만 찾는다(R-ANS-6).

### 4.10 순위표
- 대상: `submitted_at is not null and is_late = false`인 응시(R-LB-1)
- `elapsed = floor((submitted_at − started_at) / 1000)`(R-SUB-8)
- 정렬: 점수가 높은 순, 같으면 `elapsed`가 짧은 순, 그래도 같으면 `submitted_at`이 빠른 순(표시 순서만 정함)
- `rank = 1 + (점수가 더 높거나, 점수가 같고 elapsed가 더 짧은 응시 수)` → 1, 1, 3(R-LB-3)
- 브라우저로 보내는 값은 `rank`, `display_name`, `score`, `elapsed` 네 개뿐이다(R-LB-4, R-LB-6).

### 4.11 시각 표시
- 화면의 모든 시각은 `Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', … })`로 한국 시각을 보여 준다(R-TIME-2).

---

## 5. 결과 안내와 오류 처리

- 서버 액션은 모두 `{ kind, message }`를 돌려주고, 화면의 `result` 요소에 `「kind: message」`로 보여 준다.
- `kind`의 종류:

| kind | 쓰는 곳 |
|---|---|
| `제출` | 답안 제출이 제한 시간 안에 접수됨 |
| `지각` | 답안 제출이 제한 시간 뒤에 접수됨 |
| `막힘` | 규칙이나 권한 때문에 거부됨(트리거 `QZ_BLOCKED:`, 유일 제약 위반 `23505`, 외래 키 위반 `23503` 포함) |
| `실패` | AI 초안을 만들지 못함 |
| `완료` | 그 밖의 성공(대회 저장, 문항 저장, 승인, 자료 저장, AI 초안 생성 등) |
| `오류` | 예상하지 못한 문제(자세한 내용은 서버 로그에만) |

- **규칙을 어긴 시도가 `오류`로 나오면 안 된다.** DB가 규칙 때문에 거부한 경우는 반드시 `막힘`으로 바꾼다(H20).
- 브라우저에 보내는 메시지에는 SQL, 테이블 이름, 스택 추적을 넣지 않는다.

---

## 6. 보안: 예상되는 허점과 막는 곳

| # | 공격 시도 | 막는 곳 | 확인 방법 |
|---|---|---|---|
| H1 | publishable 키로 Supabase REST에 직접 `qz_` 테이블 읽기·쓰기 | RLS(정책 0개) + 권한 회수(2.2) | REST 직접 요청 → 권한 오류 |
| H2 | DB 함수를 publishable 키나 사용자 토큰으로 직접 호출 | 함수 실행 권한 회수(2.4) | `/rest/v1/rpc/…` 직접 요청 → 권한 오류 |
| H3 | 서버 액션에 남의 응시·대회·문항 ID를 넣기 | 소유자 확인(1.3의 4번) | Playwright로 폼의 숨은 값을 바꿔 제출 → 「막힘」 |
| H4 | 역할을 다시 고르거나 바꾸기 | insert만 함 + T1 | 프로필 있는 계정으로 역할 선택 요청 → 「막힘」. SQL로 role 수정 → 거부 |
| H5 | 응시자가 대회 개최·문항 등록, 출제자가 응시 | 역할 확인 | 해당 계정으로 시도 → 「막힘」 |
| H6 | 다시 응시, 두 번 시작, 두 번 제출, 제출한 답 바꾸기 | 유일 제약, 조건부 갱신, T4, T5 | 두 번 누르기, 동시에 두 번 보내기 |
| H7 | 점수·시각·지각 여부를 요청에 넣기 | 받지 않음, 서버가 계산 | 요청 본문에 값을 더해 보내기 → 무시됨 |
| H8 | 다른 대회의 문항 ID, 범위 밖 번호(0, 5, "abc")로 답하기 | 서버 검사 + `qz_responses`의 복합 외래 키와 check | 직접 요청 → 「막힘」 |
| H9 | 응시 화면의 HTML·RSC 데이터에 정답이 섞여 내려옴 | 정답 열을 꺼내지 않음(4.6) | 페이지 원문과 네트워크 응답에서 정답 선택지 글과 `correct` 검색 |
| H10 | 공개 전 내 답안, 순위표, 응시 목록에 정답·이메일·남의 답안이 담김 | 필요한 열만 꺼냄(4.9, 4.10) | 페이지 원문 검색 |
| H11 | 지각한 응시가 순위표에 들어감 | `is_late = false` 거르기 | 315초 뒤 제출 → 순위표에 없음 |
| H12 | 화면 이탈 횟수를 줄이거나 마음대로 정함 | +1만 하는 함수, 본인·미제출만 | 남의 응시 ID로 요청, 제출 뒤 요청 → 변화 없음 |
| H13 | 시작 뒤 문항 추가·수정·삭제·승인 | 서버 검사 + T2, T3 | 시작 전에 초안을 만들고 시작 뒤 승인 시도 → 「막힘」 |
| H14 | 규칙을 어긴 초안을 직접 요청으로 승인 | 서버의 `checkApproval` | 근거가 자료에 없는 초안 승인 → 「막힘」 |
| H15 | 시간 밖 응시 시작, 승인 문항 4개·21개인 대회 응시 | `canStartAttempt` | 해당 상태로 시도 → 「막힘」 |
| H16 | secret 키·오픈라우터 키가 JS 번들이나 깃 이력으로 샘 | `NEXT_PUBLIC_` 금지, `server-only`, `.gitignore`에 `.env*` | `.next/static`과 `git log -p`에서 키 앞부분 검색 → 0건 |
| H17 | 대회 이름·문항에 `<script>`를 넣는 XSS | React 기본 이스케이프, `dangerouslySetInnerHTML` 쓰지 않음 | `<img src=x onerror=alert(1)>`를 이름으로 저장 → 글자로만 보임 |
| H18 | 로그인 콜백의 돌아갈 곳으로 외부 사이트 보내기 | `/`로 시작하고 `//`로 시작하지 않는 경로만 허용 | `?next=https://example.com` → `/`로 감 |
| H19 | 아주 긴 입력으로 DB 부풀리기 | 서버 길이 검사 + DB check | 2만 1자 자료 → 「막힘」 |
| H20 | 오류 메시지로 내부 정보 노출 | 5절 | 일부러 잘못된 ID 형식 보내기 → 짧은 안내만 |
| H21 | Auth API로 아무나 가입해 바로 로그인 | 이메일 확인 켬(D8) | 직접 가입 요청 뒤 로그인 → 거부 |

---

## 7. 시험 방법(자세한 경우는 `docs/TEST-PLAN.md`)

| 층 | 도구 | 무엇을 |
|---|---|---|
| 규칙 함수 | Vitest | `parseKstInput`(두 형식, 잘못된 형식), 시작 시각 60초 경계(59.999초 전은 받음, 60초 전은 거부), 대회 길이(5분 59초·6분·24시간·24시간 1초), `checkApproval` 4가지, 지각 300초 경계(300000ms는 제한 시간 안, 300001ms는 지각), 채점, `elapsed` 소수점 버림, 순위 1·1·3, 섞기 결과가 순열인지, `isRevealed` 경계 |
| DB 설정 | Supabase MCP | RLS 켬, 정책 0개, 테이블 권한, 함수 실행 권한, T1~T5가 실제로 거부하는지 |
| 직접 요청 | 파워셸의 `Invoke-RestMethod`(publishable 키, 응시자 토큰) | H1, H2, H8, H12, H21 |
| 배포 앱 | Playwright MCP | 기본 기능 8가지, 공고 2.6.11의 표지 점검 코드, 315초 지각 제출, 숨은 값 바꾸기(H3), 페이지 원문에서 정답 검색(H9) |
| 코드 검토 | 리뷰어 서브에이전트(`.claude/agents/`) | 소유자 확인 누락, 비밀값 노출. 지적은 직접 실행한 결과로 확인한 뒤에만 받아들인다(공고 3.3-5) |

**증거 남기기 순서**(공고 1.2, 3.3-5): 클로드의 결과에서 틀린 곳을 찾으면 ① 고치기 전 상태를 커밋하고 ② 잘못된 보고가 보이는 대화 화면을 캡처하고 ③ 고치기 전 상태의 실행 결과(배포 앱은 `build-sha`가 함께 보이는 캡처, 터미널은 `git log -1 --oneline` 출력)를 남기고 ④ 고친 뒤 커밋한다.

---

## 8. 환경 변수와 준비 작업

### 8.1 환경 변수

| 이름 | 어디에 | 비고 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | 브라우저와 서버 | 공개되어도 됨 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 브라우저와 서버 | 공개되어도 됨(옛 이름 anon 키) |
| `SUPABASE_SECRET_KEY` | 서버만 | 절대 `NEXT_PUBLIC_`을 붙이지 않음 |
| `OPENROUTER_API_KEY` | 서버만 | |
| `OPENROUTER_MODEL` | 서버만 | 모델 이름 |
| `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA` | Vercel이 자동으로 넣음 | 로컬에서는 없어서 `local`로 표시. 배포 뒤 화면에서 실제로 나오는지 확인 |

로컬 값은 `.env.local`에 두고, `.gitignore`에 `.env*`를 넣는다. 채점용 계정 비밀번호도 `.env.local`에만 둔다(스크립트용 `TEST_PW_SETTER1` 등).

### 8.2 준비 작업(구현 계획에서 순서를 정함)

1. **Node.js LTS 설치**: 2026-12-10 기준 이 컴퓨터에는 `node`와 `npm`이 없다(파워셸에서 `node --version` 실패를 확인함).
2. **Supabase**: 이 앱 전용 프로젝트를 새로 만들고(D10), `db/migrations/`의 SQL을 Supabase MCP로 적용한다. Auth 설정에서 깃허브 제공자를 켜고, Site URL과 허용 주소에 배포 주소를 넣고, 이메일 확인은 켜 둔다.
3. **깃허브 OAuth 앱**: 콜백 주소를 `https://<프로젝트ID>.supabase.co/auth/v1/callback`으로 만든다.
4. **Vercel**: 저장소를 연결하고 8.1의 환경 변수를 넣고 배포한다.
5. **채점용 계정**: `scripts/create-test-accounts.mjs`를 지민 님이 직접 실행한다. 관리 API로 5개 계정을 `email_confirm: true`로 만들고 `qz_profiles` 행(표시 이름, 역할)을 넣는다. 비밀번호는 `.env.local`에서 읽는다.

### 8.3 운영 주의(앱 코드 밖)

- **DB 일시정지 방지**(R-OPS-2): Supabase 무료 프로젝트는 7일 동안 쓰지 않으면 멈춘다. 마감 직전(12/14)과 채점 첫날 아침(12/15)에 대시보드에서 상태를 보고, 배포 앱에 한 번 접속해 둔다. 멈춰 있으면 깨운다(마감 뒤에도 허용됨, 공고 1.1).
- **채점용 계정 비밀번호 유지**(R-ACC-4): 채점 기간에는 바꾸지 않는다. 스크립트는 계정이 이미 있으면 건너뛰고 비밀번호를 덮어쓰지 않는다.
- **실명 금지**(R-OPS-3): 시험용 대회, 문항, 계정, 캡처에 실제 사람의 이름이나 학번을 쓰지 않는다. 예외는 `submitter`의 「2165 김지민」과 보고서 표지다.

### 8.4 아직 정하지 않은 것

| 항목 | 정할 때 |
|---|---|
| 오픈라우터 모델 이름과 키 준비 여부 | 구현 계획 |

---

## 9. PRD 요구와의 대응

| PRD 요구 | 설계 위치 |
|---|---|
| R-ROLE-1~5 | 2.1 `qz_profiles`, 2.3 T1, 3 `/onboarding`, 4.1, 4.5, 1.3 |
| R-AUTH-1~4 | 3 `/`, `/auth/callback`, 4.1, D8, 8.2 |
| R-HOME-1~5 | 3 `/`와 바닥글 |
| R-CON-1~6 | 4.2, 2.1 check, 2.3 T3, D3, D4 |
| R-Q-1~10 | 4.3, 3 대회 화면, 2.1 `qz_questions`, 2.3 T2, D5, D6 |
| R-AI-1~4 | 4.4, D7, 8.1 |
| R-ATT-1~8 | 4.5, 4.6, 2.1 `qz_attempts`·`qz_attempt_questions`, 2.4 |
| R-SUB-1~9 | 4.7, 2.3 T4·T5, 2.4 `qz_submit_attempt`, D2 |
| R-LEAVE-1~5 | 4.8, 2.4 `qz_increment_leave`, 3 `/contests/[id]/attempts` |
| R-ANS-1~8 | 4.9, 3 `/contests/[id]/my` |
| R-LB-1~6 | 4.10, 3 `/contests/[id]/leaderboard` |
| R-BLOCK-1~3 | 5, 3 |
| R-DB-1~5 | 2, 1.2 `db/` |
| R-SEC-1~5 | D1, 1.3, 2.2, 2.4, 6 |
| R-TIME-1~2 | D2, 4.11 |
| R-OPS-1~3 | 1.1, 8.2, 8.3 |
| R-ACC-1~4 | 8.2의 5번, 8.3, D8 |
