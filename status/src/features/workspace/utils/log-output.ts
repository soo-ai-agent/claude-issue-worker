import type { LogEntry } from "@/features/workspace/utils/full-log";

const VISIBLE_LINES: number = 5;

export interface OutputLine {
  readonly id: number;
  readonly text: string;
  readonly diffKind: string | null;
}

export interface OutputView {
  readonly lines: readonly OutputLine[];
  readonly hiddenCount: number;
}

function findDiffKind(line: string): string | null {
  if (line.startsWith("+ ")) {
    return "added";
  }
  if (line.startsWith("- ")) {
    return "removed";
  }
  return null;
}

function makeDiffCountText(lines: readonly string[]): string {
  const added: number = lines.filter((line: string): boolean => findDiffKind(line) === "added").length;
  const removed: number = lines.filter((line: string): boolean => findDiffKind(line) === "removed").length;
  return `+${added} −${removed}줄 바꿈`;
}

export function makeOutputView(entry: LogEntry, isCompact: boolean, isExpanded: boolean): OutputView {
  const allLines: string[] = entry.body.split("\n");
  const isDiffCountOnly: boolean = isCompact && entry.isDiff && !isExpanded && allLines.length > 1;
  const lines: string[] = isDiffCountOnly ? [makeDiffCountText(allLines)] : allLines;
  const visibleCount: number = isCompact ? 1 : VISIBLE_LINES;
  const hiddenCount: number = (entry.isDiff && !isCompact) || isExpanded ? 0 : Math.max(0, allLines.length - visibleCount);
  const shownLines: string[] = hiddenCount === 0 ? lines : lines.slice(0, visibleCount);
  return {
    lines: shownLines.map((line: string, index: number): OutputLine => ({ id: index, text: line, diffKind: entry.isDiff && !isDiffCountOnly ? findDiffKind(line) : null })),
    hiddenCount: hiddenCount,
  };
}

export function getEntryTitle(title: string, isFirstLineOnly: boolean): string {
  return isFirstLineOnly && title.includes("\n") ? `${title.split("\n")[0]} …` : title;
}
