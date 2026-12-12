# 구현 계획: 공정한 온라인 퀴즈 대회 웹 앱

> **에이전트용:** 이 계획은 superpowers:executing-plans(이 세션에서 직접 구현) 또는 superpowers:subagent-driven-development로 과제 단위로 실행한다. 단계는 체크 상자(`- [ ]`)로 추적한다.

**목표:** `docs/DESIGN.md`의 설계대로 퀴즈 대회 앱을 만들어 2026-12-14 23:59(한국 시각) 전에 Vercel에 배포하고 태그 `final`을 붙인다.

**구조:** Next.js 서버가 모든 읽기와 쓰기를 secret 키로 하고, 규칙은 `lib/rules/`의 순수 함수로 검사한다. 브라우저는 `qz_` 테이블에 접근하지 못하고(RLS + 권한 회수), 간단한 불변 규칙은 DB 제약과 트리거가 한 번 더 막는다(설계 D1).

**기술:** Next.js(App Router, TypeScript), `@supabase/supabase-js`, `@supabase/ssr`, `server-only`, Vitest, Supabase(프로젝트 `quiz-contest`, `uvcrapqfdaqtobqbxueh`, 서울), 오픈라우터(`fetch`), Vercel.

**설계:** `docs/DESIGN.md`(커밋 `cb5c7fd`), 요구는 `docs/PRD.md`(커밋 `17b434b`). 각 과제를 실행하기 전에 두 문서의 해당 절을 함께 읽는다.

## 전역 제약

- 채점용 표지(`data-testid`)는 공고 2.6절의 45개를 철자 그대로 쓴다(설계 4절 표). `question-*`는 새 문항 양식에만 붙인다(D6).
- 테이블과 필수 열 이름은 공고 2.7.3 그대로: `qz_profiles(user_id, display_name, role)`, `qz_contests(id, setter_id, title, starts_at, ends_at)`, `qz_questions(id, contest_id, body, choices, correct_choice, approved)`, `qz_attempts(id, contest_id, player_id, started_at, submitted_at, score)`, `qz_responses(attempt_id, question_id, choice)`.
- 시간 값: 제한 시간 `300_000`ms(지각은 `>`), 시작 시각 허용 `60_000`ms(`starts_at > now − 60초`), 대회 길이 `360_000`ms 이상 `86_400_000`ms 이하, 정답 공개 `ends_at + 300_000`ms, 승인 문항 5~20개.
- 시간 판정과 `started_at`·`submitted_at` 기록은 앱 서버 시각(`new Date()`) 하나로 한다(D2). 시각 칸 입력은 한국 시각(`+09:00`)으로 읽는다.
- `result`의 첫 낱말: 「제출」, 「지각」, 「막힘」, 「실패」(AI 실패), 「완료」, 「오류」. 규칙 때문에 DB가 거부한 경우는 반드시 「막힘」.
- `submitter`의 글은 「2165 김지민」. 학번 전체는 저장소에 쓰지 않는다.
- `SUPABASE_SECRET_KEY`, `OPENROUTER_API_KEY`는 `NEXT_PUBLIC_`을 붙이지 않고 `lib/server/`에서만 쓴다. `.env*`는 커밋하지 않는다.
- 추가 패키지는 위 기술 목록만 쓴다.
- 클로드의 결과에서 틀린 곳을 찾으면: 고치기 전 커밋 → 대화 화면 캡처 → 고치기 전 실행 결과 남기기 → 고친 뒤 커밋(설계 7절).

## 검토 초점(어느 과제의 시험도 아직 다루지 않던 실패, 가능성 높은 순)

1. **응시 화면의 HTML·RSC 데이터에 정답이 섞여 내려감**: 화면에는 안 보여도 페이지 원문이나 네트워크 응답에 `correct_choice`가 있으면 허점이다. → 과제 9에 "응시 화면 원문에 `correct_choice`라는 글자와 정답 선택지의 위치 정보가 없음" 확인 단계를 둔다.
2. **같은 요청이 동시에 두 번 옴**(제출 두 번 클릭, 응시 시작 두 번): 둘 다 통과하면 점수나 응시가 두 개가 된다. → 과제 3에 DB 함수를 같은 인자로 두 번 불러 두 번째가 `false`나 유일 제약 오류가 되는 SQL 시험을 둔다.
3. **채점 프로그램이 "이번 분"을 시작 시각으로 넣음**: `datetime-local`이 초를 버려 거부될 수 있다. → 과제 2의 `checkContest` 시험에 "now = 09:00:40, starts = 09:00 → 허용", "starts = 08:59 → 거부"를 둔다.
4. **초안 카드 안의 수정 칸에 `question-body` 등이 붙어 표지가 여러 개가 됨**: 채점 프로그램이 엉뚱한 칸을 채운다. → 과제 7에 초안 2개가 있는 화면에서 공고 2.6.11 점검 코드로 `question-body`가 1개뿐인지 세는 단계를 둔다.
5. **공개 전 `my-answer-row` 안에 「정답」 같은 글자**(예: "정답 공개 전" 안내를 행 안에 둠): 규칙 위반으로 채점된다. → 과제 10에 공개 전 `my-answer-row`의 글에 「정답」, 「오답」, 「맞음」, 「틀림」, ✓가 없는지 확인하는 단계를 둔다.

---

## 파일 구조

설계 1.2절의 폴더 구조를 따른다. 과제마다 만드는 파일은 각 과제의 **파일** 항목에 적었다.

## 일정

| 날짜 | 과제 |
|---|---|
| 12/12(토) 밤 | 1, 2, 3 |
| 12/13(일) | 4, 5, 6, 7, 8, 9 |
| 12/14(월) 오전 | 10, 11 |
| 12/14(월) 오후 | 12(허점 점검과 Playwright 시험은 `docs/TEST-PLAN.md`), 보고서, 제출 |

---

### 과제 1: 앱 뼈대, 바닥글, 시험 도구, CLAUDE.md

**파일:**
- 만듦: `create-next-app` 결과물(TypeScript, App Router, ESLint, `src/` 폴더 없음, Tailwind 없음), `app/layout.tsx`의 바닥글, `components/Footer.tsx`, `vitest.config.ts`, `.env.example`, `CLAUDE.md`
- 고침: `.gitignore`(`.env*`를 넣되 `!.env.example`)

**인터페이스:**
- 만들어 냄: `components/Footer.tsx`의 `Footer()`. `NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA`의 앞 7자리(없으면 `local`)를 `data-testid="build-sha"`로, 「2165 김지민」을 `data-testid="submitter"`로 보여 준다.

- [ ] **1단계:** 저장소 폴더에서 `npx create-next-app@latest .`로 뼈대를 만든다(기존 `docs/`는 그대로 둔다).
- [ ] **2단계:** `npm i @supabase/supabase-js @supabase/ssr server-only`, `npm i -D vitest`. `package.json`에 `"test": "vitest run"`.
- [ ] **3단계:** `Footer`를 만들고 공통 레이아웃에 넣는다.
- [ ] **4단계:** `CLAUDE.md`에 이 과제의 규칙 요약을 적는다(공고·PRD·설계 경로, 전역 제약, 증거 남기기 순서, 「확인했다」고 말하려면 실행 결과를 보일 것).
- [ ] **5단계:** 확인. `npm run build`가 성공하고, `npm run dev`로 연 첫 화면에 「local」과 「2165 김지민」이 보인다. `npx vitest run`은 "No test files found"로 끝난다.
- [ ] **6단계:** 커밋 `앱 뼈대와 바닥글(build-sha, submitter)`.

### 과제 2: 규칙 함수(시험 먼저)

**파일:**
- 만듦: `lib/rules/time.ts`, `lib/rules/contest.ts`, `lib/rules/approval.ts`, `lib/rules/attempt.ts`, `lib/rules/scoring.ts`, `lib/rules/leaderboard.ts`, `lib/rules/shuffle.ts`
- 시험: 같은 폴더의 `*.test.ts`

**인터페이스(만들어 냄):** 검사 함수는 모두 통과하면 `null`, 아니면 화면에 보일 이유 문장을 돌려준다.
- `time.ts`: 상수 `TIME_LIMIT_MS = 300_000`, `START_GRACE_MS = 60_000`, `MIN_DURATION_MS = 360_000`, `MAX_DURATION_MS = 86_400_000`, `REVEAL_DELAY_MS = 300_000`
  - `parseKstInput(s: string): Date | null`
- `contest.ts`: `checkContest(x: { title: string; startsAt: Date; endsAt: Date; now: Date }): string | null`
- `approval.ts`: `SUPERLATIVES = ['가장', '최초', '최고', '제일', '최대', '최소']`
  - `type DraftForApproval = { body: string; choices: string[]; criterion: string; evidence: string; evidenceSource: string }`
  - `checkApproval(q: DraftForApproval, sourceText: string): string | null`
- `attempt.ts`: `canStartAttempt(x: { role: 'setter' | 'player' | null; startsAt: Date; endsAt: Date; approvedCount: number; hasAttempt: boolean; now: Date }): string | null`, `isRevealed(endsAt: Date, now: Date): boolean`
- `scoring.ts`: `isLate(startedAt: Date, submittedAt: Date): boolean`, `scoreAnswers(answers: Record<string, number>, correct: Record<string, number>): number`, `elapsedSeconds(startedAt: Date, submittedAt: Date): number`
- `leaderboard.ts`: `type LbInput = { displayName: string; score: number; startedAt: Date; submittedAt: Date }`, `rankLeaderboard(rows: LbInput[]): { rank: number; name: string; score: number; elapsed: number }[]`
- `shuffle.ts`: `shuffle<T>(xs: readonly T[], rand?: (n: number) => number): T[]`(기본 `rand`는 `crypto.getRandomValues`로 0..n-1), `makeAttemptItems(questionIds: string[], rand?): { question_id: string; position: number; choice_order: number[] }[]`

- [ ] **1단계: 실패하는 시험 쓰기.** 핵심 값:
  - `parseKstInput('2026-12-15T09:00')`와 `parseKstInput('2026-12-15T09:00:00+09:00')`가 모두 `2026-12-15T00:00:00Z`. `'2026-12-15 09:00'`, `''`, `'abc'`는 `null`.
  - `checkContest`: now `09:00:40`일 때 starts `09:00:00`은 통과, `08:59:00`은 거부. now가 starts보다 59.999초 뒤면 통과, 정확히 60초 뒤면 거부. 길이 5분 59초 거부, 6분 통과, 24시간 통과, 24시간 1초 거부. 이름이 빈 글·공백뿐·101자면 거부, 100자면 통과.
  - `isRevealed`: `ends + 299_999`ms는 `false`, `ends + 300_000`ms는 `true`.
  - `checkApproval`: 「가장」이 본문에 있고 기준이 비면 거부, 선택지에만 있어도 거부. 근거가 자료에 없으면 거부, 앞뒤 공백만 다르면 통과. 출처가 공백뿐이면 거부. 선택지 `['a','b','a ','c']`는 거부. 네 조건을 다 만족하면 `null`.
  - `canStartAttempt`: `setter`는 거부, 시작 전·종료 시각 정각 거부, 시작 시각 정각 통과, 승인 4개·21개 거부, 5개·20개 통과, `hasAttempt` 거부.
  - `isLate`: 차이 `300_000`ms는 `false`, `300_001`ms는 `true`. `elapsedSeconds`: `300_999`ms는 `300`.
  - `rankLeaderboard`: (3점 100초, 3점 100초, 3점 120초, 2점 50초) → 순위 `[1, 1, 3, 4]`. 같은 점수에서 걸린 시간 100.9초와 100.1초는 둘 다 `elapsed` 100으로 같은 순위.
  - `makeAttemptItems`: `position`이 1..n이고 `question_id`가 입력의 순열이며, 각 `choice_order`가 `[1,2,3,4]`의 순열.
- [ ] **2단계:** `npm test`로 실패 확인.
- [ ] **3단계:** 함수 구현.
- [ ] **4단계:** `npm test` 모두 통과 확인. 📸 출력 원문을 남긴다.
- [ ] **5단계:** 커밋 `규칙 함수와 단위 시험`.

### 과제 3: DB 마이그레이션(테이블, 잠금, 트리거, 함수)

**파일:**
- 만듦: `db/migrations/001_tables.sql`, `002_lock.sql`, `003_triggers.sql`, `004_functions.sql`

**인터페이스(만들어 냄):** 설계 2절의 테이블 6개, 트리거 T1~T5(거부 메시지는 `QZ_BLOCKED:`로 시작), 함수
- `qz_start_attempt(p_contest_id uuid, p_player_id uuid, p_started_at timestamptz, p_items jsonb) returns uuid`
- `qz_submit_attempt(p_attempt_id uuid, p_submitted_at timestamptz, p_score int, p_is_late boolean, p_responses jsonb) returns boolean`
- `qz_increment_leave(p_attempt_id uuid, p_player_id uuid) returns int`(바뀐 행이 없으면 `null`)
- `p_items`: `[{"question_id": "...", "position": 1, "choice_order": [3,1,4,2]}]`, `p_responses`: `[{"question_id": "...", "choice": 2}]`

- [ ] **1단계:** SQL 파일 네 개를 쓴다. 테이블마다 `enable row level security`, `revoke all … from anon, authenticated`, `grant select, insert, update, delete … to service_role`. 함수마다 `set search_path = ''`, `revoke all on function … from public, anon, authenticated`, `grant execute … to service_role`.
- [ ] **2단계:** Supabase MCP `apply_migration`으로 번호 순서대로 적용한다(프로젝트 `uvcrapqfdaqtobqbxueh`).
- [ ] **3단계: 확인(조회).** `execute_sql`로 `pg_tables.rowsecurity`가 6개 모두 `true`, `pg_policies`가 0개, `information_schema.role_table_grants`에서 `anon`·`authenticated` 권한 0개, `service_role`은 SELECT/INSERT/UPDATE/DELETE, 함수 3개의 `has_function_privilege('anon', …, 'execute')`가 `false`. 📸 공고 3.3절 4번 「Supabase MCP로 테이블과 접근 설정을 확인한 대화 화면」.
- [ ] **4단계: 확인(트리거와 함수).** 한 트랜잭션 안에서 시험 데이터를 넣고 끝에 `rollback` 한다. 역할 수정 → `QZ_BLOCKED`, 시작 시각이 과거인 대회에 문항 추가 → `QZ_BLOCKED`, 같은 대회·응시자로 `qz_start_attempt` 두 번 → 두 번째 유일 제약 오류, `qz_submit_attempt` 두 번 → 두 번째 `false`, 제출 뒤 `qz_responses` 수정 → `QZ_BLOCKED`, 응시에 없는 문항으로 답안 → 외래 키 오류.
- [ ] **5단계:** 커밋 `DB 마이그레이션(테이블, 잠금, 트리거, 함수)`.

### 과제 4: 서버 공통 모듈

**파일:**
- 만듦: `lib/server/db.ts`, `lib/server/supabase.ts`, `lib/server/session.ts`, `lib/result.ts`, `lib/format.ts`, `components/ResultBox.tsx`

**인터페이스(만들어 냄):**
- `lib/server/db.ts`: `import 'server-only'`, `db(): SupabaseClient`(secret 키)
- `lib/server/supabase.ts`: `authClient(): Promise<SupabaseClient>`(`@supabase/ssr`, 쿠키, publishable 키)
- `lib/server/session.ts`: `type Me = { userId: string; email: string | null; profile: { displayName: string; role: 'setter' | 'player' } | null }`, `getMe(): Promise<Me | null>`(`auth.getUser()` 사용)
- `lib/result.ts`: `type ResultKind = '제출' | '지각' | '막힘' | '실패' | '완료' | '오류'`, `type ActionResult = { kind: ResultKind; message: string }`, `res(kind, message): ActionResult`, `fromDbError(e: unknown): ActionResult`(`QZ_BLOCKED:`, `23505`, `23503`, `23514` → 「막힘」, 그 밖 → 「오류: 처리하지 못했습니다」)
- `lib/format.ts`: `fmtKst(d: Date | string): string`(`Asia/Seoul`)
- `components/ResultBox.tsx`: `data-testid="result"`, 「kind: message」를 보여 줌

- [ ] **1단계:** `lib/result.test.ts`에 `fromDbError`의 네 가지 오류 코드와 `QZ_BLOCKED:` 메시지가 「막힘」이 되는 시험을 쓰고 실패 확인.
- [ ] **2단계:** 구현하고 `npm test` 통과 확인.
- [ ] **3단계:** `.env.local`에 Supabase 주소, publishable 키, secret 키를 지민 님이 직접 넣는다(대시보드 → Project Settings → API Keys).
- [ ] **4단계:** 커밋 `서버 공통 모듈(DB, 세션, 결과)`.

### 과제 5: 로그인, 역할 고르기, 채점용 계정

**파일:**
- 만듦: `app/actions/auth.ts`, `app/auth/callback/route.ts`, `app/onboarding/page.tsx`, `scripts/create-test-accounts.mjs`
- 고침: `app/page.tsx`(로그인 칸)

**인터페이스(만들어 냄):** `signInWithEmail(formData): Promise<ActionResult>`, `signInWithGithub(): Promise<never>`(redirect), `signOut(): Promise<never>`, `chooseRole(formData): Promise<ActionResult>`(프로필이 있으면 「막힘」), `safeNext(next: string | null): string`(`/`로 시작하고 `//`가 아니면 그대로, 아니면 `/`)

- [ ] **1단계:** `safeNext`의 시험(`'/contests/1'` 통과, `'//evil.com'`·`'https://evil.com'`·`null` → `'/'`)을 쓰고 실패 확인, 구현, 통과 확인.
- [ ] **2단계:** 로그인 칸, 깃허브 단추, 로그아웃, 콜백, 역할 고르기를 만든다.
- [ ] **3단계(지민 님):** 깃허브 OAuth 앱을 만들고(콜백 `https://uvcrapqfdaqtobqbxueh.supabase.co/auth/v1/callback`), Supabase의 GitHub 제공자에 Client ID와 Secret을 넣는다. 📸 공고 3.3절 7번 「깃허브 로그인을 설정한 과정」.
- [ ] **4단계(지민 님):** `.env.local`에 채점용 비밀번호 5개(`TEST_PW_SETTER1` 등)를 넣고 `node scripts/create-test-accounts.mjs`를 실행한다. 스크립트는 이미 있는 계정을 건너뛴다.
- [ ] **5단계: 확인.** 로컬에서 출제자1로 로그인하면 이름이 보이고 역할 선택 화면이 나오지 않는다. 출제자1로 `/onboarding`에서 응시자를 골라도 「막힘」.
- [ ] **6단계:** 커밋 `로그인, 역할 고르기, 채점용 계정 스크립트`.

### 과제 6: 첫 화면 목록, 대회 개최, 첫 배포

**파일:**
- 만듦: `app/actions/contest.ts`, `app/contests/new/page.tsx`, `app/contests/[id]/page.tsx`(대회 정보와 `leaderboard-link`만 먼저)
- 고침: `app/page.tsx`(목록, `contest-link`, `contest-new`)

**인터페이스(만들어 냄):** `createContest(formData): Promise<ActionResult>`(성공하면 대회 화면으로 redirect)

- [ ] **1단계:** 개최 화면과 액션(설계 4.2), 첫 화면 목록(정렬, 상태, 한국 시각).
- [ ] **2단계: 확인.** 로컬에서 출제자1로 「지금 분」 시작, 6분 길이 대회가 만들어지고, 5분 길이는 「막힘」. 응시자1로 `/contests/new`에 들어가면 「막힘」.
- [ ] **3단계(지민 님과 함께):** 깃허브 저장소를 만들어 푸시(공개 여부는 공고 4절을 다시 확인하고, 푸시는 확인받은 뒤), Vercel에 연결, 환경 변수 넣기, 배포. Supabase Auth의 Site URL과 허용 주소에 배포 주소를 넣는다.
- [ ] **4단계: 확인.** 배포 주소의 첫 화면에 `build-sha`가 커밋 번호 앞 7자리로 보인다. 깃허브 단추가 깃허브 인증 화면으로 간다.
- [ ] **5단계:** 커밋 `첫 화면 목록과 대회 개최`.

### 과제 7: 자료, 문항, 초안 수정·삭제, 승인

**파일:**
- 만듦: `app/actions/question.ts`, `components/QuestionForm.tsx`, `components/DraftCard.tsx`
- 고침: `app/contests/[id]/page.tsx`(출제자 영역)

**인터페이스(만들어 냄):** `saveSource(contestId, formData)`, `createQuestion(contestId, formData)`, `updateDraft(questionId, formData)`, `deleteQuestion(questionId)`, `approveQuestion(questionId)`, 모두 `Promise<ActionResult>`. 공통 검사 `assertOwnerBeforeStart(contestId, me): Promise<ActionResult | null>`.

- [ ] **1단계:** 설계 4.3과 3절의 표지 배치대로 만든다. 초안 카드 안 수정 칸에는 `question-*` 표지를 붙이지 않는다.
- [ ] **2단계: 확인.** 초안 2개를 만든 화면에서 공고 2.6.11 점검 코드를 실행해 ① 줄에 `question-body`가 있고, `document.querySelectorAll('[data-testid="question-body"]').length`가 `1`. 근거가 자료에 없는 초안 승인 → 「막힘」, 조건을 다 채운 초안 승인 → 「완료」이고 그 카드에 `question-approve`가 사라짐.
- [ ] **3단계:** 커밋 `자료, 문항, 초안, 승인`.

### 과제 8: AI 초안

**파일:**
- 만듦: `app/actions/ai.ts`, `lib/server/openrouter.ts`

**인터페이스(만들어 냄):** `draftWithAi(contestId, formData): Promise<ActionResult>`, `requestDrafts(source: string): Promise<AiDraft[]>`(실패하면 throw), `parseDrafts(text: string): AiDraft[]`, `type AiDraft = { body: string; choices: string[]; correct: number; criterion: string; evidence: string }`

- [ ] **0단계(지민 님):** 오픈라우터 키를 준비해 `.env.local`과 Vercel에 `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`로 넣는다. 모델은 이 단계에서 함께 정한다(설계 8.4). 키가 없어도 앱은 「실패」 안내와 손 입력으로 동작한다.
- [ ] **1단계:** `parseDrafts`의 시험(정상 JSON, 코드 블록으로 감싼 JSON, 선택지 3개짜리는 버림, 깨진 JSON은 빈 배열)을 쓰고 실패 확인, 구현, 통과 확인.
- [ ] **2단계:** 액션 구현(설계 4.4, 25초 시간 초과, `maxDuration = 60`).
- [ ] **3단계: 확인.** 키를 비운 상태에서 누르면 「실패」와 안내가 보인다. 키를 넣으면 초안이 생기고 출처 칸이 비어 있다.
- [ ] **4단계:** 커밋 `AI 초안(오픈라우터)`.

### 과제 9: 응시 시작, 응시 화면, 화면 이탈

**파일:**
- 만듦: `app/actions/attempt.ts`, `app/contests/[id]/attempt/page.tsx`, `components/AttemptForm.tsx`, `components/LeaveTracker.tsx`
- 고침: `app/contests/[id]/page.tsx`(응시자 영역)

**인터페이스(만들어 냄):** `startAttempt(contestId): Promise<ActionResult>`(성공하면 응시 화면으로 redirect), `recordLeave(attemptId): Promise<{ leaveCount: number } | null>`

- [ ] **1단계:** 설계 4.5, 4.6, 4.8대로 만든다.
- [ ] **2단계: 확인.** 응시자1로 시작 → 문항 전체가 한 화면, 문항마다 `answer-choice` 4개가 `attempt-question` 안에 있음. 새로 고쳐도 순서가 같음. 응시자2의 순서는 다름. 다른 탭으로 갔다 오면 횟수 +1. **페이지 원문(Ctrl+U)과 네트워크 응답에 `correct_choice` 글자가 없음**(검토 초점 1). 같은 대회에서 다시 시작 → 「막힘」.
- [ ] **3단계:** 커밋 `응시 시작, 응시 화면, 화면 이탈 기록`.

### 과제 10: 제출, 내 답안, 순위표, 응시 목록

**파일:**
- 만듦: `app/contests/[id]/my/page.tsx`, `app/contests/[id]/leaderboard/page.tsx`, `app/contests/[id]/attempts/page.tsx`
- 고침: `app/actions/attempt.ts`(`submitAnswers`), `components/AttemptForm.tsx`

**인터페이스(만들어 냄):** `submitAnswers(attemptId: string, answers: Record<string, number>): Promise<ActionResult>`

- [ ] **1단계:** 설계 4.7, 4.9, 4.10대로 만든다.
- [ ] **2단계: 확인.** 제출 → 「제출: N점」, 내 답안에 점수. 공개 전 `my-answer-row` 글에 「정답」, 「오답」, 「맞음」, 「틀림」, ✓가 없음(검토 초점 5). 두 번째 제출 → 「막힘」. 순위표에 이메일 없음, `rank`·`score`·`elapsed`는 숫자만. 로그아웃 상태에서 순위표 보임. 출제자1의 응시 목록에 `leave-count`.
- [ ] **3단계:** 커밋 `제출, 내 답안, 순위표, 응시 목록`.

### 과제 11: 과제용 문서와 도구

**파일:**
- 만듦: `README.md`(앱 주소, 역할별 쓰는 법 3줄 안팎, 접근 제한 방식 「2가지 방식을 함께 씀」, 바뀐 DB 구조), `.claude/agents/reviewer.md`(소유자 확인·비밀값·정답 노출 검토), `.claude/skills/<이름>/SKILL.md`(표지 점검 또는 허점 점검 절차), `.claude/commands/verify-claims.md`(방금 한 주장마다 실행한 명령과 출력 원문을 보이게 하는 커스텀 명령어)
- [ ] **1단계:** 파일을 쓴다.
- [ ] **2단계: 확인.** 리뷰어 에이전트를 한 번 돌리고, 지적을 직접 실행해 확인한 뒤 받아들일지 정한다(설계 7절).
- [ ] **3단계:** 커밋 `README, 리뷰어 에이전트, 스킬, 커스텀 명령어`.

### 과제 12: 마감 작업

- [ ] **1단계:** `docs/TEST-PLAN.md`의 허점 점검과 Playwright 시험을 배포 앱에서 실행하고, 틀린 곳은 증거 순서대로 고친다.
- [ ] **2단계:** Supabase MCP로 현재 테이블, 제약, 정책을 SQL로 내보내 `db/schema.sql`에 저장한다.
- [ ] **3단계:** `git status`가 깨끗한지 확인, `git tag final`, `git push origin main --tags`(확인받은 뒤).
- [ ] **4단계:** `git clone . ../제출용` → `tar -a -c -f ..\2402165_저장소.zip -C ..\제출용 .` → `tar -tf ..\2402165_저장소.zip | Select-String '.git/HEAD'`가 1줄인지 확인.
- [ ] **5단계:** 이 세션을 내보낸다(대화 기록 zip).
