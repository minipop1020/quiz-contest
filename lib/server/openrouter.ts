import "server-only";
import { parseDrafts, type AiDraft } from "@/lib/ai-drafts";

// 오픈라우터 호출(설계 4.4). 키와 모델은 서버 환경 변수에서만 읽는다.
const URL = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 25_000;
const RETRY_WAIT_MS = 1_500;
// 429(붐빔)와 5xx는 무료 모델에서 잠깐씩 생긴다. 이때만 한 번 더 시도한다.
const retryable = (status: number) => status === 429 || status >= 500;

const SYSTEM = `너는 퀴즈 출제를 돕는 도우미다. 사용자가 준 자료만 보고 4지선다 문항을 만든다.
반드시 아래 모양의 JSON 하나만 답한다. 다른 말은 쓰지 않는다.
{"questions":[{"body":"문항 본문","choices":["선택지1","선택지2","선택지3","선택지4"],"correct":1,"criterion":"","evidence":"자료의 문장"}]}
규칙:
- 문항은 3개 만든다.
- choices는 서로 다른 4개, correct는 정답 선택지의 번호(1~4 정수)다.
- evidence에는 정답의 근거가 되는 문장을 자료에서 한 글자도 바꾸지 말고 그대로 옮긴다.
- 본문이나 선택지에 "가장", "최초", "최고", "제일", "최대", "최소"를 쓰면 criterion에 판단 기준(무엇으로 잰 것인지, 언제 기준인지)을 적는다. 쓰지 않으면 빈 글로 둔다.
- 숫자(수치, 순위, 연도)는 자료에 있는 그대로 쓴다.
- 뜻이 둘 이상인 낱말(예: 눈, 배, 말, 다리)은 본문에서 어떤 뜻인지 드러나게 쓴다(예: "겨울에 내리는 눈").`;

/** 자료로 초안을 받아 온다. 429·5xx는 한 번 다시 시도. 키·모델이 없거나, 25초가 지나거나, HTTP 오류면 throw. */
export async function requestDrafts(source: string): Promise<AiDraft[]> {
  const key = process.env.OPENROUTER_API_KEY;
  // 쉼표로 여러 모델을 적으면 앞 모델이 막힐 때 오픈라우터가 다음 모델로 넘긴다(models 목록).
  const models = (process.env.OPENROUTER_MODEL ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  if (!key || models.length === 0) throw new Error("OPENROUTER_API_KEY 또는 OPENROUTER_MODEL이 없음");
  const target = models.length === 1 ? { model: models[0] } : { models };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const send = () =>
      fetch(URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          ...target,
          temperature: 0.3,
          messages: [
            { role: "system", content: SYSTEM },
            { role: "user", content: `자료:\n${source}` },
          ],
        }),
        signal: controller.signal,
      });
    let r = await send();
    if (retryable(r.status)) {
      await new Promise((ok) => setTimeout(ok, RETRY_WAIT_MS));
      r = await send();
    }
    if (!r.ok) throw new Error(`오픈라우터 HTTP ${r.status}`);
    const data = (await r.json()) as { model?: string; choices?: { message?: { content?: unknown } }[] };
    console.info("[ai draft] 응답한 모델:", data.model);
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("오픈라우터 응답에 글이 없음");
    return parseDrafts(content);
  } finally {
    clearTimeout(timer);
  }
}
