#!/usr/bin/env node
const fs = require("fs");

const SECRET_NAME = /TOKEN|KEY|SECRET|PASSWORD|PAT|CREDENTIAL/i;
const MIN_LENGTH = 8;
const MASK = "***";
const PATTERNS = [
  [/gh[pousr]_[A-Za-z0-9]{20,}/g, MASK],
  [/github_pat_[A-Za-z0-9_]{20,}/g, MASK],
  [/sk-ant-[A-Za-z0-9_-]{20,}/g, MASK],
  [/\b(Bearer|token)(\s+)[A-Za-z0-9._-]{20,}/gi, `$1$2${MASK}`],
  // actions/checkout 은 GitHub 토큰을 basic base64 로 바꿔 .git/config 에 남긴다
  [/\b(basic)(\s+)[A-Za-z0-9+/=]{20,}/gi, `$1$2${MASK}`],
  [/x-access-token:[^@\s]+@/g, `x-access-token:${MASK}@`],
];

function isSecretName(name) {
  return SECRET_NAME.test(name.replace(/PATHS?/gi, ""));
}

function secretValues(env) {
  const values = Object.entries(env)
    .filter(([name]) => isSecretName(name))
    .map(([, value]) => value);
  const mcpLines = (env.CLAUDE_MCP_ENV || "").split("\n");
  for (const line of mcpLines) {
    const at = line.indexOf("=");
    if (at > 0) {
      values.push(line.slice(at + 1).trim());
    }
  }
  // 로그는 JSON 이라 따옴표와 줄바꿈이 든 비밀 값은 이스케이프된 모양으로 남는다
  for (const value of [...values]) {
    const escaped = value && JSON.stringify(value).slice(1, -1);
    if (escaped !== value) {
      values.push(escaped);
    }
  }
  return [...new Set(values.filter((value) => value && value.length >= MIN_LENGTH))].sort(
    (a, b) => b.length - a.length,
  );
}

function scrub(text, env) {
  let result = text;
  for (const value of secretValues(env)) {
    result = result.split(value).join(MASK);
  }
  for (const [pattern, replacement] of PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

module.exports = { scrub };

if (require.main === module) {
  process.stdout.write(scrub(fs.readFileSync(0, "utf8"), process.env));
}
