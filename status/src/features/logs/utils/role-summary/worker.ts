import { CREATED_PULL_PATTERN } from "@/features/logs/utils/base-issue";
import { type RoleSummary, findLastValue, getLastLine, makeCommitFact, makeToolErrorFact, readCommitTitles, readValues } from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types/log-fact";
import { StatusTone } from "@/types/status-tone";

// 예: 「── 계획을 세워요」, 「── 2/4 계획 — 무엇을 어떻게 고칠지 정해요」
const PLAN_STAGE_PATTERN: RegExp = /^── (\d+\/\d+ )?계획/;
// 예: 「To https://github.com/soo-ai-agent/agent-skills」
const PUSH_PATTERN: RegExp = /^To https?:\/\//;
// 예: 「→ Edit  src/cart.js」
const CHANGED_FILE_PATTERN: RegExp = /^→ (?:Edit|Write)\s+(\S+)/;

export function makeWorkerSummary(lines: readonly string[]): RoleSummary {
  return {
    facts: [makePlanFact(lines), makeCommitFact(readCommitTitles(lines)), makePullFact(lines), makePushFact(lines), makeToolErrorFact(lines)],
    handoff: getWorkerHandoff(lines),
  };
}

function makePlanFact(lines: readonly string[]): LogFact {
  if (lines.some((line: string): boolean => line.startsWith("⚠ 계획을 세우지 못했어요"))) {
    return { label: "계획", value: "못 세움", tone: StatusTone.FAILED };
  }
  if (lines.some((line: string): boolean => PLAN_STAGE_PATTERN.test(line))) {
    return { label: "계획", value: "세움", tone: StatusTone.OK };
  }
  return { label: "계획", value: "없음", tone: StatusTone.IDLE };
}

function makePullFact(lines: readonly string[]): LogFact {
  const pullNumber: string | null = findLastValue(lines, CREATED_PULL_PATTERN);
  if (pullNumber !== null) {
    return { label: "PR", value: `#${pullNumber} 생성`, tone: StatusTone.OK };
  }
  if (hasPushed(lines)) {
    return { label: "PR", value: "기존 PR 갱신", tone: StatusTone.OK };
  }
  return { label: "PR", value: "없음", tone: StatusTone.IDLE };
}

function makePushFact(lines: readonly string[]): LogFact {
  if (hasPushed(lines)) {
    return { label: "push", value: "올림", tone: StatusTone.OK };
  }
  return { label: "push", value: "안 함", tone: StatusTone.IDLE };
}

function hasPushed(lines: readonly string[]): boolean {
  return lines.some((line: string): boolean => PUSH_PATTERN.test(line));
}

function getWorkerHandoff(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => line.startsWith("테스터를 띄웠어요"))) {
    return "테스터에게 넘겼어요";
  }
  if (lines.some((line: string): boolean => line.startsWith("변경 없음") || line.includes("변경 없음 ("))) {
    return "변경이 없어 넘기지 않았어요";
  }
  // 테스터가 없으면 엔진은 로그에 아무 줄도 남기지 않고 리뷰어를 띄운다
  if (findLastValue(lines, CREATED_PULL_PATTERN) !== null || hasPushed(lines)) {
    return "리뷰어에게 넘겼어요";
  }
  return getLastLine(lines);
}

export function makeWorkerDoneText(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => line.startsWith("변경 없음"))) {
    return "살펴봤지만 코드는 바꾸지 않았어요.";
  }
  const commitCount: number = readCommitTitles(lines).length;
  if (commitCount === 0) {
    return "";
  }

  const sentences: string[] = [];
  const changedFiles: Set<string> = new Set(readValues(lines, CHANGED_FILE_PATTERN));
  if (changedFiles.size === 0) {
    sentences.push(`커밋 ${commitCount}개를 만들었어요.`);
  } else {
    sentences.push(`파일 ${changedFiles.size}개를 고쳐 커밋 ${commitCount}개를 만들었어요.`);
  }

  const pullNumber: string | null = findLastValue(lines, CREATED_PULL_PATTERN);
  if (pullNumber !== null) {
    sentences.push(`PR #${pullNumber} 을 열었어요.`);
  } else if (hasPushed(lines)) {
    sentences.push("PR 에 올렸어요.");
  }
  return sentences.join(" ");
}
