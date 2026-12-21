#!/usr/bin/env node
// 표준 입력을 읽어 비밀 값을 *** 로 가려 표준 출력에 쓴다. 로그를 저장소에 올리기 전에 꼭 거친다.
// - 이름에 TOKEN, KEY, SECRET, PASSWORD, PAT, CREDENTIAL 이 든 환경변수의 값(8자 이상)
// - CLAUDE_MCP_ENV 의 이름=값 줄마다 값(8자 이상)
// - 위 값이 JSON 문자열 안에 이스케이프된 모양(stream-json 에서는 따옴표, 역슬래시, 줄바꿈이 이스케이프되어 있다)
// - GitHub 토큰, Anthropic 키, Authorization 값(basic base64 포함), x-access-token URL 모양
// ponytail: 입력 전체를 한 번에 읽는다. 올리는 로그는 5MB 로 잘라 두므로 청크 경계에 걸친 값을 따로 다루지 않는다
const fs = require("fs");

const SECRET_NAME = /TOKEN|KEY|SECRET|PASSWORD|PAT|CREDENTIAL/i;
const MIN_LENGTH = 8;
const MASK = "***";
const PATTERNS = [
  [/gh[pousr]_[A-Za-z0-9]{20,}/g, MASK],
  [/github_pat_[A-Za-z0-9_]{20,}/g, MASK],
  [/sk-ant-[A-Za-z0-9_-]{20,}/g, MASK],
  [/\b(Bearer|token)(\s+)[A-Za-z0-9._-]{20,}/gi, `$1$2${MASK}`],
  // actions/checkout 이 .git/config 에 남기는 AUTHORIZATION: basic base64("x-access-token:"+토큰)
  [/\b(basic)(\s+)[A-Za-z0-9+/=]{20,}/gi, `$1$2${MASK}`],
  [/x-access-token:[^@\s]+@/g, `x-access-token:${MASK}@`],
];

// PATH, CLAUDE_TEST_PATHS 처럼 PAT 이 PATH 에서만 잡히는 이름은 비밀이 아니다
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
  // JSON 안에서는 따옴표, 역슬래시, 제어 문자가 이스케이프되어 원래 값과 맞지 않으므로 그 모양도 함께 가린다
  for (const value of [...values]) {
    const escaped = value && JSON.stringify(value).slice(1, -1);
    if (escaped !== value) {
      values.push(escaped);
    }
  }
  // 긴 값부터 가려야 짧은 값이 긴 값의 일부만 가리지 않는다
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
