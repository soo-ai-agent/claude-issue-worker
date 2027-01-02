import { expect, test } from "vitest";

import { LogKind, readLogEntries } from "./full-log";

test("stream-json 을 터미널처럼 ⏺ 호출과 ⎿ 결과로 바꾼다", (): void => {
  const text: string = [
    JSON.stringify({ type: "system", subtype: "init" }),
    JSON.stringify({
      type: "assistant",
      message: {
        content: [
          { type: "text", text: "테스트를 돌려 볼게요" },
          { type: "tool_use", id: "a", name: "Read", input: { file_path: "a.ts" } },
          { type: "tool_use", id: "b", name: "Bash", input: { command: "npm test" } },
        ],
      },
    }),
    JSON.stringify({
      type: "user",
      message: {
        content: [
          { type: "tool_result", tool_use_id: "a", content: "1\n2\n3" },
          {
            type: "tool_result",
            tool_use_id: "b",
            content: [{ type: "text", text: "1 failed" }],
            is_error: true,
          },
        ],
      },
    }),
    JSON.stringify({
      type: "assistant",
      message: {
        content: [
          {
            type: "tool_use",
            id: "c",
            name: "Edit",
            input: { file_path: "a.ts", old_string: "x", new_string: "y" },
          },
        ],
      },
    }),
    JSON.stringify({
      type: "user",
      message: { content: [{ type: "tool_result", tool_use_id: "c", content: "updated" }] },
    }),
    "깨진 줄",
    JSON.stringify({ type: "result", subtype: "success", is_error: false, num_turns: 3 }),
  ].join("\n");

  expect(readLogEntries(text)).toEqual([
    { kind: LogKind.SAY, title: "테스트를 돌려 볼게요", body: "", isError: false, isDiff: false },
    { kind: LogKind.TOOL, title: "Read(a.ts)", body: "", isError: false, isDiff: false },
    { kind: LogKind.RESULT, title: "", body: "Read 3 lines", isError: false, isDiff: false },
    { kind: LogKind.TOOL, title: "Bash(npm test)", body: "", isError: false, isDiff: false },
    { kind: LogKind.RESULT, title: "", body: "1 failed", isError: true, isDiff: false },
    { kind: LogKind.TOOL, title: "Update(a.ts)", body: "- x\n+ y", isError: false, isDiff: true },
    { kind: LogKind.END, title: "완료 (턴 3)", body: "", isError: false, isDiff: false },
  ]);
});
