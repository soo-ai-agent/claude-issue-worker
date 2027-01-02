import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, test, vi } from "vitest";

import { evalHistoryOptions, evalResultOptions } from "@/features/eval/api/eval";
import { type EvalPoint, type EvalResult, EvalSourceKind, KpiKey, Verdict } from "@/features/eval/types";

const OLD_RESULT = {
  sha: "50bbf2f",
  at: "2026-12-19T00:00:00Z",
  model: "sonnet",
  judgeModel: "haiku",
  runs: 1,
  costUsd: 0.6,
  overall: 0.5,
  criteria: { detect: 1, fp: 0, style: 1 },
};

function stubFile(answer: () => Response): void {
  vi.stubGlobal("fetch", (): Promise<Response> => Promise.resolve(answer()));
}

afterEach((): void => {
  vi.unstubAllGlobals();
});

test("나중에 생긴 필드가 없는 옛 결과도 읽는다", async (): Promise<void> => {
  const oldCase = { name: "detect-bug", criteria: { detect: 1 }, failures: [{ grader: "detect-bug" }] };
  stubFile((): Response => Response.json({ ...OLD_RESULT, cases: [oldCase] }));
  const result: EvalResult | null = await new QueryClient().fetchQuery(evalResultOptions("code-reviewer", { kind: EvalSourceKind.LATEST }));
  expect(result).toMatchObject({
    label: "50bbf2f",
    summary: {
      criteria: { detect: 1, fp: 0 },
      metrics: { criterionScore: 0.5, costUsd: 0.6 },
      isPartial: false,
      margin: 0.1,
      verdict: Verdict.UNKNOWN,
      problems: [],
      cases: [{ name: "detect-bug", tags: [], graders: [], output: "", isAllPassed: false, hasFailure: true }],
    },
  });
});

test("잴 것이 없어 null 로 남은 지표는 담지 않고, 0 은 담는다", async (): Promise<void> => {
  stubFile((): Response => Response.json([{ ...OLD_RESULT, judgeRepro: null, allGatesPass: 0 }]));
  const [point]: EvalPoint[] = await new QueryClient().fetchQuery(evalHistoryOptions("code-reviewer"));
  expect(Object.keys(point.metrics)).not.toContain(KpiKey.JUDGE_REPRO);
  expect(point.metrics.allGatesPass).toBe(0);
});

test("결과 파일이 없으면 기록은 비고 결과는 없다", async (): Promise<void> => {
  stubFile((): Response => new Response("", { status: 404 }));
  expect(await new QueryClient().fetchQuery(evalHistoryOptions("code-reviewer"))).toEqual([]);
  expect(await new QueryClient().fetchQuery(evalResultOptions("code-reviewer", { kind: EvalSourceKind.LATEST }))).toBeNull();
});
