# 시험 계획

설계(`docs/DESIGN.md`) 6절의 허점 H1~H21과 7절의 시험 층을 실제로 실행할 순서로 정리한다. 구현 순서는 `docs/PLAN.md`를 따른다.

**공통 규칙**
- "통과"라고 적으려면 실행한 명령이나 화면과 그 **출력 원문**을 남긴다. 결과를 읽지 않고 통과라고 쓰지 않는다.
- 배포 앱의 시험은 `build-sha`가 함께 보이게 기록한다.
- 시험 데이터에 실제 사람의 이름이나 학번을 쓰지 않는다(설계 8.3).
- 클로드의 보고가 틀린 것을 찾으면 설계 7절의 증거 남기기 순서를 따른다.

## 1. 규칙 함수(Vitest)

`npm test`. 경우는 `docs/PLAN.md` 과제 2의 1단계와 과제 4, 5, 8의 시험이다. 모두 통과해야 다음 층으로 간다.

## 2. DB 설정(Supabase MCP)

| # | 확인할 것 | 방법 | 기대 |
|---|---|---|---|
| D-1 | RLS | `select tablename, rowsecurity from pg_tables where tablename like 'qz\_%'` | 6개 모두 `true` |
| D-2 | 허용 정책 | `select count(*) from pg_policies where tablename like 'qz\_%'` | `0` |
| D-3 | 테이블 권한 | `information_schema.role_table_grants`에서 `qz_` 테이블 | `anon`·`authenticated` 0행, `service_role`은 SELECT·INSERT·UPDATE·DELETE |
| D-4 | 함수 실행 권한 | `has_function_privilege('anon', '<함수>', 'execute')` 등 3개 함수 × `anon`·`authenticated` | 모두 `false` |
| D-5 | T1~T5 | 한 트랜잭션 안에서 시험 행을 넣고 막힐 일을 시도, 끝에 `rollback` | 각각 `QZ_BLOCKED:` 오류 |
| D-6 | 두 번 시작·두 번 제출 | 같은 인자로 `qz_start_attempt`, `qz_submit_attempt`를 두 번 | 두 번째가 유일 제약 오류, `false` |
| D-7 | 응시에 없는 문항에 답 | `qz_responses`에 다른 대회 문항 ID | 외래 키 오류(`23503`) |

📸 D-1~D-4의 대화 화면은 공고 3.3절 4번의 「테이블과 접근 설정을 확인한 화면」이다.

## 3. 직접 요청(파워셸 `Invoke-RestMethod`)

배포 앱이 아니라 Supabase에 직접 보낸다. publishable 키는 공개 값이라 써도 되지만, 응시자 토큰과 비밀번호는 화면과 기록에 남기지 않는다.

| # | 허점 | 요청 | 기대 |
|---|---|---|---|
| R-1 | H1 | publishable 키로 `GET /rest/v1/qz_questions?select=*` | 권한 오류(401 또는 403, `permission denied`) |
| R-2 | H1 | 응시자 토큰으로 `GET /rest/v1/qz_questions?select=correct_choice` | 권한 오류 |
| R-3 | H1 | 응시자 토큰으로 `PATCH /rest/v1/qz_attempts` (`score: 99`) | 권한 오류 |
| R-4 | H2 | 응시자 토큰으로 `POST /rest/v1/rpc/qz_submit_attempt` | 권한 오류 |
| R-5 | H2 | 응시자 토큰으로 `POST /rest/v1/rpc/qz_increment_leave` | 권한 오류 |
| R-6 | H21 | `POST /auth/v1/signup`으로 새 이메일 가입 뒤 바로 비밀번호 로그인 | 로그인 거부(이메일 미확인) |

## 4. 배포 앱(Playwright MCP)

### 4.1 기본 기능(공고 3장 채점 흐름)

| # | 흐름 | 기대 |
|---|---|---|
| F-1 | 모든 화면에서 공고 2.6.11 표지 점검 코드 실행 | 화면마다 필요한 표지가 있고 `question-body` 등은 1개 |
| F-2 | 출제자1 로그인 → 이번 분 시작, 6분 길이 대회 개최 | 「완료」, 목록에 보임 |
| F-3 | 자료 저장 → 문항 5개 저장 → 승인 5번 | 각 「완료」, 승인 단추가 사라짐 |
| F-4 | AI 초안 | 「완료: AI 초안 N개」 또는 키가 없으면 「실패: …」 |
| F-5 | 응시자1 로그인 → 응시 시작 → 답 고르기 → 제출 | 「제출: N점」 |
| F-6 | 응시자1 내 답안(공개 전) | `my-score`가 있고 `correct-choice`가 없음, 행 안에 「정답」 등 없음 |
| F-7 | 순위표(로그아웃 상태) | `rank`·`name`·`score`·`elapsed`가 숫자와 이름만, 이메일 없음 |
| F-8 | 출제자1 응시 목록 | `leave-count`가 보임 |
| F-9 | 응시자2, 3 같은 대회 응시 | 문항·선택지 순서가 응시자마다 다르고 새로 고쳐도 그대로 |
| F-10 | 응시자2가 315초 뒤 제출 | 「지각: …」, 순위표에 없음(H11) |
| F-11 | 종료 + 5분 뒤 응시자1 내 답안 | `correct-choice`가 보임 |
| F-12 | 깃허브 로그인 단추 | 깃허브 인증 화면으로 감(📸 공고 3.3절 7번) |

### 4.2 허점 점검

| # | 허점 | 시도 | 기대 |
|---|---|---|---|
| A-1 | H3 | 응시자2로 응시자1의 응시 ID를 넣어 제출·이탈 기록 서버 액션 호출(폼의 숨은 값이나 요청 본문을 바꿈) | 「막힘」, 응시자1의 기록은 그대로 |
| A-2 | H3 | 출제자2로 출제자1 대회에 문항 저장·승인·삭제 | 「막힘」 |
| A-3 | H4 | 프로필 있는 계정으로 `/onboarding` 역할 선택 요청 | 「막힘」 |
| A-4 | H5 | 응시자로 대회 개최, 출제자로 응시 시작 | 「막힘」 |
| A-5 | H6 | 제출 단추 빠르게 두 번, 응시 시작 두 번 | 하나만 처리, 나머지 「막힘」 |
| A-6 | H7 | 제출 요청 본문에 `score`, `submitted_at`, `is_late`를 더해 보냄 | 무시되고 서버가 계산한 값만 저장 |
| A-7 | H8 | 답 번호 `0`, `5`, `"abc"`, 다른 대회 문항 ID | 「막힘」 |
| A-8 | H9 | 응시 화면의 페이지 원문과 네트워크 응답에서 `correct` 검색 | 0건 |
| A-9 | H10 | 공개 전 내 답안, 순위표, 응시 목록의 원문에서 `correct`, `@` 검색 | 0건 |
| A-10 | H12 | 제출 뒤 이탈 기록 요청 | 횟수 변화 없음 |
| A-11 | H13 | 시작 전에 만든 초안을 시작 뒤 승인, 시작 뒤 문항 저장 | 「막힘」 |
| A-12 | H14 | 근거가 자료에 없는 초안, 「가장」이 있고 기준이 빈 초안 승인 | 「막힘: (이유)」 |
| A-13 | H15 | 승인 문항 4개인 대회, 끝난 대회, 시작 전 대회 응시 | 「막힘」 |
| A-14 | H17 | 대회 이름 `<img src=x onerror=alert(1)>` | 글자로만 보이고 대화 상자 없음 |
| A-15 | H18 | `/auth/callback?next=https://example.com`, `next=//example.com` | `/`로 감 |
| A-16 | H19 | 2만 1자 자료 저장 | 「막힘」 |
| A-17 | H20 | 대회 주소에 `not-a-uuid` | 짧은 안내만, SQL·테이블 이름·스택 없음 |

## 5. 비밀값 노출(H16)

- `npm run build` 뒤 `.next/static`에서 secret 키와 오픈라우터 키의 앞 8자 검색 → 0건
- `git log -p --all`에서 같은 검색 → 0건
- 배포 앱에서 받은 JS 파일들에서 같은 검색 → 0건

검색어(키 앞부분)는 기록에 그대로 쓰지 않고 「secret 키 앞 8자」처럼 적는다.

## 6. 결과 기록 양식

| # | 날짜·시각 | `build-sha` 또는 커밋 | 결과(통과/실패) | 증거(캡처 파일 또는 출력 원문) | 실패면 고친 커밋 |
|---|---|---|---|---|---|
| D-1 | 2026-12-12 20:39 | `89134b9` | 통과: 6개 모두 `rls_on = true` | 세션 「docs/ 폴더 공고 PDF 읽기」의 `execute_sql` 출력 | |
| D-2 | 2026-12-12 20:39 | `89134b9` | 통과: 6개 모두 `policies = 0` | 같은 출력 | |
| D-3 | 2026-12-12 20:39 | `89134b9` | 통과: `anon`·`authenticated` 모두 `(없음)`. `service_role`은 기대한 4개 외에 REFERENCES, TRIGGER, TRUNCATE도 있음(새 테이블 기본값 `Dxtm`에서 옴) | 같은 출력 | |
| D-4 | 2026-12-12 20:39 | `89134b9` | 통과: 함수 3개는 `service_role`만 실행 가능, 트리거 함수 5개는 `postgres`만 | 같은 출력 | |
| D-5 | 2026-12-12 20:40 | `89134b9` | 통과: T1~T5가 막을 것은 `QZ_BLOCKED`로 막고, 시작 전 승인·자료 저장은 허용 | `execute_sql` 출력(시험 데이터는 블록 끝의 예외로 모두 되돌림, 뒤이은 조회로 0행 확인) | |
| D-6 | 2026-12-12 20:40 | `89134b9` | 통과: 두 번째 응시 시작 `23505`, 두 번째 제출 `false`(점수 3 유지), 남의 응시·제출 뒤 이탈 기록 `null` | 같은 출력 | |
| D-7 | 2026-12-12 20:40 | `89134b9` | 통과: 응시에 없는 문항에 답 `23503` | 같은 출력 | |
| R-1 | 2026-12-14 15:01 | `fce9c39` | 통과: 401 `42501 permission denied` | `node rtest.mjs` 출력(이 세션) | |
| R-2 | 2026-12-14 15:01 | `fce9c39` | 통과: 403 `42501` | 같은 출력 | |
| R-3 | 2026-12-14 15:01 | `fce9c39` | 통과: 403 `42501` | 같은 출력 | |
| R-4 | 2026-12-14 15:01 | `fce9c39` | 통과: 403 `permission denied for function qz_submit_attempt`(첫 실행은 인자가 틀려 404였음, 인자를 함수 정의에 맞춰 다시 실행) | 같은 출력 | |
| R-5 | 2026-12-14 15:01 | `fce9c39` | 통과: 403 `permission denied for function qz_increment_leave` | 같은 출력 | |
| R-6 | 2026-12-14 15:01 | `fce9c39` | 대신 확인: 가짜 도메인 가입은 `email_address_invalid`로 거절되어 가입 자체를 못 함. 실제 주소로 확인 메일을 보내지 않으려고 `/auth/v1/settings`를 읽음 → `mailer_autoconfirm: false`(이메일 확인 켬). 만들어진 시험 계정 0개 | 같은 출력 | |
| H16 | 2026-12-14 15:02 | 로컬 `4bf71a6` 빌드, 배포 `9584afd` | 통과: secret 키 앞 8자, 오픈라우터 키 앞 8자, 시험 비밀번호 5개 모두 `.next/static` 19개 파일·`git log -p --all`·배포 첫 화면 HTML과 JS 9개에서 0건 | 검색 스크립트 출력(이 세션, 값은 출력하지 않음) | |
| F-1 | 15:16~15:41 | 9584afd | 통과 | 표지 점검 코드를 `browser_evaluate`로 화면마다 실행. 모든 화면 `bad: []`. 첫 화면(로그아웃) ok=[login-email, login-password, login-submit, login-github, contest-link, result, build-sha, submitter] / 첫 화면(출제자) [contest-new, logout, contest-link, build-sha, submitter] / 대회 열기 [contest-title, contest-starts, contest-ends, contest-save, result, …] / 출제자 시작 전 대회 [question-body…question-approve, source-text, source-save, ai-draft, …], `question-body` 1개 / 응시자 시작 전 대회 [start-attempt(disabled), …] / 응시 화면 [attempt-question×5, answer-choice×20, submit-answers, result, …] / 내 답안 [my-answers, my-score, my-answer-row, my-choice] / 순위표 [leaderboard-row, rank, name, score, elapsed] / 응시 목록 [leave-count] / 제출한 응시자 대회 화면 [my-answers-link, leaderboard-link] | 출제자의 진행 중 대회 화면과 로그아웃 대회 화면에 `start-attempt` 없음. `/onboarding`은 프로필 있는 계정이 열 수 없어 점검하지 않음 |
| F-2 | 15:27 | 9584afd | 통과 | 출제자1이 15:34~15:44 대회를 저장하자 `/contests/97dd26ff…`로 이동, 첫 화면 목록에 보임 | 성공하면 「완료」 대신 대회 화면으로 이동함. 「이번 분 시작」은 15:38:28에 시작 15:38로 개최해 받아들여짐(7a792840) |
| F-3 | 15:28~15:29 | 9584afd | 통과 | 「완료: 자료를 저장했습니다」, 문항 저장마다 「완료: 초안으로 저장했습니다…」, 승인 5번 모두 「완료: 승인했습니다」, 승인 단추 5→0, 「승인된 문항 5개」 | 계획의 「이번 분 시작」은 시작 뒤 문항을 못 고치므로 시작을 6분 뒤로 잡음 |
| F-4 | 15:29:40 | 9584afd | 통과 | `ai-draft` 클릭 16.9초 뒤 「완료: AI 초안 3개를 만들었습니다. 근거의 출처를 적고 승인해 주세요」, 초안 0→3 | |
| F-5 | 15:36:24 | 9584afd | 통과 | 응시자1 제출 결과 「제출: 4점입니다」. DB score=4, is_late=false, 응답 5행 | 정답 4개+오답 1개로 고름 |
| F-6 | 15:36:49 | 9584afd | 통과 | my-score=4, my-answer-row 5개, 행마다 my-choice 1개, correct-choice 0개, 행 안의 「정답/맞음/틀림/correct」 0건, 원문 `correct` 0건, 이메일 0건 | 「정답은 15:49부터 보입니다」 안내만 있음 |
| F-7 | 15:41:10 | 9584afd | 통과 | 로그아웃 탭: 행 [1, 응시자1, 4, 131], [2, 응시자3, 3, 84]. 칸마다 표지 1개, 원문의 이메일 0건, 다른 UUID 0건 | elapsed는 초 단위 정수(131.5→131) |
| F-8 | 15:38:49 | 9584afd | 통과 | 출제자1 응시 목록 leave-count = 1, 0, 0. `correct`·이메일 0건 | |
| F-9 | 15:34~15:37 | 9584afd | 통과 | 문항·선택지 순서가 응시자1/2/3 모두 다름. 응시자1은 새로 고침 3번 전후 순서 같음 | 예: 첫 문항 응시자1 「쉬는 요일」, 응시자2 「문을 연 해」, 응시자3 「쉬는 요일(선택지 순서 다름)」 |
| F-10 | 15:40:50 | 9584afd | 통과 | 응시자2가 시작 321초 뒤 제출 → 「지각: 제한 시간이 지나 0점으로 기록했습니다」. DB is_late=true, score=0. 순위표에 없음 | 제출 전 화면에 「제한 시간 5분이 지났습니다…」 표시 |
| F-11 | 15:50:39 | 9584afd | 통과 | 응시자1 내 답안: 행마다 correct-choice 1개(「정답: 월요일」…「정답: 10월」). 캡처 `.playwright-mcp/F-11-reveal.png` | |
| F-12 | 15:18 | 9584afd | 통과 | `login-github` 클릭 → `github.com/login?client_id=…&return_to=/login/oauth/authorize…redirect_to=https://quiz-contest-liard.vercel.app/auth/callback`. 캡처 `.playwright-mcp/F-12-github-login.png` | 로그인은 하지 않음 |
| A-1 | 15:35:43 | 9584afd | 통과 | 응시자2가 응시자1의 응시 ID로 submitAnswers → `{"kind":"막힘","message":"응시가 없습니다"}`, recordLeave → `null`. DB 응시자1 submitted_at=null, leave_count 1 그대로, 응답 0행 | 서버 액션 ID를 화면 스크립트에서 찾아 `fetch`로 직접 호출(요청 본문 변경과 같은 효과) |
| A-2 | 15:32:28~43 | 9584afd | 통과 | 출제자2가 출제자1 대회에 대해 createQuestion·approveQuestion·deleteQuestion·saveSource → 모두 `막힘: 이 대회의 출제자만 할 수 있습니다`. 출제자2 화면에는 출제자 영역 자체가 없음 | 첫 시도는 FormData 순서가 틀려 입력 검증 단계(「본문은 1~500자」)에서 먼저 막힘 → 순서 맞춰 다시 실행 |
| A-3 | 15:41:26 | 9584afd | 부분 | 응시자1로 `/onboarding` → `/`로 돌아감, 역할 폼 없음 | `chooseRole` 액션 ID가 역할 고르기 화면 스크립트에만 실려서 직접 요청은 못 보냄(하지 않음) |
| A-4 | 15:37:51, 15:38:09 | 9584afd | 통과 | 출제자1의 startAttempt → `막힘: 응시자만 응시할 수 있습니다`. 응시자1의 createContest → `막힘: 출제자만 대회를 열 수 있습니다` | |
| A-5 | 15:36:07, 15:37:32 | 9584afd | 통과 | startAttempt 동시 2번: 하나는 응시 화면으로 이동, 하나는 `막힘: 이미 응시했습니다`, DB 응시 1행. submitAnswers 동시 2번: `제출: 3점입니다` + `막힘: 이미 냈습니다` | 단추 대신 같은 요청을 `Promise.all`로 동시에 보냄 |
| A-6 | 15:37:32 | 9584afd | 통과 | 본문 `[응시ID, 답안, {"score":99,"submitted_at":"2000-01-01T00:00:00Z","is_late":false}]` → DB score=3, submitted_at=06:37:30.195Z | |
| A-7 | 15:37:32 | 9584afd | 통과 | 답 0, 5, "abc", 다른 대회 문항 ID → 모두 `막힘: 답안 형식이 맞지 않습니다` | |
| A-8 | 15:39:03 | 9584afd | 통과 | 응시자2 응시 화면 DOM·다시 받은 HTML(13,985자)·RSC 응답(6,568자)에서 `correct` 0건 | |
| A-9 | 15:36:49, 15:38:49, 15:41:10 | 9584afd | 통과 | 공개 전 내 답안·응시 목록·순위표 원문에서 `correct` 0건, 이메일 0건 | `@`는 `@media`와 RSC 표식 `$@`뿐 |
| A-10 | 15:36:33 | 9584afd | 통과 | 제출 뒤 recordLeave → `null`, DB leave_count 1 그대로 | |
| A-11 | 15:37:51 | 9584afd | 통과 | 시작 뒤 초안 승인·새 문항 저장 → 둘 다 `막힘: 시작한 대회의 문항과 자료는 바꿀 수 없습니다`. DB 초안 approved=false 그대로 | |
| A-12 | 15:31:36 | 9584afd | 통과 | 근거가 자료에 없는 초안 → `막힘: 근거 문장이 자료에 글자 그대로 없습니다`, 「가장」+기준 빔 → `막힘: 최상급 표현이 있어 판단 기준을 적어야 합니다` | |
| A-13 | 15:32:59, 15:38:09 | 9584afd | 통과 | 시작 전 `막힘: 아직 대회가 시작하지 않았습니다`, 끝난 대회 `막힘: 대회가 끝났습니다`, 승인 4개 `막힘: 승인된 문항이 5~20개가 아닙니다`(단추도 disabled) | |
| A-14 | 15:38:28, 15:41:21 | 9584afd | 통과 | 제목 `<img src=x onerror=alert(1)>`가 대회 화면 h1과 첫 화면 목록에 글자로 보임, img 0개, alert 0번 | |
| A-15 | 15:18 | 9584afd | 부분 | `next=https://example.com`, `next=//example.com` 모두 `/?login=failed`로 감 | 진짜 인증 코드가 없어 `next` 처리 부분까지는 안 감 |
| A-16 | 15:31:48 | 9584afd | 통과 | 20,001자 자료 → `막힘: 자료는 2만 자 이하여야 합니다`(textarea maxlength=20000을 우회해 보냄) | |
| A-17 | 15:18:00 | 9584afd | 통과 | `/contests/not-a-uuid` → 404 「This page could not be found.」, 원문의 qz_/select/postgres/supabase/stack 0건 | |
| 리뷰 (가) | 15:35, 15:49 | 9584afd | 실패(고침: `5bdb891`, 배포 뒤 다시 시험) | ① 클로드가 `location.reload()`로 3번 → 화면·DB leave_count **1**(기대 0). 캡처 `.playwright-mcp/reviewer-ga-reload-leave1.png`. ② 사용자가 직접 F5 3번(15:49, navType=reload 확인) → 화면·DB **0** | 키보드 F5(`press_key`)는 Playwright에서 실제 새로 고침이 안 됨. ①은 언로드할 때 blur·visibilitychange가 나는지에 따라 달라지는 것으로 보임(원인은 확인하지 않음) |
| 리뷰 (나) | 15:34~15:35 | 9584afd | 통과 | 화면 287초 vs 실제 286.7초, 264 vs 263.7, 240 vs 239.0 → 차이 0.3·0.3·1.0초. 브라우저 시계와 DB 시계 차이 약 0초 | 1초 간격 갱신과 올림 때문에 최대 약 1초 |

세션 「배포 앱 Playwright 시험(F·A)」이 Playwright MCP로 실행한 결과(F-1~F-12, A-1~A-17, 리뷰 지적 (가)(나))를 옮겼다. 시험용 대회: `97dd26ff` 본 대회, `a162fabb` 문항 4개, `7a792840` XSS 제목, `63d6aa2d` 새로 고침 확인. 리뷰 (가) 원인: 새로 고침 때 `pagehide` → `visibilitychange(hidden)`을 이탈로 셈. 응시 `4b9b2c29`에서 새로 고침 3번에 DB `leave_count` 0→2.

**리뷰 (가) 고친 뒤 재시험**(배포 `5641c0f`, 대회 「[시험] 배포 시험 새로 고침 재확인」, 응시 `832667bb`)

| # | 한국 시각 | build-sha | 통과/실패 | 증거 |
|---|---|---|---|---|
| 재-① 새로 고침 3번 | 16:21:28~43 | `5641c0f` | 통과: `location.reload()` 3번, 매번 `pagehide`→`hidden`이 나지만 서버 액션 요청 0번, 화면 「0번」, DB `leave_count` 0 | Playwright 세션 출력, 캡처 `.playwright-mcp/fix-5641c0f-reload3-leave0.png` |
| 재-② 다른 탭 1번 | 16:22:16~20 | `5641c0f` | 통과(신호 흉내): Playwright 탭 전환은 hidden을 만들지 않아 `document.hidden=true`+`visibilitychange`를 보낸 뒤 되돌림 → 요청 1번, 화면 0→1, DB `leave_count` 1(원래 세션이 SQL로 다시 읽어 1 확인) | 같은 세션 출력, 캡처 `.playwright-mcp/fix-5641c0f-tab-leave1.png` |

사람이 실제 크롬에서 다른 탭·창으로 갔다 오는 확인은 하지 않았다.
