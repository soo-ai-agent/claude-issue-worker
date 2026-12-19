import { expect, test } from "vitest";

import { changeText, fixIssueOf, percentText } from "./eval";

test("점수와 변화를 %, %p 로 적는다", () => {
  expect(percentText(0.934)).toBe("93%");
  expect(percentText(null)).toBe("-");
  expect(changeText(0.8, 0.9)).toBe("-10%p");
  expect(changeText(0.9, 0.8)).toBe("+10%p");
  expect(changeText(0.9, 0.9)).toBe("±0");
  expect(changeText(0.9, undefined)).toBe("");
});

test("고치기 이슈는 스킬만 고치게 하고 실패 로그를 붙인다", () => {
  const issue: { title: string; body: string } = fixIssueOf("code-reviewer", "## detect-name (67%)");
  expect(issue.body).toContain(".claude/skills/code-reviewer/SKILL.md");
  expect(issue.body).toContain("사례와 채점 기준은 고치지 않아요");
  expect(issue.body.endsWith("## detect-name (67%)")).toBe(true);
  expect(fixIssueOf("x", "a".repeat(70000)).body.length).toBe(60000);
});
