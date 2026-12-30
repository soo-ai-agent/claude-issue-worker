import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, test, vi } from "vitest";

import { NEW_ISSUE_PATH, RECOMMEND_ISSUE_PATH } from "@/config/paths";
import { RECOMMEND_REQUEST } from "@/features/dashboard/utils/issue-draft";
import { NewIssueRoute } from "@/pages/issues/new";

function renderHtml(path: string): string {
  return renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <NewIssueRoute />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

// 홈의 「Claude 에게 추천받기」 링크가 이 주소로 온다. 주소 상수와 받는 쪽이 어긋나면 여기서 실패한다
test("추천 주소로 열면 입력 칸에 요청 글이 들어 있고, 그냥 열면 비어 있다", () => {
  expect(renderHtml(RECOMMEND_ISSUE_PATH)).toContain(`${RECOMMEND_REQUEST}</textarea>`);
  expect(renderHtml(NEW_ISSUE_PATH)).not.toContain(`${RECOMMEND_REQUEST}</textarea>`);
});

test("쓰던 글이 있으면 추천 주소는 요청 글을 그 위에 얹고, 이미 얹었으면 또 얹지 않는다", () => {
  const savedDraft = { message: "비밀번호 보기 버튼", title: "", body: "", runId: 0 };
  const storage = { getItem: () => JSON.stringify(savedDraft) };
  vi.stubGlobal("window", { localStorage: storage });
  expect(renderHtml(RECOMMEND_ISSUE_PATH)).toContain(
    `${RECOMMEND_REQUEST}\n비밀번호 보기 버튼</textarea>`,
  );

  savedDraft.message = `${RECOMMEND_REQUEST}\n비밀번호 보기 버튼`;
  expect(renderHtml(RECOMMEND_ISSUE_PATH)).toContain(
    `>${RECOMMEND_REQUEST}\n비밀번호 보기 버튼</textarea>`,
  );
  // 요청 글이 들어 있으면 추천 칩은 할 일이 없어 그리지 않는다
  expect(renderHtml(RECOMMEND_ISSUE_PATH)).not.toContain("추천받기</button>");
  vi.unstubAllGlobals();
  expect(renderHtml(NEW_ISSUE_PATH)).toContain("추천받기</button>");
});
