import type { Board } from "@/types/shared";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, test, vi, type Mock } from "vitest";

import { boardOptions, getBoard } from "./board";

let token: string = "";

vi.mock("@/lib/token", () => ({ loadToken: (): string => token }));

afterEach((): void => {
  vi.unstubAllGlobals();
  token = "";
});

function answerEmpty(url: string): Promise<Response> {
  const body: '{"workflow_runs":[]}' | "[]" = url.includes("/actions/workflows/") ? '{"workflow_runs":[]}' : "[]";
  return Promise.resolve(new Response(body));
}

test("토큰이 없으면 보드를 읽지 않고, 토큰을 넣은 뒤 조회를 비우면 바로 읽는다", async (): Promise<void> => {
  const fakeFetch: Mock<(url: string) => Promise<Response>> = vi.fn(answerEmpty);
  vi.stubGlobal("fetch", fakeFetch);
  const client: QueryClient = new QueryClient();
  const observer: QueryObserver<Board, Error, Board, Board, readonly ["board"]> = new QueryObserver(client, boardOptions());
  const stopWatching: () => void = observer.subscribe((): void => {});

  expect(fakeFetch).not.toHaveBeenCalled();

  token = "ghp_token";
  await client.resetQueries();

  expect(fakeFetch).toHaveBeenCalled();
  expect(observer.getCurrentResult().data?.issues).toEqual([]);
  stopWatching();
});

test("코멘트가 100개를 넘는 이슈도 마지막 질문 뒤의 답을 찾는다", async (): Promise<void> => {
  const issue = { number: 1, state: "open", labels: [{ name: "claude" }, { name: "claude-sent" }], body: null, milestone: null };
  const oldComments = Array(100).fill({ body: "🤖", author_association: "NONE", user: { login: "github-actions[bot]" } });
  const newComments = [
    { body: "❓ 무엇을 쓸까요?", author_association: "NONE", user: { login: "github-actions[bot]" } },
    { body: "A 로 해 주세요", author_association: "OWNER", user: { login: "soo" } },
  ];
  vi.stubGlobal("fetch", (url: string): Promise<Response> => {
    if (url.includes("/issues?labels=claude&state=open")) {
      return Promise.resolve(Response.json([issue]));
    }
    if (url.includes("/issues/1/comments")) {
      return Promise.resolve(Response.json(url.includes("page=2") ? newComments : oldComments));
    }
    if (url.includes("/collaborators")) {
      return Promise.resolve(Response.json([{ login: "soo", permissions: { push: true } }]));
    }
    return answerEmpty(url);
  });

  expect((await getBoard()).repliedIssueNumbers).toEqual([1]);
});
