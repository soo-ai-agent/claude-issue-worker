// 검사 명령을 Claude 의 허용 도구 글로 바꿔 출력한다. 쓰기: print-test-command-tools.js <검사 명령>
// 예: npm ci && npm test → ,Bash(npm ci && npm test:*),Bash(npm ci:*),Bash(npm test:*)

// Claude Code 는 && 나 ; 로 이은 명령을 토막마다 따로 허락받는다. 전체만 허용하면 토막에서 막혀 「실행 못 함」이 된다
const COMMAND_SEPARATOR = /&&|\|\||;/;

const wholeCommand = process.argv[2].trim();
const parts = wholeCommand
  .split(COMMAND_SEPARATOR)
  .map((part) => part.trim())
  .filter((part) => part !== "");
const commandsWithoutRepeats = new Set([wholeCommand, ...parts]);

for (const command of commandsWithoutRepeats) {
  // 허용 도구 글은 쉼표로 항목을 가르므로, 쉼표가 든 명령은 적을 수 없다
  if (!command.includes(",")) {
    process.stdout.write(`,Bash(${command}:*)`);
  }
}
