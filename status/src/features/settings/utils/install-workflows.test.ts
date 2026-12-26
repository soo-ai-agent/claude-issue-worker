import { describe, expect, it } from "vitest";

import type { Workflow } from "@/types/github/workflow";

import { countUnready, type WorkflowCheck, workflowChecksOf, WorkflowState } from "./install-workflows";

function workflowOf(file: string, state: string): Workflow {
  return { id: 1, name: file, path: `.github/workflows/${file}`, state: state } as Workflow;
}

describe("workflowChecksOf", () => {
  it("없는 것, 꺼진 것, 켜진 것을 가르고 꼭 필요한 것만 센다", () => {
    const checks: WorkflowCheck[] = workflowChecksOf([
      workflowOf("claude-dispatch.yml", "active"),
      workflowOf("claude-work.yml", "disabled_manually"),
      workflowOf("claude-test.yml", "disabled_manually"),
    ]);
    expect(checks.slice(0, 4).map((check: WorkflowCheck): WorkflowState => check.state))
      .toEqual([WorkflowState.ON, WorkflowState.OFF, WorkflowState.MISSING, WorkflowState.OFF]);
    expect(countUnready(checks)).toBe(2);
  });
});
