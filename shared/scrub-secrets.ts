#!/usr/bin/env node
import fs from "node:fs";

const MASK: string = "***";

const SECRET_NAME: RegExp = /TOKEN|KEY|SECRET|PASSWORD|PAT|CREDENTIAL/i; // GITHUB_TOKEN, DB_PASSWORD
const PATH_WORD: RegExp = /PATHS?/gi; // PATH, CLAUDE_TEST_PATHS
const MIN_SECRET_LENGTH: number = 8;

const TOKEN_PATTERNS: [pattern: RegExp, replacement: string][] = [
  // GitHub 토큰: ghp_abc123..., ghs_abc123...
  [/gh[pousr]_[A-Za-z0-9]{20,}/g, MASK],
  // GitHub 토큰: github_pat_abc123...
  [/github_pat_[A-Za-z0-9_]{20,}/g, MASK],
  // Anthropic 키: sk-ant-abc123...
  [/sk-ant-[A-Za-z0-9_-]{20,}/g, MASK],
  // Authorization: Bearer abc.123... 의 뒷부분
  [/\b(Bearer|token)(\s+)[A-Za-z0-9._-]{20,}/gi, `$1$2${MASK}`],
  // Authorization: basic YWJjMTIz... 의 뒷부분.
  // actions/checkout 은 GitHub 토큰을 basic base64 로 바꿔 .git/config 에 남긴다
  [/\b(basic)(\s+)[A-Za-z0-9+/=]{20,}/gi, `$1$2${MASK}`],
  // https://x-access-token:abc123@github.com/o/r 의 가운데
  [/x-access-token:[^@\s]+@/g, `x-access-token:${MASK}@`],
];

// PATH 에도 비밀 이름으로 보는 PAT 가 들어 있어, PATH 를 먼저 떼고 본다
function isSecretName(name: string): boolean {
  const nameWithoutPath: string = name.replace(PATH_WORD, "");
  return SECRET_NAME.test(nameWithoutPath);
}

function listMcpValues(mcpEnv: string): string[] {
  const values: string[] = [];
  for (const line of mcpEnv.split("\n")) {
    const equalsIndex: number = line.indexOf("=");
    if (equalsIndex > 0) {
      values.push(line.slice(equalsIndex + 1).trim());
    }
  }
  return values;
}

function listSecretValues(env: NodeJS.ProcessEnv): string[] {
  const secretNames: string[] = Object.keys(env).filter(isSecretName);
  const namedValues: string[] = secretNames.map((name: string): string => env[name] ?? "");
  const mcpValues: string[] = listMcpValues(env.CLAUDE_MCP_ENV ?? "");
  const values: string[] = [...namedValues, ...mcpValues];

  // 로그는 JSON 이라 따옴표와 줄바꿈이 든 비밀 값은 이스케이프된 모양으로 남는다
  const escapedValues: string[] = values.map((value: string): string => JSON.stringify(value).slice(1, -1));

  const allValues: Set<string> = new Set<string>([...values, ...escapedValues]);
  const longValues: string[] = [...allValues].filter((value: string): boolean => value.length >= MIN_SECRET_LENGTH);
  // 긴 값부터 가린다. 짧은 값이 긴 값의 일부일 때 짧은 값을 먼저 가리면 긴 값의 나머지가 남는다
  return longValues.sort((left: string, right: string): number => right.length - left.length);
}

export function hideSecrets(text: string, env: NodeJS.ProcessEnv): string {
  let result: string = text;
  for (const value of listSecretValues(env)) {
    result = result.split(value).join(MASK);
  }
  for (const [pattern, replacement] of TOKEN_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

if (import.meta.main) {
  const text: string = fs.readFileSync(0, "utf8");
  process.stdout.write(hideSecrets(text, process.env));
}
