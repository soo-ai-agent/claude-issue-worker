function getSectionLines(text: string, title: string): string[] {
  const lines: string[] = [];
  let inSection: boolean = false;
  for (const line of text.split("\n")) {
    if (/^\s*#{1,6}\s/.test(line)) {
      inSection = line.replace(/^\s*#{1,6}\s*/, "").trim() === title;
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
  return getMatchedItems(getSectionLines(body, "완료 기준"), /^\s*[-*]\s+(?:\[.\])?\s*(.*)$/);
}

export function readPlanTasks(planBody: string): string[] {
  return getMatchedItems(getSectionLines(planBody, "할 일"), /^\s*\d+\.\s+(.+)$/);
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
