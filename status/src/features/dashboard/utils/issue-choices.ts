import type { IssueChoices } from "@/features/dashboard/types";

const KIND_TITLE: string = "종류";
const AREA_TITLE: string = "분야";
// 엔진의 shared/issue-choices.ts 와 같은 형식을 읽는다
// 예: "## 종류", "### 분야"
const HEADING: RegExp = /^\s*#{1,6}\s+(.*?)\s*$/;
// 예: "- 백엔드" 에서 "- "
const BULLET: RegExp = /^\s*[-*]\s+/;
// 예: "```text"
const CODE_FENCE: RegExp = /^\s*```/;

export function readSettingNames(settingText: string): string[] {
  const names: string[] = settingText.split("\n").map((line: string): string => removeBullet(line).split(":")[0].trim());
  return names.filter((name: string): boolean => name !== "");
}

export function readIssueChoices(body: string): IssueChoices {
  const kinds: string[] = readNamesUnder(body, KIND_TITLE);
  return { kind: kinds[0] ?? "", areas: readNamesUnder(body, AREA_TITLE) };
}

export function writeIssueChoices(body: string, { kind, areas }: IssueChoices): string {
  const kindPart: string = makeSection(KIND_TITLE, kind);
  const areaPart: string = makeSection(AREA_TITLE, areas.join(", "));
  const rest: string = removeSection(removeSection(body, KIND_TITLE), AREA_TITLE);
  return `${kindPart}${areaPart}${rest.trimStart()}`;
}

function makeSection(title: string, text: string): string {
  return text === "" ? "" : `## ${title}\n\n${text}\n\n`;
}

function removeBullet(line: string): string {
  return line.replace(BULLET, "");
}

function readNamesUnder(body: string, title: string): string[] {
  const lines: string[] = body.split("\n");
  const start: number = findHeading(lines, title);
  if (start === -1) {
    return [];
  }
  const names: string[] = lines.slice(start + 1, findValueEnd(lines, start)).flatMap((line: string): string[] => removeBullet(line).split(","));
  return names.map((name: string): string => name.trim()).filter((name: string): boolean => name !== "");
}

function removeSection(body: string, title: string): string {
  const lines: string[] = body.split("\n");
  const start: number = findHeading(lines, title);
  if (start === -1) {
    return body;
  }
  const before: string[] = lines.slice(0, start);
  const after: string = lines.slice(findValueEnd(lines, start)).join("\n");
  return [...before, after.trimStart()].join("\n");
}

function findHeading(lines: readonly string[], title: string): number {
  let isInCode: boolean = false;
  for (const [index, line] of lines.entries()) {
    if (CODE_FENCE.test(line)) {
      isInCode = !isInCode;
    } else if (!isInCode && HEADING.exec(line)?.[1] === title) {
      return index;
    }
  }
  return -1;
}

// 고른 값은 제목 다음의 한 줄이나 목록 하나다. 그 뒤는 사람이 쓴 글이라 건드리지 않는다
function findValueEnd(lines: readonly string[], start: number): number {
  const first: number = lines.findIndex((line: string, index: number): boolean => index > start && line.trim() !== "");
  if (first === -1 || HEADING.test(lines[first])) {
    return start + 1;
  }
  let end: number = first + 1;
  while (BULLET.test(lines[first]) && end < lines.length && BULLET.test(lines[end])) {
    end += 1;
  }
  return end;
}
