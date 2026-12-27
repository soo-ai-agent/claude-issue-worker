import { expect, test } from "vitest";

import { parseSettings, writeSettings } from "./settings-file";

const TEXT = [
  "# 설정",
  'CLAUDE_TEST_COMMAND: "npm ci && npm test"',
  "CLAUDE_MAX_ROUNDS: 3 # 횟수",
  "CLAUDE_REVIEW_BAR: 'it''s ok'",
  '# CLAUDE_AUTO_MERGE: "on"',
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
  const written = writeSettings(TEXT, {
    CLAUDE_MAX_ROUNDS: "5",
    CLAUDE_AUTO_MERGE: "on",
    CLAUDE_REVIEW_BAR: "",
  });
  expect(written).toBe(
    [
      "# 설정",
      'CLAUDE_TEST_COMMAND: "npm ci && npm test"',
      'CLAUDE_MAX_ROUNDS: "5"',
      '# CLAUDE_AUTO_MERGE: "on"',
      'CLAUDE_AUTO_MERGE: "on"',
      "",
    ].join("\n"),
  );
  expect(parseSettings(written).CLAUDE_AUTO_MERGE).toBe("on");
});

test("줄바꿈과 따옴표가 든 값도 되읽힌다", () => {
  const value = '첫 줄\n"둘째" 줄';
  expect(parseSettings(writeSettings("", { CLAUDE_NODE_CODE: value })).CLAUDE_NODE_CODE).toBe(
    value,
  );
});

test("블록 값은 여러 줄을 한 값으로 읽고, 고치면 들여 쓴 줄까지 함께 바꾼다", () => {
  const text = 'CLAUDE_TEST_COMMAND: |\n  npm ci\n  npm test\nCLAUDE_MODEL: "opus"\n';
  expect(parseSettings(text)).toEqual({
    CLAUDE_TEST_COMMAND: "npm ci\nnpm test\n",
    CLAUDE_MODEL: "opus",
  });
  expect(writeSettings(text, { CLAUDE_TEST_COMMAND: "npm test" })).toBe(
    'CLAUDE_TEST_COMMAND: "npm test"\nCLAUDE_MODEL: "opus"\n',
  );
});

test("같은 이름이 두 번 있으면 한 줄만 남겨 저장한 값이 그대로 읽힌다", () => {
  const text = 'CLAUDE_MODEL: "opus"\nCLAUDE_TEST_COMMAND: "npm test"\nCLAUDE_MODEL: "haiku"\n';
  expect(writeSettings(text, { CLAUDE_MODEL: "sonnet" })).toBe(
    'CLAUDE_MODEL: "sonnet"\nCLAUDE_TEST_COMMAND: "npm test"\n',
  );
  expect(parseSettings(writeSettings(text, { CLAUDE_MODEL: "" }))).toEqual({
    CLAUDE_TEST_COMMAND: "npm test",
  });
});
