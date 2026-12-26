#!/usr/bin/env node
const fs = require("fs");

const SECRET_NAME = /TOKEN|KEY|SECRET|PASSWORD|PAT|CREDENTIAL/i;
const PATH_WORD = /PATHS?/gi;
const MIN_SECRET_LENGTH = 8;
const MASK = "***";
const TOKEN_PATTERNS = [
  [/gh[pousr]_[A-Za-z0-9]{20,}/g, MASK],
  [/github_pat_[A-Za-z0-9_]{20,}/g, MASK],
  [/sk-ant-[A-Za-z0-9_-]{20,}/g, MASK],
  [/\b(Bearer|token)(\s+)[A-Za-z0-9._-]{20,}/gi, `$1$2${MASK}`],
  // actions/checkout 은 GitHub 토큰을 basic base64 로 바꿔 .git/config 에 남긴다
  [/\b(basic)(\s+)[A-Za-z0-9+/=]{20,}/gi, `$1$2${MASK}`],
  [/x-access-token:[^@\s]+@/g, `x-access-token:${MASK}@`],
];

function isSecretName(name) {
  return SECRET_NAME.test(name.replace(PATH_WORD, ""));
}

function listMcpValues(mcpEnv) {
  const lines = mcpEnv.split("\n").filter((line) => line.indexOf("=") > 0);
  return lines.map((line) => line.slice(line.indexOf("=") + 1).trim());
}

function listSecretValues(env) {
  const namedValues = Object.keys(env).filter(isSecretName).map((name) => env[name]);
  const values = [...namedValues, ...listMcpValues(env.CLAUDE_MCP_ENV || "")].filter(Boolean);
  // 로그는 JSON 이라 따옴표와 줄바꿈이 든 비밀 값은 이스케이프된 모양으로 남는다
  const escapedValues = values.map((value) => JSON.stringify(value).slice(1, -1));
  const longValues = [...values, ...escapedValues].filter((value) => value.length >= MIN_SECRET_LENGTH);
  return [...new Set(longValues)].sort((left, right) => right.length - left.length);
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
  process.stdout.write(scrub(fs.readFileSync(0, "utf8"), process.env));
}
