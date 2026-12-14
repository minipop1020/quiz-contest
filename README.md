# 공정한 온라인 퀴즈 대회

출제자가 4지선다 퀴즈 대회를 열고, 응시자가 정해진 시간 안에 한 번 응시해 순위를 겨루는 웹 앱입니다.

- 앱 주소: https://quiz-contest-liard.vercel.app
- 만든 것: Next.js(App Router) + Supabase(로그인, DB) + Vercel(배포) + 오픈라우터(AI 문항 초안)

## 쓰는 법

처음 로그인하면 역할(출제자 또는 응시자)을 한 번 고릅니다. 고른 역할은 바꿀 수 없습니다.

**출제자**
1. 깃허브(또는 이메일·비밀번호)로 로그인하고 「대회 열기」에서 제목과 시작·종료 시각(한국 시각)을 정해 저장합니다.
2. 대회 화면에서 문항을 직접 쓰거나, 자료를 붙여 넣고 「AI 초안 만들기」로 초안을 받은 뒤, 판단 기준과 근거를 확인하고 「승인」합니다(승인된 문항 5~20개).
3. 시작한 뒤에는 문항을 고칠 수 없고, 「순위표」와 「응시 목록」(점수, 화면 이탈 횟수)을 봅니다.

**응시자**
1. 로그인하고 첫 화면의 대회 목록에서 진행 중인 대회 제목을 눌러 「응시 시작」을 누릅니다(대회마다 한 번).
2. 시작한 때부터 5분 안에 답을 골라 「답안 제출」을 누릅니다. 5분이 지나 내면 지각(0점)으로 기록되고 순위에서 빠집니다.
3. 「내 답안」에서 점수를 보고, 정답은 대회가 끝나고 5분 뒤부터 봅니다. 「순위표」에서 순위를 봅니다.

## 접근 제한 방식: 2가지 방식을 함께 씀

- **강의 7장 방식(주된 방식)**: 브라우저는 DB 테이블에 직접 접근하지 않습니다. 모든 `qz_` 테이블 읽기·쓰기는 Next.js 서버(`lib/server/db.ts`)가 secret 키로 하고, 서버가 로그인한 사용자와 역할, 소유자를 확인한 뒤 그 사용자에게 보여도 되는 열만 골라 보냅니다. 규칙 판단은 `lib/rules/`의 함수에 모아 Vitest로 시험했습니다.
- **강의 8장 방식(잠금)**: 로그인은 Supabase 로그인(깃허브, 이메일·비밀번호)을 씁니다. 모든 `qz_` 테이블에 RLS를 켜고 허용 정책은 하나도 만들지 않았으며, `anon`·`authenticated` 역할의 테이블 권한을 회수했습니다. 그래서 publishable 키로 DB에 직접 요청해도 읽거나 쓸 수 없습니다.
- 오픈라우터 키와 secret 키는 서버 쪽 환경 변수에만 두고 브라우저로 내려보내지 않습니다.

## 바뀐 DB 구조(공고 2.7.3 목록과 다른 점)

공고 2.7.3의 테이블과 열은 이름 그대로 모두 두었고, 옮기거나 나눈 열은 없습니다. 아래 테이블과 열을 **더했습니다**. 전체 정의는 `db/schema.sql`(운영 DB에서 내보낸 마감 판)에 있고, 만든 순서는 `db/migrations/`에 있습니다.

| 테이블 | 더한 열 | 쓰임 |
|---|---|---|
| `qz_attempt_questions`(새 테이블) | `attempt_id`, `question_id`, `position`, `choice_order` | 응시자마다 섞은 문항 순서와 선택지 순서를 저장. 새로 고쳐도 순서가 같음 |
| `qz_contests` | `source_text`, `created_at` | AI 초안에 쓸 자료, 만든 시각 |
| `qz_questions` | `criterion`, `evidence`, `evidence_source`, `origin`, `created_at` | 판단 기준, 근거 문장, 근거의 출처, 직접 씀(`manual`)·AI 초안(`ai`) 구분, 만든 시각 |
| `qz_attempts` | `is_late`, `leave_count` | 지각 제출 여부, 응시 화면을 벗어난 횟수 |
| `qz_profiles` | `created_at` | 만든 시각 |

## 문서와 도구

- 단계별 문서는 기본 경로에 있습니다: `docs/PRD.md`, `docs/DESIGN.md`, `docs/PLAN.md`, `docs/TEST-PLAN.md`.
- 서브에이전트: `.claude/agents/reviewer.md`(소유자 확인 누락, 비밀값 노출, 정답 노출 검토).
- 스킬: `.claude/skills/testid-check/SKILL.md`(화면마다 공고 2.6절 표지 점검 절차).
- 커스텀 명령어: `.claude/commands/verify-claims.md`(`/verify-claims`, 방금 한 주장마다 실행한 명령과 출력 원문을 붙이게 함).

## 직접 실행하기

```
npm install
npm test        # 규칙 함수 시험(Vitest)
npm run dev     # http://localhost:3000
```

환경 변수는 `.env.example`을 복사해 `.env.local`에 넣습니다.
