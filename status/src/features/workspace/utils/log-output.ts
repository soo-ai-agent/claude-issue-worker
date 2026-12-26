import type { LogEntry } from "@/features/workspace/utils/full-log";

const VISIBLE_LINES: number = 5;

export interface OutputLine {
  readonly id: number;
  readonly text: string;
  readonly diff: string | null;
}

export interface OutputView {
  readonly lines: readonly OutputLine[];
  readonly hiddenCount: number;
}

function diffKind(line: string): string | null {
  if (line.startsWith("+ ")) {
    return "added";
  }
  if (line.startsWith("- ")) {
    return "removed";
  }
  return null;
}

function diffCount(lines: readonly string[]): string {
  const added: number = lines.filter((line: string): boolean => diffKind(line) === "added").length;
  const removed: number = lines.filter((line: string): boolean => diffKind(line) === "removed").length;
  return `+${added} −${removed}줄 바꿈`;
}

export function outputViewOf(entry: LogEntry, isCompact: boolean, isExpanded: boolean): OutputView {
  const all: string[] = entry.body.split("\n");
  const isCounted: boolean = isCompact && entry.isDiff && !isExpanded && all.length > 1;
  const lines: string[] = isCounted ? [diffCount(all)] : all;
  const visible: number = isCompact ? 1 : VISIBLE_LINES;
  const hiddenCount: number = (entry.isDiff && !isCompact) || isExpanded ? 0 : Math.max(0, all.length - visible);
  const shown: string[] = hiddenCount === 0 ? lines : lines.slice(0, visible);
  return {
    lines: shown.map((line: string, index: number): OutputLine => ({ id: index, text: line, diff: entry.isDiff && !isCounted ? diffKind(line) : null })),
    hiddenCount: hiddenCount,
  };
}

export function entryTitleOf(title: string, isFirstLineOnly: boolean): string {
  return isFirstLineOnly && title.includes("\n") ? `${title.split("\n")[0]} …` : title;
}
