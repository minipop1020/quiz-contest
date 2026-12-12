import { describe, expect, it, vi } from "vitest";
import { fromDbError, res } from "./result";

describe("res", () => {
  it("kind와 message를 묶는다", () => {
    expect(res("완료", "저장했습니다")).toEqual({ kind: "완료", message: "저장했습니다" });
  });
});

describe("fromDbError", () => {
  it("트리거의 QZ_BLOCKED는 막힘이고, 접두어 뒤의 이유를 보여 준다", () => {
    expect(fromDbError({ code: "P0001", message: "QZ_BLOCKED: 시작한 대회는 바꿀 수 없습니다" })).toEqual({
      kind: "막힘",
      message: "시작한 대회는 바꿀 수 없습니다",
    });
  });

  it("유일 제약·외래 키·check 위반은 막힘", () => {
    for (const code of ["23505", "23503", "23514"]) {
      expect(fromDbError({ code, message: 'duplicate key value violates unique constraint "qz_x"' }).kind).toBe("막힘");
    }
  });

  it("막힘 안내에 SQL이나 테이블 이름을 넣지 않는다", () => {
    const r = fromDbError({ code: "23505", message: 'duplicate key value violates unique constraint "qz_attempts_contest_id_player_id_key"' });
    expect(r.message).not.toMatch(/qz_|constraint|duplicate/);
  });

  it("그 밖의 오류는 오류이고 내부 내용을 숨긴다", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = fromDbError(new Error('relation "qz_secret" does not exist'));
    expect(r).toEqual({ kind: "오류", message: "처리하지 못했습니다" });
    spy.mockRestore();
  });
});
