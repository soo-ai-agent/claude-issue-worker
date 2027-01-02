import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PrPicker } from "@/features/tests/components/pr-picker";
import type { PrChoice } from "@/features/tests/hooks/use-picked-pr";

function renderHtml(choice: PrChoice): string {
  const html: string = renderToString(<PrPicker prs={[12, 10]} choice={choice} findIssueOfPull={(pr: number): number | null => (pr === 12 ? 9 : null)} onPick={(): void => {}} />);
  return html.replace(/<!--.*?-->/g, "");
}

describe("PrPicker", (): void => {
  it("PR 번호 옆에 그 PR 을 낳은 이슈 번호를 적고, 모르면 PR 번호만 적는다", (): void => {
    const html: string = renderHtml({ kind: "picked", pr: 12 });
    expect(html).toContain(">#12 · 이슈 #9</option>");
    expect(html).toContain(">#10</option>");
    expect(html).not.toContain("고르기");
  });

  it("고른 PR 이 없으면 다른 PR 을 고른 것처럼 보이지 않게 「고르기」를 보인다", (): void => {
    expect(renderHtml({ kind: "missing", pr: 8 })).toContain(">고르기</option>");
  });
});
