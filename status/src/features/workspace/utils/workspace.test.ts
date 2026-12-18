import { expect, test } from "vitest";

import type { WorkflowRun } from "@/types/github";

import { busyRun, workspaceProblem } from "./workspace";

function run(displayTitle: string, status: string): WorkflowRun {
  return {
    id: 1, name: "claude-workspace", path: "", display_title: displayTitle, status: status, conclusion: null,
    run_started_at: "", updated_at: "", html_url: "",
  };
}

test("이름 규칙과 기본 브랜치를 막는다", () => {
  expect(workspaceProblem({ name: "web", branch: "workspace/web", folder: "" }, "main")).toBeNull();
  expect(workspaceProblem({ name: "Web App", branch: "x", folder: "" }, "main")).not.toBeNull();
  expect(workspaceProblem({ name: "web", branch: "main", folder: "" }, "main")).not.toBeNull();
});

test("같은 작업 공간의 끝나지 않은 실행만 바쁨으로 본다", () => {
  const runs: WorkflowRun[] = [
    run("claude-workspace web/a", "completed"),
    run("claude-workspace webapp/b", "in_progress"),
  ];
  expect(busyRun(runs, "web")).toBeNull();
  expect(busyRun([...runs, run("claude-workspace web/c", "queued")], "web")?.display_title).toBe("claude-workspace web/c");
});
