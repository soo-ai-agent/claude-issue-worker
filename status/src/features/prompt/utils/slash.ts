// 프롬프트 칸의 / 명령. 커서 앞의 글에서 찾는 말을 읽고, 목록을 거르고, 명령 한 줄을 알아본다
import { CommandName, type SlashItem } from "@/features/prompt/types";

const COMMANDS: SlashItem[] = [
  { name: CommandName.MODEL, description: "모델 고르기", command: CommandName.MODEL },
  { name: CommandName.EFFORT, description: "노력 고르기", command: CommandName.EFFORT },
  { name: CommandName.SKILLS, description: "적용된 스킬 보기", command: CommandName.SKILLS },
  { name: CommandName.CLEAR, description: "새 대화 시작", command: CommandName.CLEAR },
];

// 커서가 있는 줄의 맨 앞에서 시작한 / 낱말. 예: "앞 줄\n/rev" 에서 "rev"
const SLASH_BEFORE_CURSOR = /(?:^|\n)\/([A-Za-z0-9_.-]*)$/;
// 명령만 적은 글. 예: "/model opus", "/clear"
const COMMAND_ONLY = /^\/(model|effort|skills|clear)(?:\s+(\S+))?$/;

export function makeSlashItems(
  skills: { name: string; description: string }[],
  canClear: boolean,
): SlashItem[] {
  const commands = COMMANDS.filter((item) => canClear || item.command !== CommandName.CLEAR);
  const skillItems = skills.map(({ name, description }) => ({ name, description, command: null }));
  return [...commands, ...skillItems];
}

// / 낱말을 치는 중이 아니면 null
export function findSlashWord(text: string, cursor: number): string | null {
  return SLASH_BEFORE_CURSOR.exec(text.slice(0, cursor))?.[1] ?? null;
}

// 이름이 그 말로 시작하는 것을 앞에, 이름 가운데에 든 것을 뒤에 둔다
export function filterSlashItems(items: SlashItem[], word: string): SlashItem[] {
  const lowerWord = word.toLowerCase();
  const found = items.filter((item) => item.name.toLowerCase().includes(lowerWord));
  const starting = found.filter((item) => item.name.toLowerCase().startsWith(lowerWord));
  const others = found.filter((item) => !starting.includes(item));
  return [...starting, ...others];
}

// 치던 / 낱말을 replacement 로 바꾼다
export function replaceSlashWord(
  text: string,
  cursor: number,
  replacement: string,
): { text: string; cursor: number } {
  const word = findSlashWord(text, cursor) ?? "";
  const start = cursor - word.length - 1;
  return {
    text: text.slice(0, start) + replacement + text.slice(cursor),
    cursor: start + replacement.length,
  };
}

export function readCommand(text: string): { name: CommandName; value: string } | null {
  const match = COMMAND_ONLY.exec(text.trim());
  if (match === null) {
    return null;
  }
  return { name: match[1] as CommandName, value: match[2] ?? "" };
}
