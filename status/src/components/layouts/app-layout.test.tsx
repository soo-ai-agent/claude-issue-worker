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
  it("할 일이 있을 때만 「홈」 칸에 수를 그리고 화면 낭독기가 읽을 글을 붙인다", () => {
    const withTodos = renderHtml("/logs", 2);
    expect(withTodos).toContain('aria-hidden="true">2</span>');
    expect(withTodos).toContain('<span class="sr-only"> 할 일 2개</span>');
    expect(renderHtml("/logs", 0)).not.toContain("할 일");
  });
});
