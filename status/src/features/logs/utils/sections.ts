// 실행 로그의 줄을 접었다 펼 수 있는 구획으로 나눈다. 구획은 단계(「── 2/4 계획」), Claude 호출, git 출력 같은 묶음이다
import { countErrorLines } from "@/features/logs/utils/logs";
import type { LogLine, LogSection } from "@/features/logs/types";

export enum LineKind {
  TOOL = "tool",
  SAID = "said",
  DONE = "done",
  ERROR = "error",
  SECTION = "section",
  GIT = "git",
  TEST = "test",
  DECISION = "decision",
  PLAIN = "plain",
}

const SECTION_START = "── ";
const GIT_LINE_STARTS = [
  "To ",
  "From ",
  "remote:",
  "Switched to ",
  "Already up to date",
  "branch '",
  " * branch",
  " * [new",
];
// git push 와 git pull 의 출력. 예: 「   0c8f190..d35ca74  claude/issue-7 -> claude/issue-7」
const COMMIT_RANGE_PATTERN = /^\s+[0-9a-f]{7,}\.\.[0-9a-f]{7,}\s/;
const TEST_LINE_STARTS = ["✔", "ℹ", "> ", "테스트 명령 종료 코드"];
// 단계 제목의 앞부분. 예: 「2/4 계획 — 무엇을 어떻게 고칠지 정해요」
const STAGE_PATTERN = /^(\d+)\/(\d+)\s/;
// git push 뒤에 GitHub 이 보내는 안내. 예: 「remote: Create a pull request for …」
const REMOTE_PATTERN = /^remote:\s*(.*)$/;
export const URL_LINE_PATTERN = /^https?:\/\/\S+$/;

export function getLineKind(line: LogLine): LineKind {
  const text = line.text;
  if (line.isError || text.startsWith("✖")) {
    return LineKind.ERROR;
  }
  if (text.startsWith("→ ")) {
    return LineKind.TOOL;
  }
  if (text.startsWith("💬")) {
    return LineKind.SAID;
  }
  if (text.startsWith("✅")) {
    return LineKind.DONE;
  }
  if (text.startsWith(SECTION_START)) {
    return LineKind.SECTION;
  }
  if (isGitLine(text)) {
    return LineKind.GIT;
  }
  if (TEST_LINE_STARTS.some((start) => text.startsWith(start))) {
    return LineKind.TEST;
  }
  if (text.includes("✓") || text.includes("✗")) {
    return LineKind.DECISION;
  }
  return LineKind.PLAIN;
}

function isGitLine(text: string): boolean {
  if (GIT_LINE_STARTS.some((start) => text.startsWith(start))) {
    return true;
  }
  return URL_LINE_PATTERN.test(text) || COMMIT_RANGE_PATTERN.test(text);
}

// 「remote:」 줄은 주소만 남기고 빈 줄과 안내 문구는 뺀다
export function removeRemoteNotices(lines: LogLine[]): LogLine[] {
  const kept: LogLine[] = [];
  for (const line of lines) {
    const match = REMOTE_PATTERN.exec(line.text);
    if (match === null) {
      kept.push(line);
      continue;
    }
    const remoteText = match[1].trim();
    if (URL_LINE_PATTERN.test(remoteText)) {
      kept.push({ ...line, text: remoteText });
    }
  }
  return kept;
}

interface SectionTitle {
  // 예: 「2/4」. 단계가 아니면 null
  stage: string | null;
  title: string;
  errorCount: number;
}

export function makeSectionTitle(section: LogSection): SectionTitle {
  const errorCount = countErrorLines(section.lines);
  const stage = STAGE_PATTERN.exec(section.title);
  if (stage === null) {
    return { stage: null, title: section.title, errorCount };
  }
  const titleAfterStage = section.title.slice(stage[0].length);
  return { stage: `${stage[1]}/${stage[2]}`, title: titleAfterStage, errorCount };
}

// 구획의 종류에 따라 다음 줄을 어디까지 담을지가 다르다
enum BlockKind {
  // 「── 2/4 …」 단계. 다음 제목 줄까지 모두 담는다
  STAGE = "stage",
  // 번호 없는 제목(「── 계획을 세워요」)과 보고서
  NAMED = "named",
  // Claude 호출이 도는 중. 「✅ 완료」 줄까지 모두 담는다
  CLAUDE_OPEN = "claude-open",
  CLAUDE_DONE = "claude-done",
  GIT = "git",
  TEST = "test",
  PLAIN = "plain",
}

interface OpenSection {
  title: string;
  lines: LogLine[];
  blockKind: BlockKind;
}

// 줄을 위에서부터 읽으며 마지막 구획에 담거나 새 구획을 연다
export function splitSections(lines: LogLine[]): LogSection[] {
  const sections: OpenSection[] = [];
  let callCount = 0;
  for (const line of lines) {
    const lineKind = getLineKind(line);
    const current = sections.at(-1);
    if (lineKind === LineKind.SECTION) {
      sections.push(makeHeadingSection(line));
    } else if (current?.blockKind === BlockKind.CLAUDE_OPEN) {
      current.lines.push(line);
      current.blockKind = getClaudeBlockKind(line);
    } else if (line.text.startsWith("VERDICT:")) {
      const isInStage = current?.blockKind === BlockKind.STAGE;
      const blockKind = isInStage ? BlockKind.STAGE : BlockKind.NAMED;
      sections.push({ title: "보고서", lines: [line], blockKind });
    } else if (current?.blockKind === BlockKind.STAGE) {
      current.lines.push(line);
    } else if (lineKind === LineKind.TOOL || lineKind === LineKind.SAID || isClaudeEnd(line)) {
      callCount += 1;
      startClaudeCall(sections, line, callCount);
    } else {
      addOutputLine(sections, line, lineKind);
    }
  }
  return sections.map((section) => ({ title: section.title, lines: section.lines }));
}

function makeHeadingSection(line: LogLine): OpenSection {
  const title = line.text.slice(SECTION_START.length).trim();
  const blockKind = STAGE_PATTERN.test(title) ? BlockKind.STAGE : BlockKind.NAMED;
  return { title, lines: [line], blockKind };
}

function getClaudeBlockKind(line: LogLine): BlockKind {
  return isClaudeEnd(line) ? BlockKind.CLAUDE_DONE : BlockKind.CLAUDE_OPEN;
}

// 채점 결과 「✅ 통과」도 ✅ 로 시작하므로 Claude 호출의 끝은 「✅ 완료」로만 본다
function isClaudeEnd(line: LogLine): boolean {
  return line.text.startsWith("✅ 완료");
}

function startClaudeCall(sections: OpenSection[], line: LogLine, callCount: number) {
  const callTitle = `Claude 호출 ${callCount}`;
  const blockKind = getClaudeBlockKind(line);

  // 바로 위가 제목 줄뿐인 구획이면 새로 열지 않고 그 구획에 이어 담는다
  const current = sections.at(-1);
  if (current?.blockKind === BlockKind.NAMED && current.lines.length === 1) {
    current.title = `${current.title} · ${callTitle}`;
    current.blockKind = blockKind;
    current.lines.push(line);
    return;
  }

  // 단계 줄이 없던 옛 일꾼 로그는 계획 바로 다음 호출이 구현이다
  const hasPlan = sections.some((section) => section.title.startsWith("계획"));
  const title = callCount === 2 && hasPlan ? `구현 · ${callTitle}` : callTitle;
  sections.push({ title, lines: [line], blockKind });
}

function addOutputLine(sections: OpenSection[], line: LogLine, lineKind: LineKind) {
  const current = sections.at(-1);
  const next = makeOutputSection(line, lineKind);
  if (current !== undefined && canJoin(current, next)) {
    current.lines.push(line);
    return;
  }
  sections.push(next);
}

function makeOutputSection(line: LogLine, lineKind: LineKind): OpenSection {
  if (lineKind === LineKind.GIT) {
    return { title: "git 출력", lines: [line], blockKind: BlockKind.GIT };
  }
  if (lineKind === LineKind.TEST) {
    return { title: "테스트 출력", lines: [line], blockKind: BlockKind.TEST };
  }
  return { title: "진행", lines: [line], blockKind: BlockKind.PLAIN };
}

function canJoin(current: OpenSection, next: OpenSection): boolean {
  const isBlankLine = next.lines[0].text.trim() === "";
  if (isBlankLine || current.blockKind === next.blockKind) {
    return true;
  }
  return current.blockKind === BlockKind.NAMED && next.blockKind === BlockKind.PLAIN;
}

// 뒤에서부터 max 줄만 남긴다. 걸친 구획은 앞부분을 자르고 제목에 적는다
export function pickLastSections(sections: LogSection[], max: number): LogSection[] {
  const picked: LogSection[] = [];
  let roomCount = max;
  for (const section of sections.toReversed()) {
    if (roomCount <= 0) {
      break;
    }
    if (section.lines.length > roomCount) {
      const lastLines = section.lines.slice(-roomCount);
      picked.unshift({ title: `${section.title} (앞부분 잘림)`, lines: lastLines });
    } else {
      picked.unshift(section);
    }
    roomCount -= section.lines.length;
  }
  return picked;
}
