import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";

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

// 홈의 「Claude 에게 추천받기」 링크가 이 주소로 온다. 주소 상수와 받는 쪽이 어긋나면 여기서 실패한다
test("추천 주소로 열면 입력 칸에 요청 글이 들어 있고, 그냥 열면 비어 있다", () => {
  expect(renderHtml(RECOMMEND_ISSUE_PATH)).toContain(`${RECOMMEND_REQUEST}</textarea>`);
  expect(renderHtml(NEW_ISSUE_PATH)).not.toContain(`${RECOMMEND_REQUEST}</textarea>`);
});
