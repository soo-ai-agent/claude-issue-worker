import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";

import { boardOptions } from "./board";

let token = "";

vi.mock("@/lib/token", () => ({ loadToken: () => token }));

afterEach(() => {
  vi.unstubAllGlobals();
  token = "";
});

function answerEmpty(url: string): Promise<Response> {
  const body = url.includes("/actions/workflows/") ? '{"workflow_runs":[]}' : "[]";
  return Promise.resolve(new Response(body));
}

test("토큰이 없으면 보드를 읽지 않고, 토큰을 넣은 뒤 조회를 비우면 바로 읽는다", async () => {
  const fakeFetch = vi.fn(answerEmpty);
  vi.stubGlobal("fetch", fakeFetch);
  const client = new QueryClient();
  const observer = new QueryObserver(client, boardOptions());
  const stopWatching = observer.subscribe(() => {});

  expect(fakeFetch).not.toHaveBeenCalled();

  token = "ghp_token";
  await client.resetQueries();

  expect(fakeFetch).toHaveBeenCalled();
  expect(observer.getCurrentResult().data?.issues).toEqual([]);
  stopWatching();
});
