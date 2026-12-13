---
name: testid-check
description: 화면마다 공고 2.6절의 표지(data-testid)가 빠짐없이, 철자 그대로 있는지 점검하는 절차. 화면을 새로 만들거나 고친 뒤, 그리고 배포 앱을 마지막으로 점검할 때 쓴다.
---

# 표지 점검(공고 2.6.11)

채점 코드는 `data-testid`로 화면 요소를 찾는다. 표지가 빠지거나 철자가 다르면 그 기능은 없는 것으로 채점된다. 그래서 화면을 바꿀 때마다 이 절차로 점검한다.

## 절차
1. 점검할 앱 주소를 정한다. 개발 서버(`http://localhost:3000`)나 배포 앱이다. 배포 앱이면 바닥글 `build-sha`가 점검하려는 커밋과 같은지 먼저 본다.
2. 화면마다(첫 화면, 로그인, 역할 고르기, 대회 열기, 대회 화면(출제자·응시자), 응시 화면, 내 답안, 순위표) 아래 코드를 브라우저 콘솔(또는 브라우저 도구의 자바스크립트 실행)에서 돌린다. 코드는 공고 2.6.11의 점검 코드와 같다.

```js
(() => {
  const ALL = ['login-email', 'login-password', 'login-submit', 'login-github', 'logout', 'contest-title',
    'contest-starts', 'contest-ends', 'contest-save', 'contest-new', 'question-body', 'question-choice-1',
    'question-choice-2', 'question-choice-3', 'question-choice-4', 'question-correct', 'question-save',
    'source-text', 'source-save', 'ai-draft', 'question-criterion', 'question-evidence',
    'question-evidence-source', 'question-approve', 'contest-link', 'start-attempt', 'attempt-question',
    'answer-choice', 'leave-count', 'submit-answers', 'result', 'my-answers', 'my-score', 'my-answer-row',
    'my-choice', 'correct-choice', 'my-answers-link', 'leaderboard-row', 'rank', 'name', 'score', 'elapsed',
    'leaderboard-link', 'build-sha', 'submitter'];
  const here = [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))];
  return { ok: ALL.filter((t) => here.includes(t)), bad: here.filter((t) => !ALL.includes(t)) };
})();
```

3. `bad`(공고에 없는 이름)가 하나라도 있으면 철자 오류다. 고친다.
4. `ok`를 공고 2.6.2~2.6.9의 그 화면 목록과 맞춰 본다. 있어야 할 표지가 빠졌으면 고친다. 표지를 붙인 **요소의 종류와 위치**(예: `my-choice`는 `my-answer-row` 안, `rank`·`name`·`score`·`elapsed`는 `leaderboard-row` 안)도 공고 문장과 맞는지 본다.
5. 역할과 때에 따라 나와야 하거나 나오면 안 되는 표지를 따로 본다.
   - 출제자에게는 `start-attempt`가 없다. 로그아웃 상태에는 `start-attempt`도 문항도 없다.
   - 공개 전(종료 5분 전까지) 내 답안에는 `correct-choice`가 없다. 공개 뒤에는 행마다 있다.
   - 응시 화면 페이지 원문에 정답(`correct`)이 0번 나온다.

## 보고
- 화면마다 실행한 주소, `build-sha`, 돌린 코드의 출력 원문(`ok`, `bad`)을 그대로 붙인다.
- 화면 글자만 보고 「있다」고 말하지 않는다. 출력에 나온 것만 말한다.
- 점검하지 못한 화면은 「점검하지 않음」이라고 쓴다.
