import assert from "node:assert";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { hideSecrets } from "./scrub-secrets.ts";

test("이름에 TOKEN, KEY 같은 말이 든 환경변수의 값을 가린다", (): void => {
  const env: NodeJS.ProcessEnv = {
    CLAUDE_CODE_OAUTH_TOKEN: "oauth-value-123",
    ANTHROPIC_API_KEY: "plainkey99",
    HOME: "/home/runner",
  };

  const out: string = hideSecrets("a oauth-value-123 b plainkey99 c /home/runner", env);

  assert.strictEqual(out, "a *** b *** c /home/runner");
});

test("짧은 값과 PATH 는 가리지 않는다", (): void => {
  const env: NodeJS.ProcessEnv = { GITHUB_TOKEN: "short", PATH: "/usr/bin:/bin", CLAUDE_TEST_PATHS: "tests/**/*.py" };

  const out: string = hideSecrets("short /usr/bin:/bin tests/**/*.py", env);

  assert.strictEqual(out, "short /usr/bin:/bin tests/**/*.py");
});

test("CLAUDE_MCP_ENV 의 줄마다 값을 가린다", (): void => {
  const env: NodeJS.ProcessEnv = { CLAUDE_MCP_ENV: "FIGMA=figma-secret-1\nDB_URL=postgres://u:p@h/db\n" };

  const out: string = hideSecrets("figma-secret-1 postgres://u:p@h/db", env);

  assert.strictEqual(out, "*** ***");
});

test("JSON 안에 이스케이프된 비밀 값도 가린다", (): void => {
  const env: NodeJS.ProcessEnv = {
    CLAUDE_MCP_ENV: 'DB_URL=postgres://u:p"ss\\word99@h/db',
    MY_SECRET: "line1-secret\nline2",
  };

  const out: string = hideSecrets(
    JSON.stringify({ out: 'postgres://u:p"ss\\word99@h/db', err: "line1-secret\nline2" }),
    env,
  );

  assert.strictEqual(out, '{"out":"***","err":"***"}');
});

test("checkout 이 .git/config 에 남기는 basic 인증 값을 가린다", (): void => {
  const encoded: string = Buffer.from("x-access-token:ghs_" + "q".repeat(36)).toString("base64");

  const out: string = hideSecrets(`http.https://github.com/.extraheader=AUTHORIZATION: basic ${encoded}`, {});

  assert.strictEqual(out, "http.https://github.com/.extraheader=AUTHORIZATION: basic ***");
});

test("토큰 모양을 환경변수가 없어도 가린다", (): void => {
  const cases: [input: string, expected: string][] = [
    ["ghp_" + "a".repeat(36), "***"],
    ["ghs_" + "B1".repeat(15), "***"],
    ["github_pat_" + "x_".repeat(15), "***"],
    ["sk-ant-api03-" + "k".repeat(30), "***"],
    ["Authorization: Bearer " + "abc.def-ghi_".repeat(3), "Authorization: Bearer ***"],
    ["Authorization: token " + "z".repeat(25), "Authorization: token ***"],
    ["https://x-access-token:abc123@github.com/o/r", "https://x-access-token:***@github.com/o/r"],
  ];
  for (const [input, expected] of cases) {
    assert.strictEqual(hideSecrets(input, {}), expected);
  }
});

test("표준 입력으로 큰 입력도 끝까지 가린다", (): void => {
  const secret: string = "very-secret-value";
  const filler: string = "x".repeat(70000);
  const input: string = `${filler}${secret}${filler}${secret}\n`;

  const out: string = execFileSync("node", [`${import.meta.dirname}/scrub-secrets.ts`], {
    input,
    env: { ...process.env, MY_SECRET: secret },
  }).toString();

  assert.strictEqual(out, `${filler}***${filler}***\n`);
});
