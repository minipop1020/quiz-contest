# quiz-contest 작업 지침

공정한 온라인 퀴즈 대회 웹 앱(기말 과제). 마감 2026-12-14 23:59(한국 시각).

@AGENTS.md

## 먼저 읽을 문서
- 공고: `docs/기말 과제 공고 261204.pdf`. 표지(`data-testid`) 이름, 필수 테이블과 열 이름은 공고 철자를 그대로 쓴다.
- 요구: `docs/PRD.md`, 설계: `docs/DESIGN.md`, 구현 계획: `docs/PLAN.md`, 시험 계획: `docs/TEST-PLAN.md`

## 지킬 것
- 모든 `qz_` 테이블 읽기·쓰기는 서버(`lib/server/db.ts`, secret 키)만 한다. 브라우저용 publishable 키는 로그인에만 쓴다.
- 모든 서버 액션은 설계 1.3절의 7단계(로그인 → 역할 → 입력 검증 → 소유자 → 규칙 → 쓰기 → `{ kind, message }`)를 빠짐없이 지킨다.
- 규칙 판단은 `lib/rules/`의 순수 함수에 두고 Vitest로 시험한다. 시험을 먼저 쓰고 실패를 본 뒤 구현한다.
- 시간 판정은 앱 서버 시각(`new Date()`) 하나로 한다.
- DB가 규칙 때문에 거부한 경우는 반드시 「막힘」으로 보여 준다. 「오류」로 나오면 안 된다.
- `SUPABASE_SECRET_KEY`, `OPENROUTER_API_KEY`에는 `NEXT_PUBLIC_`을 붙이지 않는다. `.env*` 파일은 커밋하지 않는다(`.env.example`만 예외).
- 정답(`correct_choice`)은 응시 화면에 꺼내지 않는다. 내 답안에서도 `ends_at + 5분` 전에는 꺼내지 않는다.
- 추가 패키지는 `@supabase/supabase-js`, `@supabase/ssr`, `server-only`, `vitest` 말고는 넣지 않는다.
- 시험 데이터에 실제 사람의 이름이나 학번을 쓰지 않는다. 예외는 바닥글의 「2165 김지민」뿐이다.

## 보고 규칙
- 「확인했다」, 「통과했다」고 말하려면 실행한 명령과 출력 원문을 함께 보인다. 실행하지 않은 것은 「확인하지 않았다」고 쓴다.
- 체크 상자나 설정 값은 화면 글자만 읽고 판단하지 않는다. 상태 값을 직접 읽는다.
- 클로드의 결과에서 틀린 곳을 찾으면 고치기 전에 ① 커밋 ② 대화 화면 캡처 ③ 고치기 전 실행 결과(`build-sha` 또는 `git log -1 --oneline`)를 남기고 ④ 고친 뒤 커밋한다.
- 푸시, 배포, 파일 삭제, DB 구조 변경은 실행 전에 사용자에게 확인받는다.

## 명령
- 시험: `npm test`
- 빌드: `npm run build`
- 개발 서버: `npm run dev` (http://localhost:3000)
