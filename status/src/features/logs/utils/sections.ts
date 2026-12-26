import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";
import { countErrorLines } from "@/features/logs/utils/logs";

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
const GIT_PATTERN: RegExp = /^(To |From |remote:|https?:\/\/\S+$|Switched to |Already up to date|branch '| \* (branch|\[new)|\s+[0-9a-f]{7,}\.\.[0-9a-f]{7,}\s)/;
const TEST_PATTERN: RegExp = /^(✔|ℹ|> |테스트 명령 종료 코드)/;
const STAGE_PATTERN: RegExp = /^(\d+)\/(\d+)\s/;
const REMOTE_PATTERN: RegExp = /^remote:\s*(.*)$/;
export const URL_LINE_PATTERN: RegExp = /^https?:\/\/\S+$/;

export interface SectionTitle {
  readonly stage: string | null;
  readonly title: string;
  readonly errorCount: number;
}

export function makeSectionTitle(section: LogSection): SectionTitle {
  const stage: RegExpExecArray | null = STAGE_PATTERN.exec(section.title);
  return {
    stage: stage === null ? null : `${stage[1]}/${stage[2]}`,
    title: stage === null ? section.title : section.title.slice(stage[0].length),
    errorCount: countErrorLines(section.lines),
  };
}

export function removeRemoteNotices(lines: readonly LogLine[]): LogLine[] {
  return lines.flatMap((line: LogLine): LogLine[] => {
    const remoteText: string | null = REMOTE_PATTERN.exec(line.text)?.[1].trim() ?? null;
    if (remoteText === null) {
      return [line];
    }
    return URL_LINE_PATTERN.test(remoteText) ? [{ ...line, text: remoteText }] : [];
  });
}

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
  if (GIT_PATTERN.test(text)) {
    return LineKind.GIT;
  }
  if (TEST_PATTERN.test(text)) {
    return LineKind.TEST;
  }
  return /[✓✗]/.test(text) ? LineKind.DECISION : LineKind.PLAIN;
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
  readonly lines: LogLine[];
  blockKind: BlockKind;
}

function makeHeadingSection(line: LogLine): OpenSection {
  const title: string = line.text.slice(SECTION_START.length).trim();
  return { title: title, lines: [line], blockKind: STAGE_PATTERN.test(title) ? BlockKind.STAGE : BlockKind.NAMED };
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

// 채점 결과 「✅ 통과」도 ✅ 로 시작하므로 Claude 호출의 끝은 「✅ 완료」로만 본다
function isClaudeEnd(line: LogLine): boolean {
  return line.text.startsWith("✅ 완료");
}

function getClaudeBlockKind(line: LogLine): BlockKind {
  return isClaudeEnd(line) ? BlockKind.CLAUDE_DONE : BlockKind.CLAUDE_OPEN;
}

function startClaudeCall(sections: OpenSection[], line: LogLine, callCount: number): void {
  const current: OpenSection | null = sections.at(-1) ?? null;
  const callTitle: string = `Claude 호출 ${callCount}`;
  if (current?.blockKind === BlockKind.NAMED && current.lines.length === 1) {
    current.title = `${current.title} · ${callTitle}`;
    current.blockKind = getClaudeBlockKind(line);
    current.lines.push(line);
    return;
  }
  // 단계 줄이 없던 옛 일꾼 로그는 계획 바로 다음 호출이 구현이다
  const isAfterPlan: boolean = callCount === 2 && sections.some((section: OpenSection): boolean => section.title.startsWith("계획"));
  sections.push({ title: isAfterPlan ? `구현 · ${callTitle}` : callTitle, lines: [line], blockKind: getClaudeBlockKind(line) });
}

function canJoinBlock(current: OpenSection, next: OpenSection): boolean {
  const isBlankLine: boolean = next.lines[0].text.trim() === "";
  const isPlainInNamed: boolean = current.blockKind === BlockKind.NAMED && next.blockKind === BlockKind.PLAIN;
  return isBlankLine || isPlainInNamed || current.blockKind === next.blockKind;
}

function addOutputLine(sections: OpenSection[], line: LogLine, lineKind: LineKind): void {
  const current: OpenSection | null = sections.at(-1) ?? null;
  const next: OpenSection = makeOutputSection(line, lineKind);
  if (current !== null && canJoinBlock(current, next)) {
    current.lines.push(line);
    return;
  }
  sections.push(next);
}

export function splitSections(lines: readonly LogLine[]): LogSection[] {
  const sections: OpenSection[] = [];
  let callCount: number = 0;
  for (const line of lines) {
    const lineKind: LineKind = getLineKind(line);
    const current: OpenSection | null = sections.at(-1) ?? null;
    if (lineKind === LineKind.SECTION) {
      sections.push(makeHeadingSection(line));
    } else if (current?.blockKind === BlockKind.CLAUDE_OPEN) {
      current.lines.push(line);
      current.blockKind = getClaudeBlockKind(line);
    } else if (line.text.startsWith("VERDICT:")) {
      sections.push({ title: "보고서", lines: [line], blockKind: current?.blockKind === BlockKind.STAGE ? BlockKind.STAGE : BlockKind.NAMED });
    } else if (current?.blockKind === BlockKind.STAGE) {
      current.lines.push(line);
    } else if (lineKind === LineKind.TOOL || lineKind === LineKind.SAID || isClaudeEnd(line)) {
      callCount += 1;
      startClaudeCall(sections, line, callCount);
    } else {
      addOutputLine(sections, line, lineKind);
    }
  }
  return sections.map((section: OpenSection): LogSection => ({ title: section.title, lines: section.lines }));
}

export function pickLastSections(sections: readonly LogSection[], max: number): LogSection[] {
  const picked: LogSection[] = [];
  let roomCount: number = max;
  for (const section of sections.toReversed()) {
    if (roomCount <= 0) {
      break;
    }
    const isCut: boolean = section.lines.length > roomCount;
    picked.unshift(isCut ? { title: `${section.title} (앞부분 잘림)`, lines: section.lines.slice(-roomCount) } : section);
    roomCount -= section.lines.length;
  }
  return picked;
}
