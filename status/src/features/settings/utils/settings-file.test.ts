import { expect, test } from "vitest";

import { parseSettings, writeSettings } from "./settings-file";

const TEXT: string = [
  "# 설정",
  "CLAUDE_TEST_COMMAND: \"npm ci && npm test\"",
  "CLAUDE_MAX_ROUNDS: 3 # 횟수",
  "CLAUDE_REVIEW_BAR: 'it''s ok'",
  "# CLAUDE_AUTO_MERGE: \"on\"",
  "",
].join("\n");

test("따옴표, 맨 값, 꺼 둔 줄을 읽는다", () => {
  expect(parseSettings(TEXT)).toEqual({
    CLAUDE_TEST_COMMAND: "npm ci && npm test",
    CLAUDE_MAX_ROUNDS: "3",
    CLAUDE_REVIEW_BAR: "it's ok",
  });
});

test("있는 줄은 그 자리에서 고치고, 없는 이름은 끝에 붙이고, 빈 값은 지운다", () => {
  const written: string = writeSettings(TEXT, { CLAUDE_MAX_ROUNDS: "5", CLAUDE_AUTO_MERGE: "on", CLAUDE_REVIEW_BAR: "" });
  expect(written).toBe([
    "# 설정",
    "CLAUDE_TEST_COMMAND: \"npm ci && npm test\"",
    "CLAUDE_MAX_ROUNDS: \"5\"",
    "# CLAUDE_AUTO_MERGE: \"on\"",
    "CLAUDE_AUTO_MERGE: \"on\"",
    "",
  ].join("\n"));
  expect(parseSettings(written).CLAUDE_AUTO_MERGE).toBe("on");
});

test("줄바꿈과 따옴표가 든 값도 되읽힌다", () => {
  const value: string = "첫 줄\n\"둘째\" 줄";
  expect(parseSettings(writeSettings("", { CLAUDE_NODE_CODE: value })).CLAUDE_NODE_CODE).toBe(value);
});
