import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { requestDrafts } = await import("./openrouter");

const okBody = {
  choices: [
    {
      message: {
        content: JSON.stringify({
          questions: [{ body: "문항", choices: ["a", "b", "c", "d"], correct: 1, criterion: "", evidence: "근거" }],
        }),
      },
    },
  ],
};
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe("requestDrafts", () => {
  beforeEach(() => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("OPENROUTER_MODEL", "test/model:free");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("429가 오면 한 번 다시 시도해서 성공하면 초안을 돌려준다", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(reply(429)).mockResolvedValueOnce(reply(200, okBody));
    vi.stubGlobal("fetch", fetchMock);
    const drafts = await requestDrafts("자료");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(drafts).toHaveLength(1);
  });

  it("다시 시도해도 실패하면 throw하고, 세 번 이상 부르지 않는다", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(503));
    vi.stubGlobal("fetch", fetchMock);
    await expect(requestDrafts("자료")).rejects.toThrow("HTTP 503");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("401 같은 오류는 다시 시도하지 않는다", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(401));
    vi.stubGlobal("fetch", fetchMock);
    await expect(requestDrafts("자료")).rejects.toThrow("HTTP 401");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("키가 없으면 부르지 않고 throw", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(requestDrafts("자료")).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("requestDrafts 모델 목록", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const sentBody = (fetchMock: ReturnType<typeof vi.fn>) => JSON.parse(fetchMock.mock.calls[0][1].body as string);

  it("모델이 하나면 model로 보낸다", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("OPENROUTER_MODEL", "a/one:free");
    const fetchMock = vi.fn().mockResolvedValue(reply(200, okBody));
    vi.stubGlobal("fetch", fetchMock);
    await requestDrafts("자료");
    const body = sentBody(fetchMock);
    expect(body.model).toBe("a/one:free");
    expect(body.models).toBeUndefined();
  });

  it("쉼표로 여러 개면 models 목록으로 보낸다(앞 모델이 막히면 오픈라우터가 다음 모델로 넘김)", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("OPENROUTER_MODEL", " a/one:free , b/two:free ,");
    const fetchMock = vi.fn().mockResolvedValue(reply(200, okBody));
    vi.stubGlobal("fetch", fetchMock);
    await requestDrafts("자료");
    const body = sentBody(fetchMock);
    expect(body.models).toEqual(["a/one:free", "b/two:free"]);
    expect(body.model).toBeUndefined();
  });

  it("쉼표만 있으면 모델이 없는 것으로 보고 부르지 않는다", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "test-key");
    vi.stubEnv("OPENROUTER_MODEL", " , ");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(requestDrafts("자료")).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
