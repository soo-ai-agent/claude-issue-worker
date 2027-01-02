// Claude Code 는 && 나 ; 로 이은 명령을 토막마다 따로 허락받는다
const COMMAND_SEPARATOR: RegExp = /&&|\|\||;/;

const wholeCommand: string = process.argv[2].trim();
const parts: string[] = wholeCommand
  .split(COMMAND_SEPARATOR)
  .map((part: string): string => part.trim())
  .filter((part: string): boolean => part !== "");
const commandsWithoutRepeats: Set<string> = new Set<string>([wholeCommand, ...parts]);

for (const command of commandsWithoutRepeats) {
  // 허용 도구 글은 쉼표로 항목을 가르므로, 쉼표가 든 명령은 적을 수 없다
  if (!command.includes(",")) {
    process.stdout.write(`,Bash(${command}:*)`);
  }
}
