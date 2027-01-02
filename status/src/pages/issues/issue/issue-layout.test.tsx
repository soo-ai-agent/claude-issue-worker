import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, test } from "vitest";

import { issueDetailOptions } from "@/lib/github/issue";
import { IssueLayout } from "@/pages/issues/issue/issue-layout";
import { IssueOverviewRoute } from "@/pages/issues/issue/overview";
import type { Comment } from "@/types/github";
import type { IssueDetail } from "@/types/shared";

const NOW: string = new Date().toISOString();

const FAILED_TEST_REPORT: string = [
  "## 🧪 Claude 테스트 — ❌ 실패 (1/3)",
  "## 쓴 테스트",
  "| 테스트 이름 | 하는 일 | 결과 |",
  "|---|---|---|",
  "| 음수 수량을 거부한다 | 수량에 -1 을 넣는다 | ❌ 실패 — 합계가 바뀌었어요 |",
  "| 0 도 거부한다 | 수량에 0 을 넣는다 | ❌ |",
].join("\n");

const STOP: string = "⚠️ 테스트가 3번 통과하지 못해 멈췄어요.";
const STOP_NOTE: string = "사람이 확인해야 할 일이 있어요.";

function renderIssue(labels: readonly string[], bodies: readonly string[]): string {
  const comments: Comment[] = bodies.map((body: string, index: number): Comment => {
    const time: string = `2026-01-01T0${index}:00:00Z`;
    return {
      id: index,
      body,
      created_at: time,
      updated_at: time,
      html_url: "",
      issue_url: "",
      isFromWriter: false,
      user: { login: "github-actions[bot]" },
    };
  });
  const detail: IssueDetail = {
    issue: {
      number: 7,
      title: "수량 확인",
      state: "open",
      created_at: NOW,
      updated_at: NOW,
      html_url: "https://example.invalid/issues/7",
      body: "",
      labels: labels.map((name: string) => ({ name })),
      milestone: null,
    },
    comments,
    issueEvents: [],
    pullRequest: null,
    pullRequestComments: [],
    pullRequestEvents: [],
    commits: [],
    runs: [],
  };
  const client: QueryClient = new QueryClient();
  client.setQueryData(issueDetailOptions(7).queryKey, detail);
  return renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={["/issues/7/overview"]}>
        <Routes>
          <Route path="/issues/:issueNumber" element={<IssueLayout />}>
            <Route path="overview" element={<IssueOverviewRoute />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

test("테스트 실패로 다시 고치는 이슈는 실패한 테스트의 이름을 「지금」 줄에 적는다", (): void => {
  const html: string = renderIssue(["claude", "claude-working"], [FAILED_TEST_REPORT]);
  expect(html).toContain("일꾼이 다시 고쳐요. 실패한 테스트: 음수 수량을 거부한다 외 1개.");

  const oldReport: string = renderIssue(["claude", "claude-working"], ["## 🧪 Claude 테스트 — ❌ 실패"]);
  expect(oldReport).toContain("일꾼이 다시 고쳐요.");
  expect(oldReport).not.toContain("실패한 테스트:");
});

test("claude 라벨이 없는 이슈에는 차례를 기다리라고 하지 않는다", (): void => {
  expect(renderIssue(["claude"], [])).toContain("차례가 오면");

  const withoutLabel: string = renderIssue([], []);
  expect(withoutLabel).not.toContain("차례가 오면");
  expect(withoutLabel).toContain("claude 라벨이 없어 자동화가 맡지 않아요.");
});

test("멈춘 뒤에 다시 착수했거나 새 결과가 나왔으면 멈췄다는 알림을 내지 않는다", (): void => {
  const working: string[] = ["claude", "claude-working"];
  expect(renderIssue(working, [STOP])).toContain(STOP_NOTE);
  expect(renderIssue(working, [STOP, "🤖 착수했어요"])).not.toContain(STOP_NOTE);
  expect(renderIssue(working, [STOP, "## 🧪 Claude 테스트 — ✅ 통과"])).not.toContain(STOP_NOTE);
  expect(renderIssue(working, ["🤖 착수했어요", STOP, "확인했어요"])).toContain(STOP_NOTE);
});
