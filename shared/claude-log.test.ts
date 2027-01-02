import assert from "node:assert";
import { execFileSync } from "node:child_process";
import test from "node:test";
import type { ClaudeEvent } from "./claude-events.ts";

function printLog(event: ClaudeEvent): string {
  return execFileSync("node", [`${import.meta.dirname}/claude-log.ts`], {
    input: JSON.stringify(event) + "\n",
  }).toString();
}

test("내용 없이 온 도구 오류도 한 줄로 찍는다", (): void => {
  const event: ClaudeEvent = { type: "user", message: { content: [{ type: "tool_result", is_error: true }] } };
  assert.match(printLog(event), /^⚠ 도구 오류/);
});

test("러너 저장소 경로를 떼고 자른다", (): void => {
  const event: ClaudeEvent = {
    type: "assistant",
    message: {
      content: [
        {
          type: "tool_use",
          name: "Read",
          input: {
            file_path:
              "/home/runner/work/repo/repo/brain/개발일지/2026-12-21 아주 긴 이름의 개발일지 파일 이름이 이어집니다 끝까지.md",
          },
        },
      ],
    },
  };
  const out: string = printLog(event);
  assert.match(out, /^→ Read {2}brain\/개발일지\//);
  assert.doesNotMatch(out, /home\/runner/);
});
