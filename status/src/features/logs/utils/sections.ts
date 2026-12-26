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

const GIT_PATTERN: RegExp = /^(To |From |remote:|https?:\/\/\S+$|Switched to |Already up to date|branch '| \* (branch|\[new)|\s+[0-9a-f]{7,}\.\.[0-9a-f]{7,}\s)/;
const TEST_PATTERN: RegExp = /^(✔|ℹ|> |테스트 명령 종료 코드)/;

export const STAGE_PATTERN: RegExp = /^(\d+)\/(\d+)\s/;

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
    errorCount: section.lines.filter((line: LogLine): boolean => line.isError).length,
  };
}

const REMOTE_PATTERN: RegExp = /^remote:\s*(.*)$/;

export function removeRemoteNotices(lines: readonly LogLine[]): LogLine[] {
  return lines.flatMap((line: LogLine): LogLine[] => {
    const rest: string | undefined = REMOTE_PATTERN.exec(line.text)?.[1];
    if (rest === undefined) {
      return [line];
    }
    return /^https?:\/\/\S+$/.test(rest.trim()) ? [{ ...line, text: rest.trim() }] : [];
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
  if (text.startsWith("── ")) {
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

function getBlockTitle(kind: LineKind): string {
  if (kind === LineKind.GIT) {
    return "git 출력";
  }
  return kind === LineKind.TEST ? "테스트 출력" : "진행";
}

interface OpenSection {
  title: string;
  readonly lines: LogLine[];
  blockKind: string;
}

export function splitSections(lines: readonly LogLine[]): LogSection[] {
  const sections: OpenSection[] = [];
  let callCount: number = 0;
  for (const line of lines) {
    const kind: LineKind = getLineKind(line);
    const current: OpenSection | null = sections.at(-1) ?? null;
    // 채점 결과 「✅ 통과」도 ✅ 로 시작하므로 Claude 호출의 끝은 「✅ 완료」로만 본다
    const isDone: boolean = line.text.startsWith("✅ 완료");
    const isClaude: boolean = kind === LineKind.TOOL || kind === LineKind.SAID || isDone;
    if (kind === LineKind.SECTION) {
      const title: string = line.text.slice(3).trim();
      sections.push({ title: title, lines: [line], blockKind: STAGE_PATTERN.test(title) ? "stage" : "named" });
      continue;
    }
    if (current?.blockKind !== "claude" && line.text.startsWith("VERDICT:")) {
      sections.push({ title: "보고서", lines: [line], blockKind: current?.blockKind === "stage" ? "stage" : "named" });
      continue;
    }
    if (current?.blockKind === "stage") {
      current.lines.push(line);
      continue;
    }
    if (current?.blockKind === "claude") {
      current.lines.push(line);
      if (isDone) {
        current.blockKind = "closed";
      }
      continue;
    }
    if (isClaude) {
      callCount += 1;
      if (current?.blockKind === "named" && current.lines.length === 1) {
        current.title = `${current.title} · Claude 호출 ${callCount}`;
        current.blockKind = isDone ? "closed" : "claude";
        current.lines.push(line);
      } else {
        // 단계 줄이 없던 옛 일꾼 로그는 계획 바로 다음 호출이 구현이다
        const isAfterPlan: boolean = callCount === 2 && sections.some((section: OpenSection): boolean => section.title.startsWith("계획"));
        sections.push({ title: `${isAfterPlan ? "구현 · " : ""}Claude 호출 ${callCount}`, lines: [line], blockKind: isDone ? "closed" : "claude" });
      }
      continue;
    }
    const blockKind: string = kind === LineKind.GIT || kind === LineKind.TEST ? kind : "plain";
    if (current !== null && (line.text.trim() === "" || current.blockKind === blockKind || (current.blockKind === "named" && blockKind === "plain"))) {
      current.lines.push(line);
      continue;
    }
    sections.push({ title: getBlockTitle(kind === LineKind.GIT || kind === LineKind.TEST ? kind : LineKind.PLAIN), lines: [line], blockKind: blockKind });
  }
  return sections.map((section: OpenSection): LogSection => ({ title: section.title, lines: section.lines }));
}

export function pickLastSections(sections: readonly LogSection[], max: number): LogSection[] {
  const picked: LogSection[] = [];
  let left: number = max;
  for (let index: number = sections.length - 1; index >= 0 && left > 0; index -= 1) {
    const section: LogSection = sections[index];
    picked.unshift(section.lines.length <= left
      ? section
      : { title: `${section.title} (앞부분 잘림)`, lines: section.lines.slice(-left) });
    left -= section.lines.length;
  }
  return picked;
}
