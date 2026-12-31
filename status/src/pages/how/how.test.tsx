import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";

import { HowRoute } from "@/pages/how/how";

test("흐름 줄은 홈의 순서 띠와 같은 단계 이름에 역할을 붙여 적는다", (): void => {
  const html: string = renderToString(
    <MemoryRouter>
      <HowRoute />
    </MemoryRouter>,
  );

  expect(html).toContain("<li>시작 전 · 착수</li>");
  expect(html).toContain("<li>작업 · 일꾼</li>");
  expect(html).toContain("<li>병합 대기 · 사람 또는 자동</li>");
  expect(html).toContain("<li>닫힘</li>");
});
