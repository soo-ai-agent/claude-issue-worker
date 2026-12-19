import { describe, expect, it } from "vitest";

import { plainActivityLine } from "@/features/dashboard/utils/activity-line";

describe("plainActivityLine", () => {
  it("💬 줄이 아니면 그대로 둔다", () => {
    expect(plainActivityLine("✅ `npm test` 통과")).toBe("✅ `npm test` 통과");
  });

  it("머리의 마크다운 표시를 지운다", () => {
    expect(plainActivityLine("💬 ## 계획")).toBe("💬 계획");
    expect(plainActivityLine("💬 - 첫 항목")).toBe("💬 첫 항목");
    expect(plainActivityLine("💬 1. 첫 단계")).toBe("💬 첫 단계");
  });

  it("가운데의 제목·목록 표시를 ' · ' 로 바꾼다", () => {
    expect(plainActivityLine("💬 끝났어요 ## 바꾼 것 - 화면 * 테스트를 했어요 1. 정리"))
      .toBe("💬 끝났어요 · 바꾼 것 · 화면 · 테스트를 했어요 · 정리");
  });

  it("숫자 사이의 빼기와 문장 가운데의 '숫자.' 는 지우지 않는다", () => {
    expect(plainActivityLine("💬 3 - 1 은 2 이고 버전 2. 다음 판")).toBe("💬 3 - 1 은 2 이고 버전 2. 다음 판");
  });

  it("굵게와 백틱은 글만 남긴다", () => {
    expect(plainActivityLine("💬 **중요**: `npm test` 를 돌렸어요")).toBe("💬 중요: npm test 를 돌렸어요");
  });

  it("뺄셈이나 곱셈처럼 붙어 있는 기호는 그대로 둔다", () => {
    expect(plainActivityLine("💬 a-b 와 2*3")).toBe("💬 a-b 와 2*3");
  });
});
