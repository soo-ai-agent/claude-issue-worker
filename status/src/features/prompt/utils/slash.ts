import { CommandName } from "@/features/prompt/types/command-name";
import type { SlashItem } from "@/features/prompt/types/slash-item";

const COMMANDS: SlashItem[] = [
  { name: CommandName.MODEL, description: "모델 고르기", command: CommandName.MODEL },
  { name: CommandName.EFFORT, description: "노력 고르기", command: CommandName.EFFORT },
  { name: CommandName.SKILLS, description: "적용된 스킬 보기", command: CommandName.SKILLS },
  { name: CommandName.CLEAR, description: "새 대화 시작", command: CommandName.CLEAR },
];

// 커서가 있는 줄의 맨 앞에서 시작한 / 낱말. 예: "앞 줄\n/rev" 에서 "rev"
const SLASH_BEFORE_CURSOR: RegExp = /(?:^|\n)\/([A-Za-z0-9_.-]*)$/;
// 명령만 적은 글. 예: "/model opus", "/clear"
const COMMAND_ONLY: RegExp = /^\/(model|effort|skills|clear)(?:\s+(\S+))?$/;

export function makeSlashItems(skills: readonly { name: string; description: string }[], canClear: boolean): SlashItem[] {
  const commands: SlashItem[] = COMMANDS.filter((item: SlashItem): boolean => canClear || item.command !== CommandName.CLEAR);
  const skillItems = skills.map(({ name, description }) => ({ name, description, command: null }));
  return [...commands, ...skillItems];
}

export function hasSlashLine(text: string): boolean {
  return /^\//m.test(text);
}

export function findSlashWord(text: string, cursor: number): string | null {
  return SLASH_BEFORE_CURSOR.exec(text.slice(0, cursor))?.[1] ?? null;
}

export function filterSlashItems(items: readonly SlashItem[], word: string): SlashItem[] {
  const lowerWord: string = word.toLowerCase();
  const found: SlashItem[] = items.filter((item: SlashItem): boolean => item.name.toLowerCase().includes(lowerWord));
  const starting: SlashItem[] = found.filter((item: SlashItem): boolean => item.name.toLowerCase().startsWith(lowerWord));
  const others: SlashItem[] = found.filter((item: SlashItem): boolean => !starting.includes(item));
  return [...starting, ...others];
}

export function replaceSlashWord(text: string, cursor: number, replacement: string): { text: string; cursor: number } {
  const word: string = findSlashWord(text, cursor) ?? "";
  const start: number = cursor - word.length - 1;
  return {
    text: text.slice(0, start) + replacement + text.slice(cursor),
    cursor: start + replacement.length,
  };
}

export function readCommand(text: string): { name: CommandName; value: string } | null {
  const match: RegExpExecArray | null = COMMAND_ONLY.exec(text.trim());
  if (match === null) {
    return null;
  }
  return { name: match[1] as CommandName, value: match[2] ?? "" };
}
