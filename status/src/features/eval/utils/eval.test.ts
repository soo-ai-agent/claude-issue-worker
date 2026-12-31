import type { NewIssue } from "@/types/new-issue";
import { expect, test } from "vitest";

import { getDeltaSign, makeChangeText, makeDeltaText, makeFixIssue, makePercentText, makeValueText } from "./eval";
import { MetricUnit } from "@/features/eval/types/metric-unit";

test("점수와 변화를 %, %p 로 적는다", (): void => {
  expect(makePercentText(0.934)).toBe("93%");
  expect(makePercentText(null)).toBe("-");
  expect(makeChangeText(0.8, 0.9)).toBe("-10%p");
  expect(makeChangeText(0.9, 0.8)).toBe("+10%p");
  expect(makeChangeText(0.9, 0.9)).toBe("±0");
  expect(makeChangeText(0.9, undefined)).toBe("");
});

test("지표 값과 차이를 단위에 맞게 적고, 반올림해 0 이면 ±0 이다", (): void => {
  expect(makeValueText(0.8333, MetricUnit.PERCENT)).toBe("83.3%");
  expect(makeValueText(1, MetricUnit.PERCENT)).toBe("100%");
  expect(makeValueText(0.567, MetricUnit.SCORE)).toBe("57");
  expect(makeValueText(null, MetricUnit.SECONDS)).toBe("-");
  expect(makeDeltaText(1, 2 / 3, MetricUnit.PERCENT)).toBe("▲33.3%p");
  expect(makeDeltaText(0.5, 0.6, MetricUnit.SCORE)).toBe("▼10점");
  expect(makeDeltaText(28, 36, MetricUnit.SECONDS)).toBe("▼8초");
  expect(makeDeltaText(0.631, 0.632, MetricUnit.USD)).toBe("±0");
  expect(makeDeltaText(0.5, null, MetricUnit.PERCENT)).toBe("");
});

test("반올림해 ±0 인 차이는 오름도 내림도 아니다", (): void => {
  expect(getDeltaSign(0.853, 0.851, MetricUnit.SCORE)).toBe(0);
  expect(getDeltaSign(0.853, 0.851, MetricUnit.PERCENT)).toBe(1);
  expect(getDeltaSign(0.5, 0.6, MetricUnit.SCORE)).toBe(-1);
  expect(getDeltaSign(0.5, null, MetricUnit.SCORE)).toBe(0);
});

test("고치기 이슈는 스킬만 고치게 하고 실패 로그를 붙인다", (): void => {
  const issue: NewIssue = makeFixIssue("code-reviewer", "## detect-name (67%)");
  expect(issue.body).toContain(".claude/skills/code-reviewer/SKILL.md");
  expect(issue.body).toContain("사례와 채점 기준은 고치지 않아요");
  expect(issue.body).toContain("## 완료 기준\n\n- [ ] ");
  expect(issue.body.endsWith("## detect-name (67%)")).toBe(true);
  expect(makeFixIssue("x", "a".repeat(70000)).body.length).toBe(60000);
});
