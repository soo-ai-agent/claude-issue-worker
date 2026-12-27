#!/usr/bin/env node
// 이 파일이 하는 일: 표준 입력으로 받은 글에서 토큰, 키, 비밀번호 같은 비밀 값을 *** 로 바꿔 내보낸다
const fs = require("fs");

const MASK = "***";

const SECRET_NAME = /TOKEN|KEY|SECRET|PASSWORD|PAT|CREDENTIAL/i; // GITHUB_TOKEN, DB_PASSWORD
const PATH_WORD = /PATHS?/gi; // PATH, CLAUDE_TEST_PATHS
const MIN_SECRET_LENGTH = 8;

// 환경변수에 없어도 생김새로 알아보는 비밀 값
const TOKEN_PATTERNS = [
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
function isSecretName(name) {
  const nameWithoutPath = name.replace(PATH_WORD, "");
  return SECRET_NAME.test(nameWithoutPath);
}

// CLAUDE_MCP_ENV 는 한 줄에 하나씩 「이름=값」이 적힌 글이다
function listMcpValues(mcpEnv) {
  const values = [];
  for (const line of mcpEnv.split("\n")) {
    const equalsIndex = line.indexOf("=");
    if (equalsIndex > 0) {
      values.push(line.slice(equalsIndex + 1).trim());
    }
  }
  return values;
}

function listSecretValues(env) {
  const secretNames = Object.keys(env).filter(isSecretName);
  const namedValues = secretNames.map((name) => env[name]);
  const mcpValues = listMcpValues(env.CLAUDE_MCP_ENV || "");
  const values = [...namedValues, ...mcpValues].filter(Boolean);

  // 로그는 JSON 이라 따옴표와 줄바꿈이 든 비밀 값은 이스케이프된 모양으로 남는다
  const escapedValues = values.map((value) => JSON.stringify(value).slice(1, -1));

  const allValues = new Set([...values, ...escapedValues]);
  const longValues = [...allValues].filter((value) => value.length >= MIN_SECRET_LENGTH);
  // 긴 값부터 가린다. 짧은 값이 긴 값의 일부일 때 짧은 값을 먼저 가리면 긴 값의 나머지가 남는다
  return longValues.sort((left, right) => right.length - left.length);
}

function scrub(text, env) {
  let result = text;
  for (const value of listSecretValues(env)) {
    result = result.split(value).join(MASK);
  }
  for (const [pattern, replacement] of TOKEN_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

module.exports = { scrub };

if (require.main === module) {
  const text = fs.readFileSync(0, "utf8");
  process.stdout.write(scrub(text, process.env));
}
