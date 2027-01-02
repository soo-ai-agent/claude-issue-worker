import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";

import { CompareSummary } from "@/features/eval/components/compare-summary";
import { type CaseDiff, EvalSourceKind, type EvalSummary } from "@/features/eval/types";

const REGRESSED: CaseDiff = { evalCase: { name: "detect-bug" }, regressedCount: 2 } as CaseDiff;

function renderSummary(problems: string[] | null, diffs: CaseDiff[] = []): string {
  const candidate: EvalSummary = { sha: "a", model: "sonnet", judgeModel: "haiku", runs: 1, partial: false, problems, cases: [] as EvalSummary["cases"] } as EvalSummary;
  return renderToString(
    <MemoryRouter>
      <CompareSummary
        skill="code-reviewer"
        candidate={candidate}
        candidateSource={{ kind: EvalSourceKind.PULL, number: 7 }}
        candidateLabel="PR #7"
        baseline={candidate}
        baselineSource={{ kind: EvalSourceKind.LATEST }}
        baselineLabel="최신"
        canCompare
        diffs={diffs}
        casesTabTo={null}
      />
    </MemoryRouter>,
  );
}

test("엔진이 적은 판정을 보여 주고, 막았으면 까닭을 늘어놓는다", (): void => {
  const passed: string = renderSummary([]);
  expect(passed).toContain('data-tone="ok"');
  expect(passed).toContain("통과");

  const blocked: string = renderSummary(["전체 점수 60% 가 최소 70% 보다 낮아요"]);
  expect(blocked).toContain('data-tone="failed"');
  expect(blocked).toContain("막음");
  expect(blocked).toContain("<li>전체 점수 60% 가 최소 70% 보다 낮아요</li>");
});

test("판정을 적지 않던 때의 결과는 통과라고도 막음이라고도 하지 않는다", (): void => {
  const html: string = renderSummary(null);
  expect(html).toContain('data-tone="idle"');
  expect(html).toContain("판정 기록 없음");
});

test("고른 기준보다 떨어진 칸이 있어도 판정은 엔진의 것 그대로다", (): void => {
  const html: string = renderSummary([], [REGRESSED]);
  expect(html).toContain('data-tone="ok"');
  expect(html).toContain("칸 떨어졌어요");
});
