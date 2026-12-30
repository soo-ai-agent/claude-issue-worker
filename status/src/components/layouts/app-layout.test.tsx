import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppLayout } from "@/components/layouts/app-layout";
import { ThemeMode } from "@/lib/theme";
import { MenuFoldProvider } from "@/stores/menu-fold";

// ThemeProvider 는 브라우저의 어두운 화면 설정을 읽어 서버 그리기로는 그릴 수 없다
vi.mock("@/stores/theme", () => ({
  useTheme: () => ({ mode: ThemeMode.SYSTEM, setMode: () => {} }),
}));

function renderHtml(path: string, todoCount: number): string {
  const html = renderToString(
    <MenuFoldProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppLayout todoCount={todoCount} />
      </MemoryRouter>
    </MenuFoldProvider>,
  );
  return html.replace(/<!--.*?-->/g, "");
}

describe("AppLayout", () => {
  it("브라우저 탭 제목을 지금 주소의 메뉴 이름, 이슈 번호, 할 일 수로 만든다", () => {
    expect(renderHtml("/", 0)).toContain("<title>홈 · Claude 대시보드</title>");
    expect(renderHtml("/issues/flow", 0)).toContain("<title>이슈 · Claude 대시보드</title>");
    expect(renderHtml("/issues/12/overview", 0)).toContain(
      "<title>#12 · 이슈 · Claude 대시보드</title>",
    );
    expect(renderHtml("/issues/12/overview", 2)).toContain(
      "<title>(2) #12 · 이슈 · Claude 대시보드</title>",
    );
    // /issues/new 의 new 는 이슈 번호가 아니다
    expect(renderHtml("/issues/new", 0)).toContain("<title>이슈 · Claude 대시보드</title>");
    // 메뉴에 없는 화면(토큰)은 index.html 의 제목과 같다
    expect(renderHtml("/token", 0)).toContain("<title>Claude 대시보드</title>");
  });

  it("할 일이 있을 때만 「홈」 칸에 수를 그리고 화면 낭독기가 읽을 글을 붙인다", () => {
    const withTodos = renderHtml("/logs", 2);
    expect(withTodos).toContain('aria-hidden="true">2</span>');
    expect(withTodos).toContain('<span class="sr-only"> 할 일 2개</span>');
    expect(renderHtml("/logs", 0)).not.toContain("할 일");
  });
});
