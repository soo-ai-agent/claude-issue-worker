import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { RoleKey } from "@/config/engine";
import { logFilesOptions } from "@/lib/github/logs";
import { LogViewerRoute } from "@/pages/logs/viewer";

// 로그 화면에 들어온 주소의 조건으로 화면을 그린다
function renderHtml(search: string): string {
  const client = new QueryClient();
  client.setQueryData(logFilesOptions().queryKey, {
    files: [{ role: RoleKey.WORK, runId: 7, attempt: 1, hasJsonl: true, logBytes: 10 }],
    isCut: false,
  });
  return renderToString(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[{ pathname: "/logs/work/7-1", search }]}>
        <Routes>
          <Route path="/logs/:role/:run" element={<LogViewerRoute />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("LogViewerRoute", () => {
  it("이슈로 거른 목록에서 왔으면 탭을 바꾼 뒤에도 ← 가 그 목록으로 돌아간다", () => {
    const fromList = renderHtml("?back=%3Ftarget%3Dissue%252317");
    expect(fromList).toContain('aria-label="로그 목록으로" href="/logs?target=issue%2317"');
    expect(fromList).toContain("?back=%3Ftarget%3Dissue%252317&amp;view=claude");

    const afterTab = renderHtml("?view=claude&back=%3Ftarget%3Dissue%252317");
    expect(afterTab).toContain('aria-label="로그 목록으로" href="/logs?target=issue%2317"');
    expect(afterTab).toContain('href="/logs/work/7-1?back=%3Ftarget%3Dissue%252317"');
  });

  it("거르지 않은 목록에서 왔으면 거르지 않은 목록으로 돌아간다", () => {
    const fromAll = renderHtml("?back=");
    expect(fromAll).toContain('aria-label="로그 목록으로" href="/logs"');
  });

  it("목록에서 오지 않았으면 그 역할의 목록으로 돌아간다", () => {
    const direct = renderHtml("");
    expect(direct).toContain('aria-label="로그 목록으로" href="/logs?role=work"');
    expect(direct).toContain('href="/logs/work/7-1?view=claude"');
  });
});
