import { expect, test } from "vitest";

import { parseSettings, writeSettings } from "./settings-file";

const TEXT: string = ["# 설정", 'CLAUDE_TEST_COMMAND: "npm ci && npm test"', "CLAUDE_MAX_ROUNDS: 3 # 횟수", "CLAUDE_REVIEW_BAR: 'it''s ok'", '# CLAUDE_AUTO_MERGE: "on"', ""].join("\n");

test("따옴표, 맨 값, 꺼 둔 줄을 읽는다", (): void => {
  expect(parseSettings(TEXT)).toEqual({
    CLAUDE_TEST_COMMAND: "npm ci && npm test",
    CLAUDE_MAX_ROUNDS: "3",
    CLAUDE_REVIEW_BAR: "it's ok",
  });
});

test("있는 줄은 그 자리에서 고치고, 없는 이름은 끝에 붙이고, 빈 값은 지운다", (): void => {
  const written: string = writeSettings(TEXT, {
    CLAUDE_MAX_ROUNDS: "5",
    CLAUDE_AUTO_MERGE: "on",
    CLAUDE_REVIEW_BAR: "",
  });
  expect(written).toBe(["# 설정", 'CLAUDE_TEST_COMMAND: "npm ci && npm test"', 'CLAUDE_MAX_ROUNDS: "5" # 횟수', '# CLAUDE_AUTO_MERGE: "on"', 'CLAUDE_AUTO_MERGE: "on"', ""].join("\n"));
  expect(parseSettings(written).CLAUDE_AUTO_MERGE).toBe("on");
});

test("줄바꿈과 따옴표가 든 값도 되읽힌다", (): void => {
  const value: string = '첫 줄\n"둘째" 줄';
  expect(parseSettings(writeSettings("", { CLAUDE_NODE_CODE: value })).CLAUDE_NODE_CODE).toBe(value);
});

test("블록 값은 여러 줄을 한 값으로 읽고, 고치면 들여 쓴 줄까지 함께 바꾼다", (): void => {
  const text: string = 'CLAUDE_TEST_COMMAND: |\n  npm ci\n  npm test\nCLAUDE_MODEL: "opus"\n';
  expect(parseSettings(text)).toEqual({
    CLAUDE_TEST_COMMAND: "npm ci\nnpm test\n",
    CLAUDE_MODEL: "opus",
  });
  expect(writeSettings(text, { CLAUDE_TEST_COMMAND: "npm test" })).toBe('CLAUDE_TEST_COMMAND: "npm test"\nCLAUDE_MODEL: "opus"\n');
});

test("빈 값의 주석, 따옴표 뒤의 주석, 두 줄 값을 엔진처럼 읽고, 고쳐도 다시 읽힌다", (): void => {
  const text: string = "A: # 아직 없음\nB: 'a' # it's\nC: 첫 줄\n  둘째 줄\nD: >\n  가\n\n  나\n";
  expect(parseSettings(text)).toEqual({ A: "", B: "a", C: "첫 줄 둘째 줄", D: "가\n나\n" });
  expect(writeSettings(text, { A: "1", C: "2", D: "3" })).toBe('A: "1" # 아직 없음\nB: \'a\' # it\'s\nC: "2"\nD: "3"\n');
});

test("같은 이름이 두 번 있으면 한 줄만 남겨 저장한 값이 그대로 읽힌다", (): void => {
  const text: string = 'CLAUDE_MODEL: "opus"\nCLAUDE_TEST_COMMAND: "npm test"\nCLAUDE_MODEL: "haiku"\n';
  expect(writeSettings(text, { CLAUDE_MODEL: "sonnet" })).toBe('CLAUDE_MODEL: "sonnet"\nCLAUDE_TEST_COMMAND: "npm test"\n');
  expect(parseSettings(writeSettings(text, { CLAUDE_MODEL: "" }))).toEqual({
    CLAUDE_TEST_COMMAND: "npm test",
  });
});

test("빈 값을 지워도 다음 줄의 주석은 남긴다", (): void => {
  const text: string = "A:\n# B 는 이렇게 쓴다\nB: 1\n";
  expect(writeSettings(text, { A: "" })).toBe("# B 는 이렇게 쓴다\nB: 1\n");
});

test("엔진이 읽지 못하는 파일은 줄 번호를 알리고, 덧붙여 저장하지 않는다", (): void => {
  const text: string = "A: 1\nCLAUDE_REVIEW_BAR: 규칙: 시험이 있다\n";
  expect((): Record<string, string> => parseSettings(text)).toThrow("2번째 줄");
  expect((): string => writeSettings(text, { CLAUDE_REVIEW_BAR: "x" })).toThrow("2번째 줄");
});
