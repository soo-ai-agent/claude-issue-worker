import { countErrorLines } from "@/features/logs/utils/logs";
import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";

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

const SECTION_START: string = "── ";
const GIT_LINE_STARTS: string[] = ["To ", "From ", "remote:", "Switched to ", "Already up to date", "branch '", " * branch", " * [new"];
// 예: 「   0c8f190..d35ca74  claude/issue-7 -> claude/issue-7」
export const COMMIT_RANGE_PATTERN: RegExp = /^\s+[0-9a-f]{7,}\.\.([0-9a-f]{7,})\s/;
const TEST_LINE_STARTS: string[] = ["✔", "ℹ", "> ", "테스트 명령 종료 코드"];
// 예: 「2/4 계획 — 무엇을 어떻게 고칠지 정해요」
const STAGE_PATTERN: RegExp = /^(\d+)\/(\d+)\s/;
// 예: 「remote: Create a pull request for …」
const REMOTE_PATTERN: RegExp = /^remote:\s*(.*)$/;
export const URL_LINE_PATTERN: RegExp = /^https?:\/\/\S+$/;

export function getLineKind(line: LogLine): LineKind {
  const text: string = line.text;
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
  if (TEST_LINE_STARTS.some((start: string): boolean => text.startsWith(start))) {
    return LineKind.TEST;
  }
  if (text.includes("✓") || text.includes("✗")) {
    return LineKind.DECISION;
  }
  return LineKind.PLAIN;
}

function isGitLine(text: string): boolean {
  if (GIT_LINE_STARTS.some((start: string): boolean => text.startsWith(start))) {
    return true;
  }
  return URL_LINE_PATTERN.test(text) || COMMIT_RANGE_PATTERN.test(text);
}

export function removeRemoteNotices(lines: readonly LogLine[]): LogLine[] {
  const kept: LogLine[] = [];
  for (const line of lines) {
    const match: RegExpExecArray | null = REMOTE_PATTERN.exec(line.text);
    if (match === null) {
      kept.push(line);
      continue;
    }
    const remoteText: string = match[1].trim();
    if (URL_LINE_PATTERN.test(remoteText)) {
      kept.push({ ...line, text: remoteText });
    }
  }
  return kept;
}

export interface SectionTitle {
  stage: string | null;
  title: string;
  errorCount: number;
}

export function makeSectionTitle(section: LogSection): SectionTitle {
  const errorCount: number = countErrorLines(section.lines);
  const stage: RegExpExecArray | null = STAGE_PATTERN.exec(section.title);
  if (stage === null) {
    return { stage: null, title: section.title, errorCount };
  }
  const titleAfterStage: string = section.title.slice(stage[0].length);
  return { stage: `${stage[1]}/${stage[2]}`, title: titleAfterStage, errorCount };
}

enum BlockKind {
  STAGE = "stage",
  NAMED = "named",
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

export function splitSections(lines: readonly LogLine[]): LogSection[] {
  const sections: OpenSection[] = [];
  let callCount: number = 0;
  for (const line of lines) {
    const lineKind: LineKind = getLineKind(line);
    const current: OpenSection | undefined = sections.at(-1);
    if (lineKind === LineKind.SECTION) {
      sections.push(makeHeadingSection(line));
    } else if (current?.blockKind === BlockKind.CLAUDE_OPEN) {
      current.lines.push(line);
      current.blockKind = getClaudeBlockKind(line);
    } else if (line.text.startsWith("VERDICT:")) {
      const isInStage: boolean = current?.blockKind === BlockKind.STAGE;
      const blockKind: BlockKind = isInStage ? BlockKind.STAGE : BlockKind.NAMED;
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
  return sections.map((section: OpenSection) => ({ title: section.title, lines: section.lines }));
}

function makeHeadingSection(line: LogLine): OpenSection {
  const title: string = line.text.slice(SECTION_START.length).trim();
  const blockKind: BlockKind = STAGE_PATTERN.test(title) ? BlockKind.STAGE : BlockKind.NAMED;
  return { title, lines: [line], blockKind };
}

function getClaudeBlockKind(line: LogLine): BlockKind {
  return isClaudeEnd(line) ? BlockKind.CLAUDE_DONE : BlockKind.CLAUDE_OPEN;
}

// 채점 결과 「✅ 통과」도 ✅ 로 시작하므로 Claude 호출의 끝은 「✅ 완료」로만 본다
function isClaudeEnd(line: LogLine): boolean {
  return line.text.startsWith("✅ 완료");
}

function startClaudeCall(sections: OpenSection[], line: LogLine, callCount: number): void {
  const callTitle: string = `Claude 호출 ${callCount}`;
  const blockKind: BlockKind = getClaudeBlockKind(line);

  const current: OpenSection | undefined = sections.at(-1);
  if (current?.blockKind === BlockKind.NAMED && current.lines.length === 1) {
    current.title = `${current.title} · ${callTitle}`;
    current.blockKind = blockKind;
    current.lines.push(line);
    return;
  }

  const hasPlan: boolean = sections.some((section: OpenSection): boolean => section.title.startsWith("계획"));
  const isOldWorkerImplementCall: boolean = callCount === 2 && hasPlan;
  const title: string = isOldWorkerImplementCall ? `구현 · ${callTitle}` : callTitle;
  sections.push({ title, lines: [line], blockKind });
}

function addOutputLine(sections: OpenSection[], line: LogLine, lineKind: LineKind): void {
  const current: OpenSection | undefined = sections.at(-1);
  const next: OpenSection = makeOutputSection(line, lineKind);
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
  const isBlankLine: boolean = next.lines[0].text.trim() === "";
  if (isBlankLine || current.blockKind === next.blockKind) {
    return true;
  }
  return current.blockKind === BlockKind.NAMED && next.blockKind === BlockKind.PLAIN;
}

export function pickLastSections(sections: readonly LogSection[], max: number): LogSection[] {
  const picked: LogSection[] = [];
  let roomCount: number = max;
  for (const section of sections.toReversed()) {
    if (roomCount <= 0) {
      break;
    }
    if (section.lines.length > roomCount) {
      const lastLines: LogLine[] = section.lines.slice(-roomCount);
      picked.unshift({ title: `${section.title} (앞부분 잘림)`, lines: lastLines });
    } else {
      picked.unshift(section);
    }
    roomCount -= section.lines.length;
  }
  return picked;
}
