export const TIME_LIMIT_MS = 300_000; // 응시 제한 시간 5분
export const START_GRACE_MS = 60_000; // 시작 시각은 지금보다 60초 이내 과거까지 받음(D3)
export const MIN_DURATION_MS = 360_000; // 대회 길이 6분 이상
export const MAX_DURATION_MS = 86_400_000; // 대회 길이 24시간 이하
export const REVEAL_DELAY_MS = 300_000; // 종료 5분 뒤 정답 공개

const LOCAL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;
const ZONED = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

/** 시각 칸의 값을 읽는다. 시간대가 없으면 한국 시각(+09:00)으로 본다. 형식이 틀리면 null. */
export function parseKstInput(s: string): Date | null {
  let iso: string;
  if (LOCAL.test(s)) iso = s + "+09:00";
  else if (ZONED.test(s)) iso = s;
  else return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}
