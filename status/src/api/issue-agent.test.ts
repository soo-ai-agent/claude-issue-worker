import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";

import { anthropicErrorMessage } from "./issue-agent";

function apiError(status: number, message: string): Error {
  return Anthropic.APIError.generate(status, { error: { type: "x", message: message } }, message, new Headers());
}

describe("anthropicErrorMessage", () => {
  it("키가 틀리면 다시 넣으라고 한다", () => {
    expect(anthropicErrorMessage(apiError(401, "invalid x-api-key"))).toContain("API 키가 맞지 않아요");
  });

  it("조직이 브라우저 호출을 막은 401 은 키 탓으로 말하지 않는다", () => {
    const text: string = anthropicErrorMessage(apiError(401, "CORS requests are not allowed for this Organization because of its settings."));
    expect(text).toContain("브라우저에서 부르는 것을 막아");
    expect(text).not.toContain("API 키가 맞지 않아요");
  });

  it("그 밖의 거절은 상태와 원래 이유를 보인다", () => {
    const text: string = anthropicErrorMessage(apiError(400, "Your credit balance is too low"));
    expect(text).toContain("400");
    expect(text).toContain("credit balance");
  });

  it("연결 실패는 네트워크를 보라고 한다", () => {
    expect(anthropicErrorMessage(new Anthropic.APIConnectionError({ message: "fail" }))).toContain("닿지 못했어요");
  });
});
