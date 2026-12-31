import type { WorkflowCheck } from "@/features/settings/utils/install-workflows";
import { describe, expect, it } from "vitest";

import { countUnready, makeWorkflowChecks, WorkflowState } from "./install-workflows";
import type { Workflow } from "@/types/github/workflow";

function makeWorkflow(file: string, state: string): Workflow {
  return { id: 1, name: file, path: `.github/workflows/${file}`, state } as Workflow;
}

describe("makeWorkflowChecks", (): void => {
  it("없는 것, 꺼진 것, 켜진 것을 가르고 꼭 필요한 것만 센다", (): void => {
    const checks: WorkflowCheck[] = makeWorkflowChecks([
      makeWorkflow("claude-dispatch.yml", "active"),
      makeWorkflow("claude-work.yml", "disabled_manually"),
      makeWorkflow("claude-test.yml", "disabled_manually"),
    ]);
    expect(checks.slice(0, 4).map((check: WorkflowCheck): WorkflowState => check.state)).toEqual([WorkflowState.ON, WorkflowState.OFF, WorkflowState.MISSING, WorkflowState.OFF]);
    expect(countUnready(checks)).toBe(2);
  });
});
