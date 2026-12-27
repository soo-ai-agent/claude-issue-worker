import type { LogEntry } from "@/features/workspace/utils/full-log";

const VISIBLE_LINES = 5;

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
  const added = lines.filter((line) => findDiffKind(line) === "added").length;
  const removed = lines.filter((line) => findDiffKind(line) === "removed").length;
  return `+${added} −${removed}줄 바꿈`;
}

export function makeOutputView(entry: LogEntry, isCompact: boolean, isExpanded: boolean): OutputView {
  const lines = entry.body.split("\n");
  const visibleCount = isCompact ? 1 : VISIBLE_LINES;
  const isAllShown = isExpanded || (entry.isDiff && !isCompact) || lines.length <= visibleCount;
  const shownLines = isAllShown ? lines : lines.slice(0, visibleCount);
  const hiddenCount = lines.length - shownLines.length;
  if (entry.isDiff && hiddenCount > 0) {
    return { lines: [{ id: 0, text: makeDiffCountText(lines), diffKind: null }], hiddenCount: hiddenCount };
  }
  return {
    lines: shownLines.map((line, index): OutputLine => ({ id: index, text: line, diffKind: entry.isDiff ? findDiffKind(line) : null })),
    hiddenCount: hiddenCount,
  };
}

export function getEntryTitle(title: string, isFirstLineOnly: boolean): string {
  return isFirstLineOnly && title.includes("\n") ? `${title.split("\n")[0]} …` : title;
}
