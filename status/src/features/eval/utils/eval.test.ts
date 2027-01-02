import type { NewIssue } from "@/types/shared";
import { expect, test } from "vitest";

import { makeDelta, makeFixIssue, makePercentText, makePointDelta, makeValueText } from "./eval";
import { MetricUnit } from "@/features/eval/types";

test("점수와 변화를 %, %p 로 적는다", (): void => {
  expect(makePercentText(0.934)).toBe("93%");
  expect(makePointDelta({ candidate: 0.8, baseline: 0.9 })).toEqual({ sign: -1, text: "-10%p" });
  expect(makePointDelta({ candidate: 0.9, baseline: 0.8 })).toEqual({ sign: 1, text: "+10%p" });
  expect(makePointDelta({ candidate: 0.9, baseline: 0.9 })).toEqual({ sign: 0, text: "±0" });
  expect(makePointDelta({ candidate: 0.9 })).toEqual({ sign: 0, text: "" });
});

test("지표 값과 차이를 단위에 맞게 적고, 반올림해 0 이면 ±0 이다", (): void => {
  expect(makeValueText(0.8333, MetricUnit.PERCENT)).toBe("83.3%");
  expect(makeValueText(1, MetricUnit.PERCENT)).toBe("100%");
  expect(makeValueText(0.567, MetricUnit.SCORE)).toBe("57");
  expect(makeValueText(undefined, MetricUnit.SECONDS)).toBe("-");
  expect(makeDelta({ candidate: 1, baseline: 2 / 3 }, MetricUnit.PERCENT).text).toBe("▲33.3%p");
  expect(makeDelta({ candidate: 0.5, baseline: 0.6 }, MetricUnit.SCORE).text).toBe("▼10점");
  expect(makeDelta({ candidate: 28, baseline: 36 }, MetricUnit.SECONDS).text).toBe("▼8초");
  expect(makeDelta({ candidate: 0.631, baseline: 0.632 }, MetricUnit.USD).text).toBe("±0");
  expect(makeDelta({ candidate: 0.5 }, MetricUnit.PERCENT).text).toBe("");
});

test("반올림해 ±0 인 차이는 오름도 내림도 아니다", (): void => {
  expect(makeDelta({ candidate: 0.853, baseline: 0.851 }, MetricUnit.SCORE).sign).toBe(0);
  expect(makeDelta({ candidate: 0.853, baseline: 0.851 }, MetricUnit.PERCENT).sign).toBe(1);
  expect(makeDelta({ candidate: 0.5, baseline: 0.6 }, MetricUnit.SCORE).sign).toBe(-1);
  expect(makeDelta({ candidate: 0.5 }, MetricUnit.SCORE).sign).toBe(0);
});

test("고치기 이슈는 스킬만 고치게 하고 실패 로그를 붙인다", (): void => {
  const issue: NewIssue = makeFixIssue("code-reviewer", "## detect-name (67%)");
  expect(issue.body).toContain(".claude/skills/code-reviewer/SKILL.md");
  expect(issue.body).toContain("사례와 채점 기준은 고치지 않아요");
  expect(issue.body).toContain("## 완료 기준\n\n- [ ] ");
  expect(issue.body.endsWith("## detect-name (67%)")).toBe(true);
  expect(makeFixIssue("x", "a".repeat(70000)).body.length).toBe(60000);
});
