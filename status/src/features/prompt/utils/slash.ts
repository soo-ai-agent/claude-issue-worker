import { CommandName, type Command, type CommandItem, type EditedText, type SlashItem } from "@/features/prompt/types";
import type { Skill } from "@/lib/github/setup";

const COMMANDS: CommandItem[] = [
  { kind: "command", name: CommandName.MODEL, description: "모델 고르기" },
  { kind: "command", name: CommandName.EFFORT, description: "노력 고르기" },
  { kind: "command", name: CommandName.SKILLS, description: "적용된 스킬 보기" },
  { kind: "command", name: CommandName.CLEAR, description: "새 대화 시작" },
];

// 커서가 있는 줄의 맨 앞에서 시작한 / 낱말. 예: "앞 줄\n/rev" 에서 "rev"
const SLASH_BEFORE_CURSOR: RegExp = /(?:^|\n)\/([A-Za-z0-9_.-]*)$/;
// 「/이름」과 값 하나만 적은 글. 예: "/model opus", "/clear"
const SLASH_ONLY: RegExp = /^\/([a-z]+)(?:\s+(\S+))?$/;

export function makeSlashItems(skills: readonly Skill[], canClear: boolean): SlashItem[] {
  const commands: CommandItem[] = COMMANDS.filter((item: CommandItem): boolean => canClear || item.name !== CommandName.CLEAR);
  const skillItems: SlashItem[] = skills.map(({ name, description }: Skill): SlashItem => ({ kind: "skill", name, description }));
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

export function replaceSlashWord(text: string, cursor: number, replacement: string): EditedText {
  const word: string = findSlashWord(text, cursor) ?? "";
  const start: number = cursor - word.length - 1;
  return {
    text: text.slice(0, start) + replacement + text.slice(cursor),
    cursor: start + replacement.length,
  };
}

export function readCommand(text: string): Command | null {
  const [, word = "", value = ""]: string[] = SLASH_ONLY.exec(text.trim()) ?? [];
  const name: CommandName | undefined = Object.values(CommandName).find((command: CommandName): boolean => command === word);
  return name === undefined ? null : { name, value };
}
