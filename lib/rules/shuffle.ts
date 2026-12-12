/** 0..n-1 사이의 고른 난수(crypto 사용). */
function cryptoRand(n: number): number {
  const limit = Math.floor(0x1_0000_0000 / n) * n; // 치우침을 없애려고 남는 범위는 버린다
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % n;
}

/** 피셔–예이츠 섞기. 입력은 바꾸지 않는다. */
export function shuffle<T>(xs: readonly T[], rand: (n: number) => number = cryptoRand): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type AttemptItem = { question_id: string; position: number; choice_order: number[] };

/** 응시마다 문항 순서와 문항별 선택지 순서를 만든다. */
export function makeAttemptItems(questionIds: string[], rand?: (n: number) => number): AttemptItem[] {
  return shuffle(questionIds, rand).map((question_id, i) => ({
    question_id,
    position: i + 1,
    choice_order: shuffle([1, 2, 3, 4], rand),
  }));
}
