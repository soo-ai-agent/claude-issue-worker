import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";

import { boardOptions, getBoard } from "./board";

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

test("코멘트가 100개를 넘는 이슈도 마지막 질문 뒤의 답을 찾는다", async () => {
  const issue = { number: 1, state: "open", labels: [{ name: "claude" }, { name: "claude-sent" }] };
  const oldComments = Array(100).fill({ body: "🤖", author_association: "NONE" });
  const newComments = [
    { body: "❓ 무엇을 쓸까요?", author_association: "NONE" },
    { body: "A 로 해 주세요", author_association: "OWNER" },
  ];
  vi.stubGlobal("fetch", (url: string) => {
    if (url.includes("/issues?labels=claude&state=open")) {
      return Promise.resolve(Response.json([issue]));
    }
    if (url.includes("/issues/1/comments")) {
      return Promise.resolve(Response.json(url.includes("page=2") ? newComments : oldComments));
    }
    return answerEmpty(url);
  });

  expect((await getBoard()).repliedIssueNumbers).toEqual([1]);
});
