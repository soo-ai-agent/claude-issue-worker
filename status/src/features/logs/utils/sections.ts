import type { LogLine } from "@/features/logs/types/log-line";
import type { LogSection } from "@/features/logs/types/log-section";

/** 줄 종류입니다. 화면이 줄 앞 표시와 색을 고를 때 써요. */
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

// 엔진이 찍는 단계 머리줄 "── 1/4 준비 — …" 의 제목 부분
export const STAGE_PATTERN: RegExp = /^(\d+)\/(\d+)\s/;

/** 구획 머리에 그릴 값입니다. */
export interface SectionTitle {
  // 엔진의 단계 줄("1/4 준비 — …")이면 "1/4", 아니면 null
  readonly stage: string | null;
  // 단계 번호를 뗀 제목
  readonly title: string;
  readonly errorCount: number;
}

/** 구획 제목에서 단계 번호를 떼고, 구획 안 오류 줄을 세요. */
export function sectionTitleOf(section: LogSection): SectionTitle {
  const stage: RegExpExecArray | null = STAGE_PATTERN.exec(section.title);
  return {
    stage: stage === null ? null : `${stage[1]}/${stage[2]}`,
    title: stage === null ? section.title : section.title.slice(stage[0].length),
    errorCount: section.lines.filter((line: LogLine): boolean => line.isError).length,
  };
}

const REMOTE_PATTERN: RegExp = /^remote:\s*(.*)$/;

/**
 * git push 가 남기는 「remote:」 줄을 정리해요. 주소가 있는 줄은 주소만 남기고, 빈 줄과 안내 문구는 빼요.
 * 줄 번호는 그대로라 다운로드한 원문과 맞춰 볼 수 있어요.
 */
export function tidyRemoteLines(lines: readonly LogLine[]): LogLine[] {
  return lines.flatMap((line: LogLine): LogLine[] => {
    const rest: string | undefined = REMOTE_PATTERN.exec(line.text)?.[1];
    if (rest === undefined) {
      return [line];
    }
    return /^https?:\/\/\S+$/.test(rest.trim()) ? [{ ...line, text: rest.trim() }] : [];
  });
}

/** 엔진이 찍는 줄 머리(→, 💬, ✅, ──)와 git·테스트 출력 모양으로 종류를 가려요. 오류가 먼저예요. */
export function lineKind(line: LogLine): LineKind {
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

function blockTitle(kind: LineKind): string {
  if (kind === LineKind.GIT) {
    return "git 출력";
  }
  return kind === LineKind.TEST ? "테스트 출력" : "진행";
}

/** 나누는 동안의 구획입니다. 줄을 이어 붙이면서 제목과 묶음 종류가 바뀌어요. */
interface OpenSection {
  title: string;
  readonly lines: LogLine[];
  // 다음 줄을 이 구획에 이어 붙일지 정하는 묶음 종류. "stage", "named", "claude", "closed", "plain" 이나 줄 종류
  block: string;
}

/**
 * 줄을 접을 수 있는 구획으로 나눠요.
 * "── 제목" 줄, Claude 호출(→·💬 부터 ✅ 완료 까지), git·테스트 출력 덩어리마다 새 구획이에요.
 * 빈 줄은 앞 구획에 붙여요.
 */
export function splitSections(lines: readonly LogLine[]): LogSection[] {
  const sections: OpenSection[] = [];
  let calls: number = 0;
  for (const line of lines) {
    const kind: LineKind = lineKind(line);
    const current: OpenSection | null = sections.at(-1) ?? null;
    // Claude 호출의 끝은 엔진이 찍는 「✅ 완료」뿐이에요. 채점 결과 「✅ 통과」 같은 줄은 호출이 아니에요
    const isDone: boolean = line.text.startsWith("✅ 완료");
    const isClaude: boolean = kind === LineKind.TOOL || kind === LineKind.SAID || isDone;
    if (kind === LineKind.SECTION) {
      const title: string = line.text.slice(3).trim();
      // "── 2/4 계획" 같은 단계 줄은 다음 단계 줄까지 모든 줄을 담아요
      sections.push({ title: title, lines: [line], block: STAGE_PATTERN.test(title) ? "stage" : "named" });
      continue;
    }
    // 테스터·리뷰어가 ✅ 완료 뒤에 남기는 보고서. 단계 안에서도 따로 상자로 떼고, 다음 단계 줄까지 담아요
    if (current?.block !== "claude" && line.text.startsWith("VERDICT:")) {
      sections.push({ title: "보고서", lines: [line], block: current?.block === "stage" ? "stage" : "named" });
      continue;
    }
    if (current?.block === "stage") {
      current.lines.push(line);
      continue;
    }
    if (current?.block === "claude") {
      // Claude 가 도는 동안 섞여 나온 git 출력·오류도 그 호출에 둬요
      current.lines.push(line);
      if (isDone) {
        current.block = "closed";
      }
      continue;
    }
    if (isClaude) {
      calls += 1;
      // 바로 앞이 "── 계획을 세워요" 한 줄뿐이면 그 제목에 이어 붙여요
      if (current?.block === "named" && current.lines.length === 1) {
        current.title = `${current.title} · Claude 호출 ${calls}`;
        current.block = isDone ? "closed" : "claude";
        current.lines.push(line);
      } else {
        // 단계 줄이 없던 예전 일꾼 로그: 계획 바로 다음 호출이 구현이에요
        const afterPlan: boolean = calls === 2 && sections.some((section: OpenSection): boolean => section.title.startsWith("계획"));
        sections.push({ title: `${afterPlan ? "구현 · " : ""}Claude 호출 ${calls}`, lines: [line], block: isDone ? "closed" : "claude" });
      }
      continue;
    }
    const block: string = kind === LineKind.GIT || kind === LineKind.TEST ? kind : "plain";
    if (current !== null && (line.text.trim() === "" || current.block === block || (current.block === "named" && block === "plain"))) {
      current.lines.push(line);
      continue;
    }
    sections.push({ title: blockTitle(kind === LineKind.GIT || kind === LineKind.TEST ? kind : LineKind.PLAIN), lines: [line], block: block });
  }
  return sections.map((section: OpenSection): LogSection => ({ title: section.title, lines: section.lines }));
}

/**
 * 뒤에서부터 max 줄이 차도록 구획을 골라요. 걸친 구획은 뒷부분만 남기고 제목에 「(앞부분 잘림)」을 붙여요.
 * 전체 줄로 나눈 뒤 자르니 호출 번호와 구획 제목이 그대로예요.
 */
export function lastSections(sections: readonly LogSection[], max: number): LogSection[] {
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
