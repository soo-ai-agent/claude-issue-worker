import { expect, test } from "vitest";

import { LogKind, logEntries } from "./full-log";

test("stream-json 을 말, 도구, 결과, 끝 순서로 바꾼다", () => {
  const text: string = [
    JSON.stringify({ type: "system", subtype: "init" }),
    JSON.stringify({ type: "assistant", message: { content: [
      { type: "text", text: "테스트를 돌려 볼게요" },
      { type: "tool_use", name: "Bash", input: { command: "npm test" } },
    ] } }),
    JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", content: [{ type: "text", text: "1 failed" }], is_error: true }] } }),
    JSON.stringify({ type: "assistant", message: { content: [
      { type: "tool_use", name: "Edit", input: { file_path: "a.ts", old_string: "x", new_string: "y" } },
    ] } }),
    "깨진 줄",
    JSON.stringify({ type: "result", subtype: "success", num_turns: 3 }),
  ].join("\n");

  expect(logEntries(text)).toEqual([
    { kind: LogKind.SAY, title: "Claude", body: "테스트를 돌려 볼게요", isError: false },
    { kind: LogKind.TOOL, title: "Bash", body: "$ npm test", isError: false },
    { kind: LogKind.RESULT, title: "오류", body: "1 failed", isError: true },
    { kind: LogKind.TOOL, title: "Edit", body: "a.ts\n- x\n+ y", isError: false },
    { kind: LogKind.END, title: "완료 (턴 3)", body: "", isError: false },
  ]);
});
