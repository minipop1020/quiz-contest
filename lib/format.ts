const KST = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 화면에 보일 한국 시각. 예: 2026. 12. 15. 09:30 */
export function fmtKst(d: Date | string): string {
  return KST.format(typeof d === "string" ? new Date(d) : d);
}
