import { findLastMatch, getLastLine } from "@/features/logs/utils/role-summary/shared";
import type { RoleSummary } from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types";
import { StatusTone } from "@/types/shared";

// 예: 「PR #8: CI success — 검사 성공 3 · 대기 0」, 옛 로그는 「PR #8 CI success」
const CI_RESULT_PATTERN = /^PR #(\d+):? CI (\w+)/;
// 예: 「한도 라벨 1건, CI 대기(claude-ci) 2건을 봐요 — PR 뒤 자동화 on」
const START_PATTERN = /^한도 라벨 (\d+)건, CI 대기\S* (\d+)건을 봐요/;
// 예: 「PR #9: 고치기 요청을 남겼어요」, 「⚠ PR #9: 병합하지 못했어요(405)」
const PULL_LINE_PATTERN = /^(?:⚠ )?PR #(\d+)/;
// 예: 「#17: 한도 리셋 시각 12-20 09:00 전이라 기다려요」. 이슈일 수도 PR 일 수도 있다
const LIMIT_LINE_PATTERN = /^#(\d+): 한도 리셋/;
// 예: 「PR #9: 」, 「⚠ PR #9: 」
const ACTION_START_PATTERN = /^⚠?\s*(PR )?#\d+: /;

const ACTION_WORDS = ["병합했어요", "claude-passed 를 붙여요", "고치기 요청", "멈춤", "다시 돌렸어요", "기다려요", "다음에 봐요"];

export function makeWatchSummary(lines: string[]): RoleSummary {
  const facts: LogFact[] = [];

  const ciResults = readCiResults(lines);
  if (ciResults.length > 0) {
    facts.push({ label: "자동 검사", value: ciResults.join(", "), tone: getCiTone(ciResults) });
  }

  const passedGates = lines.filter((line) => line.includes("관문 ✓")).length;
  const failedGates = lines.filter((line) => line.includes("관문 ✗")).length;
  if (passedGates + failedGates > 0) {
    facts.push({
      label: "관문",
      value: `✓ ${passedGates} · ✗ ${failedGates}`,
      tone: failedGates === 0 ? StatusTone.OK : StatusTone.WAITING,
    });
  }

  const lastAction = lines.findLast((line) => ACTION_WORDS.some((word) => line.includes(word)));
  if (lastAction === undefined) {
    return { facts, handoff: getNoActionHandoff(lines, ciResults) };
  }
  const isFailed = lastAction.includes("멈춤") || lastAction.includes("못했어요");
  facts.push({
    label: "마지막 조치",
    value: lastAction.replace(ACTION_START_PATTERN, ""),
    tone: isFailed ? StatusTone.FAILED : StatusTone.OK,
  });
  return { facts, handoff: getActionHandoff(lastAction) };
}

function readCiResults(lines: string[]): string[] {
  const results: string[] = [];
  for (const line of lines) {
    const match = CI_RESULT_PATTERN.exec(line);
    if (match !== null) {
      results.push(`#${match[1]} ${match[2]}`);
    }
  }
  return results;
}

function getCiTone(ciResults: string[]): StatusTone {
  if (ciResults.some((result) => result.endsWith("failure"))) {
    return StatusTone.FAILED;
  }
  const isAllPassed = ciResults.every((result) => result.endsWith("success"));
  return isAllPassed ? StatusTone.OK : StatusTone.WAITING;
}

function getActionHandoff(action: string): string {
  const limitMatch = LIMIT_LINE_PATTERN.exec(action);
  if (limitMatch !== null) {
    const isRestarted = action.includes("다시 돌렸어요");
    return isRestarted ? `#${limitMatch[1]} 의 멈춘 일을 다시 돌림` : `#${limitMatch[1]} 사용량 한도가 풀리기를 기다림`;
  }
  const pullMatch = /#(\d+)/.exec(action);
  const pullName = pullMatch === null ? "PR #?" : `PR #${pullMatch[1]}`;
  if (action.includes("병합했어요")) {
    return `${pullName} 병합함`;
  }
  if (action.includes("고치기 요청")) {
    return `${pullName} → 일꾼에게(자동 검사 고치기)`;
  }
  if (action.includes("claude-passed") || action.includes("멈춤")) {
    return `${pullName} → 사람에게(병합 결정)`;
  }
  return `${pullName} 자동 검사 기다림`;
}

function getNoActionHandoff(lines: string[], ciResults: string[]): string {
  if (ciResults.length > 0) {
    return `자동 검사 · ${ciResults.join(", ")}`;
  }
  const start = findLastMatch(lines, START_PATTERN);
  if (start === null) {
    return getLastLine(lines);
  }
  const limitCount = start[1];
  const ciCount = start[2];
  if (limitCount === "0" && ciCount === "0") {
    return "자동 검사 대기 없음";
  }
  return `한도 라벨 ${limitCount}건 · 자동 검사 대기 ${ciCount}건`;
}

export function makeWatchDoneText(lines: string[]): string {
  const sentenceByPull = new Map<string, string>();
  for (const line of lines) {
    const pullMatch = PULL_LINE_PATTERN.exec(line);
    if (pullMatch === null) {
      continue;
    }
    const pullNumber = pullMatch[1];
    const sentence = makeActionSentence(line, pullNumber);
    if (sentence !== null) {
      sentenceByPull.set(pullNumber, sentence);
    }
  }
  if (sentenceByPull.size > 0) {
    return [...sentenceByPull.values()].join(" ");
  }

  const hadNothingToWatch = lines.some((line) => {
    const start = START_PATTERN.exec(line);
    return start !== null && start[1] === "0" && start[2] === "0";
  });
  return hadNothingToWatch ? "지켜볼 PR 이 없었어요." : "";
}

function makeActionSentence(line: string, pullNumber: string): string | null {
  if (line.includes("병합했어요")) {
    return `PR #${pullNumber} 이 자동 검사를 통과해 병합했어요.`;
  }
  if (line.includes("병합하지 못했어요")) {
    return `PR #${pullNumber} 을 병합하지 못해 사람에게 넘겼어요.`;
  }
  if (line.includes("멈춤")) {
    return `PR #${pullNumber} 은 자동 검사가 계속 실패해 사람에게 넘겼어요.`;
  }
  if (line.includes("고치기 요청")) {
    return `PR #${pullNumber} 의 자동 검사가 실패해 일꾼에게 고쳐 달라고 했어요.`;
  }
  if (line.includes("claude-passed 를 붙여요")) {
    return `PR #${pullNumber} 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.`;
  }
  if (line.includes("CI pending") || line.includes("다음에 봐요")) {
    return `PR #${pullNumber} 의 자동 검사가 끝나기를 기다렸어요.`;
  }
  return null;
}
