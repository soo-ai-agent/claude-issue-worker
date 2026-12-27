// 정리(일이 끝난 이슈와 PR 을 닫는 역할)의 로그에서 요약을 뽑는다
import { type RoleSummary, getLastLine } from "@/features/logs/utils/role-summary/shared";
import { StatusTone } from "@/types/shared";

// 예: 「issue #7: PR #8 이 병합돼 닫았어요」, 「PR #9: 이슈 #3 가 닫혀 닫고 브랜치 claude/issue-3 를 지웠어요」
const CLOSED_TARGET_PATTERN = /^(issue|PR) #(\d+).*(닫았어요|지웠어요)/;

const MAX_LISTED_TARGETS = 2;

interface ClosedTarget {
  isIssue: boolean;
  number: string;
  resultName: string;
}

export function makeCleanupSummary(lines: string[]): RoleSummary {
  const closedCount = lines.filter(
    (line) => line.includes("닫았어요") || line.includes("지웠어요"),
  ).length;
  const keptCount = lines.filter(
    (line) => line.includes("그대로 둬요") || line.includes("건너뜀"),
  ).length;
  const handoff = getCleanupHandoff(lines, closedCount);
  if (lines.length === 0) {
    return { facts: [], handoff };
  }
  return {
    facts: [
      {
        label: "닫음",
        value: `${closedCount}개`,
        tone: closedCount > 0 ? StatusTone.OK : StatusTone.IDLE,
      },
      { label: "그대로 둠", value: `${keptCount}개`, tone: StatusTone.IDLE },
    ],
    handoff,
  };
}

function getCleanupHandoff(lines: string[], closedCount: number): string {
  const targets = readClosedTargets(lines);
  if (targets.length > MAX_LISTED_TARGETS) {
    return `${targets.length}개 정리함`;
  }
  if (targets.length > 0) {
    const texts = targets.map(
      (target) => `${target.isIssue ? "이슈" : "PR"} #${target.number} ${target.resultName}`,
    );
    return texts.join(" · ");
  }
  if (closedCount > 0) {
    return `${closedCount}개 정리함`;
  }
  const hasWarning = lines.some((line) => line.startsWith("⚠"));
  return hasWarning ? getLastLine(lines) : "정리할 것 없음";
}

function readClosedTargets(lines: string[]): ClosedTarget[] {
  const targets: ClosedTarget[] = [];
  for (const line of lines) {
    const match = CLOSED_TARGET_PATTERN.exec(line);
    if (match !== null) {
      targets.push({
        isIssue: match[1] === "issue",
        number: match[2],
        resultName: match[3] === "닫았어요" ? "닫음" : "지움",
      });
    }
  }
  return targets;
}

export function makeCleanupDoneText(lines: string[]): string {
  const targets = readClosedTargets(lines);
  if (targets.length > 0) {
    const sentences = targets.map((target) =>
      target.isIssue
        ? `일이 끝난 이슈 #${target.number} 를 닫았어요.`
        : `이슈가 닫힌 PR #${target.number} 을 닫았어요.`,
    );
    return sentences.join(" ");
  }
  const hadNothingToClose = lines.some((line) => line.startsWith("정리할 것이 없어요"));
  return hadNothingToClose ? "끝난 일이 없어 정리한 것이 없어요." : "";
}
