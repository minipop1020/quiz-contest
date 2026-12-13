const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 주소나 폼으로 받은 ID가 UUID 형식인지. 아니면 DB에 보내지 않는다(H20). */
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID.test(v);
}
