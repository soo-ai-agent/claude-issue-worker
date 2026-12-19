import { expect, test } from "vitest";

import { type Turn, TurnState } from "@/features/workspace/types/workspace";
import type { WorkflowRun } from "@/types/github";

import {
  busyRun, isStoppedTurn, lostRuns, type MarkdownParts, splitFrontmatter, turnMarkdown, workspaceProblem,
} from "./workspace";

function run(displayTitle: string, status: string, id: number = 1, updatedAt: string = "2026-01-01T00:05:00Z"): WorkflowRun {
  return {
    id: id, name: "claude-workspace", path: "", display_title: displayTitle, status: status, conclusion: null,
    run_started_at: "", updated_at: updatedAt, html_url: "",
  };
}

test("이름 규칙과 기본, 기준, 기록 브랜치를 막는다", () => {
  expect(workspaceProblem({ name: "web", branch: "workspace/web", folder: "" }, "main", "develop")).toBeNull();
  expect(workspaceProblem({ name: "Web App", branch: "x", folder: "" }, "main", "main")).not.toBeNull();
  expect(workspaceProblem({ name: "web", branch: "main", folder: "" }, "main", "develop")).not.toBeNull();
  expect(workspaceProblem({ name: "web", branch: "develop", folder: "" }, "main", "develop")).not.toBeNull();
  expect(workspaceProblem({ name: "web", branch: "claude-workspace", folder: "" }, "main", "main")).not.toBeNull();
});

test("같은 작업 공간의 끝나지 않은 실행만 바쁨으로 본다", () => {
  const runs: WorkflowRun[] = [
    run("claude-workspace web/a", "completed"),
    run("claude-workspace webapp/b", "in_progress"),
  ];
  expect(busyRun(runs, "web")).toBeNull();
  expect(busyRun([...runs, run("claude-workspace web/c", "queued")], "web")?.display_title).toBe("claude-workspace web/c");
  expect(busyRun([...runs, run("claude-workspace web/c", "queued")], "web", "a")).toBeNull();
  expect(busyRun([...runs, run("claude-workspace web/c", "queued")], "web", "c")?.display_title).toBe("claude-workspace web/c");
});

function turn(run: number, state: TurnState, at: string = "2026-01-01T00:00:00Z"): Turn {
  return { run: run, at: at, prompt: "", state: state, reply: "", activity: "", commits: [] };
}

test("실행이 끝났거나 너무 오래된 「하는 중」 차례만 멈춤으로 본다", () => {
  const now: number = Date.parse("2026-01-01T00:10:00Z");
  const runs: WorkflowRun[] = [run("claude-workspace web/t", "completed", 1), run("claude-workspace web/t", "in_progress", 2)];
  expect(isStoppedTurn(turn(1, TurnState.RUNNING), runs, now)).toBe(true);
  expect(isStoppedTurn(turn(2, TurnState.RUNNING), runs, now)).toBe(false);
  // 방금 끝난 실행은 마지막 기록이 아직 안 읽혔을 수 있어 멈춤으로 보지 않는다
  expect(isStoppedTurn(turn(4, TurnState.RUNNING), [run("claude-workspace web/t", "completed", 4, "2026-01-01T00:09:50Z")], now)).toBe(false);
  expect(isStoppedTurn(turn(1, TurnState.DONE), runs, now)).toBe(false);
  expect(isStoppedTurn(turn(3, TurnState.RUNNING), runs, now)).toBe(false);
  expect(isStoppedTurn(turn(3, TurnState.RUNNING), runs, now + 60 * 60 * 1000)).toBe(true);
});

test("이 대화의 끝난 실행 가운데 차례가 없는 것만 고른다", () => {
  const runs: WorkflowRun[] = [
    run("claude-workspace web/t", "completed", 1),
    run("claude-workspace web/t", "completed", 2),
    run("claude-workspace web/t", "in_progress", 3),
    run("claude-workspace web/t2", "completed", 4),
  ];
  expect(lostRuns(runs, "web", "t", [turn(1, TurnState.DONE)]).map((found: WorkflowRun) => found.id)).toEqual([2]);
});

test("초안 꼬리표를 구분선과 이름표로 바꾼다", () => {
  const text: string = "설명이에요.\n<issue>\n# 제목\n## 목표\n- 하나\n</issue>\n끝";
  expect(turnMarkdown(text)).toBe("설명이에요.\n\n\n---\n\n**이슈 초안**\n\n\n# 제목\n## 목표\n- 하나\n\n\n---\n\n\n끝");
  expect(turnMarkdown("<current-issue>\n# 지금\n</current-issue>")).toContain("**지금 이슈 내용**");
  expect(turnMarkdown("`<issue>` 는 그대로")).toBe("`<issue>` 는 그대로");
});

test("머리말을 떼어 key, value 로 읽는다", () => {
  const parts: MarkdownParts = splitFrontmatter("---\nname: claude-issue\ndescription: \"이슈로 올려요\"\n---\n# 본문\n");
  expect(parts.properties).toEqual([["name", "claude-issue"], ["description", "이슈로 올려요"]]);
  expect(parts.body).toBe("# 본문\n");
  expect(splitFrontmatter("# 머리말 없음").properties).toEqual([]);
  expect(splitFrontmatter("---\ndescription: >\n  여러 줄\n  설명\n---\n").properties).toEqual([["description", "여러 줄 설명"]]);
});
