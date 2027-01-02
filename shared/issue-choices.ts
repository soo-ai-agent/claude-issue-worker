import fs from "node:fs";

interface Choice {
  name: string;
  detail: string;
}

// 대시보드의 status/src/features/dashboard/utils/issue-choices.ts 와 같은 형식을 읽는다
// 예: "## 종류", "### 분야"
const HEADING: RegExp = /^\s*#{1,6}\s+(.*?)\s*$/;
// 예: "- 백엔드" 에서 "- "
const BULLET: RegExp = /^\s*[-*]\s+/;
// 예: "```text"
const CODE_FENCE: RegExp = /^\s*```/;

function removeBullet(line: string): string {
  return line.replace(BULLET, "").trim();
}

// 설정의 한 줄은 「이름: 내용」이다. 같은 이름이 또 나오면 뒤의 것을 쓴다
function readChoices(defaultFile: string, settingText: string): Choice[] {
  const defaultText: string = fs.readFileSync(`${import.meta.dirname}/${defaultFile}`, "utf8");
  const details: Map<string, string> = new Map<string, string>();
  for (const line of `${defaultText}\n${settingText}`.split("\n")) {
    const [name, ...detailParts]: string[] = removeBullet(line).split(":");
    if (name.trim() !== "") {
      details.set(name.trim(), detailParts.join(":").trim());
    }
  }
  return [...details].map(([name, detail]: [string, string]): Choice => ({ name, detail }));
}

// 뒤에 오는 이슈 대화나 결과 보고에 같은 제목이 있어도 처음 나온 이슈 본문의 것을 쓴다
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

function readNamesUnder(text: string, title: string): string[] {
  const lines: string[] = text.split("\n");
  const start: number = findHeading(lines, title);
  if (start === -1) {
    return [];
  }
  const names: string[] = lines
    .slice(start + 1, findValueEnd(lines, start))
    .flatMap((line: string): string[] => removeBullet(line).split(","));
  return names.map((name: string): string => name.trim());
}

// 고른 값은 제목 다음의 한 줄이나 목록 하나다
function findValueEnd(lines: readonly string[], start: number): number {
  const first: number = lines.findIndex(
    (line: string, index: number): boolean => index > start && line.trim() !== "",
  );
  if (first === -1 || HEADING.test(lines[first])) {
    return start + 1;
  }
  let end: number = first + 1;
  while (BULLET.test(lines[first]) && end < lines.length && BULLET.test(lines[end])) {
    end += 1;
  }
  return end;
}

function pickChoices(choices: readonly Choice[], text: string, title: string): Choice[] {
  return readNamesUnder(text, title).flatMap((name: string): Choice[] =>
    choices.filter((choice: Choice): boolean => choice.name === name),
  );
}

function makeLine({ name, detail }: Choice): string {
  return detail === "" ? `- ${name}` : `- ${name}: ${detail}`;
}

const NO_CHOICE: Choice = { name: "", detail: "" };

function makeAnswer(question: string): string {
  const kinds: Choice[] = readChoices("issue-kinds.txt", process.env.CLAUDE_ISSUE_KINDS ?? "");
  const areas: Choice[] = readChoices("issue-areas.txt", process.env.CLAUDE_ISSUE_AREAS ?? "");
  if (question === "kind-list") {
    return kinds.map(makeLine).join("\n");
  }
  if (question === "area-list") {
    return areas.map((area: Choice): string => `- ${area.name}`).join("\n");
  }

  const text: string = fs.readFileSync(0, "utf8");
  const kind: Choice = pickChoices(kinds, text, "종류")[0] ?? NO_CHOICE;
  switch (question) {
    case "kind":
      return kind.name;
    case "kind-rule":
      return kind.detail;
    case "area-skills":
      return pickChoices(areas, text, "분야")
        .map((area: Choice): string => area.detail)
        .filter((skills: string): boolean => skills !== "")
        .join(",");
    default:
      throw new Error(`모르는 항목이에요: ${question}`);
  }
}

process.stdout.write(makeAnswer(process.argv[2]));
