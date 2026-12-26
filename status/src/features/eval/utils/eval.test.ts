import { expect, test } from "vitest";

import { MetricUnit } from "@/features/eval/types/metric-unit";

import { changeText, deltaText, fixIssueOf, percentText, valueText } from "./eval";

test("점수와 변화를 %, %p 로 적는다", () => {
  expect(percentText(0.934)).toBe("93%");
  expect(percentText(null)).toBe("-");
  expect(changeText(0.8, 0.9)).toBe("-10%p");
  expect(changeText(0.9, 0.8)).toBe("+10%p");
  expect(changeText(0.9, 0.9)).toBe("±0");
  expect(changeText(0.9, undefined)).toBe("");
});

test("지표 값과 차이를 단위에 맞게 적고, 반올림해 0 이면 ±0 이다", () => {
  expect(valueText(0.8333, MetricUnit.PERCENT)).toBe("83.3%");
  expect(valueText(1, MetricUnit.PERCENT)).toBe("100%");
  expect(valueText(0.567, MetricUnit.SCORE)).toBe("57");
  expect(valueText(null, MetricUnit.SECONDS)).toBe("-");
  expect(deltaText(1, 2 / 3, MetricUnit.PERCENT)).toBe("▲33.3%p");
  expect(deltaText(0.5, 0.6, MetricUnit.SCORE)).toBe("▼10점");
  expect(deltaText(28, 36, MetricUnit.SECONDS)).toBe("▼8초");
  expect(deltaText(0.631, 0.632, MetricUnit.USD)).toBe("±0");
  expect(deltaText(0.5, null, MetricUnit.PERCENT)).toBe("");
});

test("고치기 이슈는 스킬만 고치게 하고 실패 로그를 붙인다", () => {
  const issue: { title: string; body: string } = fixIssueOf("code-reviewer", "## detect-name (67%)");
  expect(issue.body).toContain(".claude/skills/code-reviewer/SKILL.md");
  expect(issue.body).toContain("사례와 채점 기준은 고치지 않아요");
  expect(issue.body).toContain("## 완료 기준\n\n- [ ] ");
  expect(issue.body.endsWith("## detect-name (67%)")).toBe(true);
  expect(fixIssueOf("x", "a".repeat(70000)).body.length).toBe(60000);
});
