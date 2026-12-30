import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";

import { boardOptions } from "./board";

let token = "";

vi.mock("@/lib/token", () => ({ loadToken: () => token }));

afterEach(() => {
  vi.unstubAllGlobals();
  token = "";
});

// 이슈, PR, 실행이 하나도 없는 저장소의 답
function answerEmpty(url: string): Promise<Response> {
  const body = url.includes("/actions/workflows/") ? '{"workflow_runs":[]}' : "[]";
  return Promise.resolve(new Response(body));
}

test("토큰이 없으면 보드를 읽지 않고, 토큰을 넣은 뒤 조회를 비우면 바로 읽는다", async () => {
  const fakeFetch = vi.fn(answerEmpty);
  vi.stubGlobal("fetch", fakeFetch);
  const client = new QueryClient();
  // 맨 바깥 틀처럼, 토큰이 없을 때부터 보드를 보고 있는 화면
  const observer = new QueryObserver(client, boardOptions());
  const stopWatching = observer.subscribe(() => {});

  expect(fakeFetch).not.toHaveBeenCalled();

  // 토큰 화면은 토큰을 저장한 뒤 조회를 모두 비운다
  token = "ghp_token";
  await client.resetQueries();

  expect(fakeFetch).toHaveBeenCalled();
  expect(observer.getCurrentResult().data?.issues).toEqual([]);
  stopWatching();
});
