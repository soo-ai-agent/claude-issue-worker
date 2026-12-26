import { expect, test } from "vitest";

import { logFilesOfTree } from "./log-file";

import { RoleKey } from "@/config/engine";

test("트리에서 역할별 실행을 읽고 최근 것부터 놓는다", () => {
  const files = logFilesOfTree([
    { path: "logs", type: "tree" },
    { path: "logs/work/100-1.log", type: "blob", size: 10 },
    { path: "logs/work/100-1.jsonl", type: "blob", size: 99 },
    { path: "logs/test/200-2.log", type: "blob", size: 5 },
    { path: "logs/test/200-1.log", type: "blob", size: 3 },
    // .log 가 없는 실행, 모르는 역할, 다른 파일은 뺀다
    { path: "logs/review/300-1.jsonl", type: "blob", size: 1 },
    { path: "logs/nope/400-1.log", type: "blob", size: 1 },
    { path: "README.md", type: "blob", size: 1 },
  ]);
  expect(files).toEqual([
    { role: RoleKey.TEST, runId: 200, attempt: 2, hasJsonl: false, size: 5 },
    { role: RoleKey.TEST, runId: 200, attempt: 1, hasJsonl: false, size: 3 },
    { role: RoleKey.WORK, runId: 100, attempt: 1, hasJsonl: true, size: 10 },
  ]);
});
