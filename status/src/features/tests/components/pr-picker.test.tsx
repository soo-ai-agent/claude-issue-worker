import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PrPicker } from "@/features/tests/components/pr-picker";

const OPTIONS = [
  { pr: 12, issue: 9 },
  { pr: 10, issue: null },
];

function renderHtml(picked: number | null): string {
  const html: string = renderToString(<PrPicker options={OPTIONS} picked={picked} onPick={(): void => {}} />);
  return html.replace(/<!--.*?-->/g, "");
}

describe("PrPicker", (): void => {
  it("PR 번호 옆에 그 PR 을 낳은 이슈 번호를 적고, 모르면 PR 번호만 적는다", (): void => {
    const html: string = renderHtml(12);
    expect(html).toContain(">#12 · 이슈 #9</option>");
    expect(html).toContain(">#10</option>");
    expect(html).not.toContain("고르기");
  });

  it("고른 PR 이 없으면 다른 PR 을 고른 것처럼 보이지 않게 「고르기」를 보인다", (): void => {
    expect(renderHtml(null)).toContain(">고르기</option>");
  });
});
