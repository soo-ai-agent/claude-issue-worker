const HEADING_LINE: RegExp = /^\s*#{1,6}\s/;
const HEADING_MARK: RegExp = /^\s*#{1,6}\s*/;
const CHECKLIST_ITEM: RegExp = /^\s*[-*]\s+(?:\[.\])?\s*(.*)$/;
const NUMBERED_ITEM: RegExp = /^\s*\d+\.\s+(.+)$/;

function getSectionLines(text: string, title: string): string[] {
  const lines: string[] = [];
  let inSection: boolean = false;
  for (const line of text.split("\n")) {
    if (HEADING_LINE.test(line)) {
      inSection = line.replace(HEADING_MARK, "").trim() === title;
      continue;
    }
    if (inSection) {
      lines.push(line);
    }
  }
  return lines;
}

function getMatchedItems(lines: readonly string[], pattern: RegExp): string[] {
  const items: string[] = [];
  for (const line of lines) {
    const match: RegExpExecArray | null = pattern.exec(line);
    if (match !== null && match[1].trim() !== "") {
      items.push(match[1].trim());
    }
  }
  return items;
}

export function readChecklist(body: string): string[] {
  return getMatchedItems(getSectionLines(body, "완료 기준"), CHECKLIST_ITEM);
}

export function readPlanTasks(planBody: string): string[] {
  return getMatchedItems(getSectionLines(planBody, "할 일"), NUMBERED_ITEM);
}

// 엔진 shared/diff-report.js 가 읽는 줄과 모양이 같아야 한다.
export const TASK_LINE: RegExp = /^할 일: *(\d+)\/(\d+) *$/m;

export function getCommitBody(message: string): string {
  return message.split("\n").slice(1).join("\n");
}

export function readTaskNumber(message: string): number {
  const match: RegExpExecArray | null = TASK_LINE.exec(getCommitBody(message));
  if (match === null) {
    return 0;
  }
  return Number(match[1]);
}
