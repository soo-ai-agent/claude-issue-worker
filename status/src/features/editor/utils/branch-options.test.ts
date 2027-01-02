import { expect, it } from "vitest";

import { makeBranchOptions, type BranchOption } from "@/features/editor/utils/branch-options";
import type { Issue } from "@/types/github";

const ISSUES: Issue[] = [
  { number: 3, title: "열린 일", state: "open" },
  { number: 2, title: "닫힌 일", state: "closed" },
] as Issue[];
const labels = (current: string): string[] => makeBranchOptions(ISSUES, current).map((option: BranchOption): string => option.label);

it("열린 이슈만 고르게 하고, 보고 있는 닫힌 이슈는 맨 앞에 넣는다", (): void => {
  expect(labels("main")).toEqual(["이슈 #3 작업 중인 코드 — 열린 일"]);
  expect(labels("claude/issue-3")).toEqual(["이슈 #3 작업 중인 코드 — 열린 일"]);
  expect(labels("claude/issue-2")).toEqual(["이슈 #2 의 코드 — 닫힌 일", "이슈 #3 작업 중인 코드 — 열린 일"]);
  expect(labels("claude/issue-9")).toEqual(["이슈 #9 의 코드", "이슈 #3 작업 중인 코드 — 열린 일"]);
});
