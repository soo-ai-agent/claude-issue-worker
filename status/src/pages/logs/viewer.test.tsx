import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { RoleKey } from "@/config/engine";
import { logFilesOptions } from "@/lib/github/logs";
import { LogViewerRoute } from "@/pages/logs/viewer";

interface Entry {
  search: string;
  state?: { listSearch: string };
}

// 로그 화면에 들어온 주소와 state 로 화면을 그린다
function renderHtml(entry: Entry): string {
  const client = new QueryClient();
  client.setQueryData(logFilesOptions().queryKey, {
    files: [{ role: RoleKey.WORK, runId: 7, attempt: 1, hasJsonl: true, logBytes: 10 }],
    isCut: false,
  });
  return renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: "/logs/work/7-1", ...entry }]}>
        <Routes>
          <Route path="/logs/:role/:run" element={<LogViewerRoute />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("LogViewerRoute", () => {
  it("이슈로 거른 목록에서 왔으면 탭을 바꾼 뒤에도 ← 가 그 목록으로 돌아간다", () => {
    const fromList = renderHtml({ search: "", state: { listSearch: "?target=issue%2317" } });
    expect(fromList).toContain('aria-label="로그 목록으로" href="/logs?target=issue%2317"');
    // 탭 링크는 state 를 싣지 못하므로 돌아갈 조건을 주소에 적는다
    expect(fromList).toContain("?back=%3Ftarget%3Dissue%252317&amp;view=claude");

    const afterTab = renderHtml({ search: "?view=claude&back=%3Ftarget%3Dissue%252317" });
    expect(afterTab).toContain('aria-label="로그 목록으로" href="/logs?target=issue%2317"');
    expect(afterTab).toContain('href="/logs/work/7-1?back=%3Ftarget%3Dissue%252317"');
  });

  it("목록에서 오지 않았으면 그 역할의 목록으로 돌아간다", () => {
    const direct = renderHtml({ search: "" });
    expect(direct).toContain('aria-label="로그 목록으로" href="/logs?role=work"');
    expect(direct).toContain('href="/logs/work/7-1?view=claude"');
  });
});
