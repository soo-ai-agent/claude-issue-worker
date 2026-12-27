import { RoleKey } from "@/config/engine";
import type { LogFact } from "@/features/logs/types/log-fact";
import type { LogSummary } from "@/features/logs/types/log-summary";
import { CLOSED_TARGET_PATTERN, CREATED_PULL_PATTERN, PASS_COUNT_PATTERN, PUSH_PATTERN, STARTED_ISSUE_PATTERN, TEST_EXIT_CODE_PATTERN, VERDICT_PATTERN, countFindings, countMatches, findLastMatch, findLastValue, getLastLine, hasLine, readCommitTitles, readValues } from "@/features/logs/utils/engine-line";
import { isPeriodicRole } from "@/features/logs/utils/rows";
import { StatusTone } from "@/types/status-tone";

type LogDraft = Omit<LogSummary, "fromLog">;

const PLAN_STAGE_PATTERN = /^── (\d+\/\d+ )?계획/;
const FAIL_COUNT_PATTERN = /^ℹ fail (\d+)/;
const REPORT_COMMIT_PATTERN = /^- 커밋: `?([^`]+)`?/;
const PUSHED_HASH_PATTERN = /^\s+[0-9a-f]{7,}\.\.([0-9a-f]{7,})\s/;
const DISPATCH_TOTAL_PATTERN = /^검사 (\d+)건, 착수 (\d+)건, 질문 (\d+)건/;
const SKIPPED_NOT_ASKED_PATTERN = /건너뜀(?! — 완료 기준이 없어 질문)/;
const CI_RESULT_PATTERN = /^PR #(\d+):? CI (\w+)/;
const WATCH_START_PATTERN = /^한도 라벨 (\d+)건, CI 대기\S* (\d+)건을 봐요/;
const WATCH_ACTION_PATTERN = /병합했어요|claude-passed 를 붙여요|고치기 요청|멈춤|다시 돌렸어요|기다려요|다음에 봐요/;
const WATCH_ACTION_START_PATTERN = /^⚠?\s*(PR )?#\d+: /;
const NOISE_LINE_PATTERN = /^(remote:|To https?:\/\/|\s|branch '|✅ 완료|── )/;

const SHORT_LENGTH = 28;
const MAX_LISTED_COUNT = 2;

function makeFact(label: string, value: string, tone: StatusTone): LogFact {
  return { label: label, value: value, tone: tone };
}

function makeToolErrorFact(lines: readonly string[]): LogFact {
  const count = countMatches(lines, /^⚠ 도구 오류/);
  return makeFact("도구 오류", `${count}번`, count === 0 ? StatusTone.OK : StatusTone.WAITING);
}

function makeVerdictFacts(verdict: string | null, goodVerdict: string): LogFact[] {
  if (verdict === null) {
    return [];
  }
  return [makeFact("판정", verdict, verdict === goodVerdict ? StatusTone.OK : StatusTone.FAILED)];
}

function makeCommitFact(titles: readonly string[]): LogFact {
  if (titles.length === 0) {
    return makeFact("커밋", "없음", StatusTone.IDLE);
  }
  return makeFact("커밋", `${titles.length}개 · ${titles[titles.length - 1]}`, StatusTone.OK);
}

function joinTexts(texts: readonly string[]): string {
  return texts.filter((text) => text !== "").join(" · ");
}

function makePlanFact(lines: readonly string[]): LogFact {
  if (hasLine(lines, /^⚠ 계획을 세우지 못했어요/)) {
    return makeFact("계획", "못 세움", StatusTone.FAILED);
  }
  if (hasLine(lines, PLAN_STAGE_PATTERN)) {
    return makeFact("계획", "세움", StatusTone.OK);
  }
  return makeFact("계획", "없음", StatusTone.IDLE);
}

function makePullFact(lines: readonly string[]): LogFact {
  const pullNumber = findLastValue(lines, CREATED_PULL_PATTERN);
  if (pullNumber !== null) {
    return makeFact("PR", `#${pullNumber} 생성`, StatusTone.OK);
  }
  if (hasLine(lines, PUSH_PATTERN)) {
    return makeFact("PR", "기존 PR 갱신", StatusTone.OK);
  }
  return makeFact("PR", "없음", StatusTone.IDLE);
}

function makePushFact(lines: readonly string[]): LogFact {
  return hasLine(lines, PUSH_PATTERN) ? makeFact("push", "올림", StatusTone.OK) : makeFact("push", "안 함", StatusTone.IDLE);
}

function getWorkHandoff(lines: readonly string[]): string {
  if (hasLine(lines, /^테스터를 띄웠어요/)) {
    return "테스터에게 넘겼어요";
  }
  if (hasLine(lines, /^변경 없음|변경 없음 \(/)) {
    return "변경이 없어 넘기지 않았어요";
  }
  // 테스터가 없으면 엔진은 로그에 아무 줄도 남기지 않고 리뷰어를 띄운다
  if (hasLine(lines, CREATED_PULL_PATTERN) || hasLine(lines, PUSH_PATTERN)) {
    return "리뷰어에게 넘겼어요";
  }
  return getLastLine(lines);
}

function makeWorkSummary(lines: readonly string[]): LogDraft {
  return {
    facts: [makePlanFact(lines), makeCommitFact(readCommitTitles(lines)), makePullFact(lines), makePushFact(lines), makeToolErrorFact(lines)],
    handoff: getWorkHandoff(lines),
  };
}

function makeTestCountFacts(lines: readonly string[]): LogFact[] {
  const passCount = findLastValue(lines, PASS_COUNT_PATTERN);
  const failCount = findLastValue(lines, FAIL_COUNT_PATTERN);
  if (passCount === null && failCount === null) {
    return [];
  }
  const hasFailure = failCount !== null && failCount !== "0";
  return [makeFact("테스트", `통과 ${passCount ?? "?"} · 실패 ${failCount ?? "?"}`, hasFailure ? StatusTone.FAILED : StatusTone.OK)];
}

function makeExitCodeFacts(lines: readonly string[]): LogFact[] {
  const exitCode = findLastValue(lines, TEST_EXIT_CODE_PATTERN);
  if (exitCode === null) {
    return [];
  }
  return [makeFact("종료 코드", exitCode, exitCode === "0" ? StatusTone.OK : StatusTone.FAILED)];
}

function makeTestCommitFact(lines: readonly string[]): LogFact {
  const commit = findLastValue(lines, REPORT_COMMIT_PATTERN) ?? findLastValue(lines, PUSHED_HASH_PATTERN);
  return commit === null ? makeFact("테스트 커밋", "없음", StatusTone.IDLE) : makeFact("테스트 커밋", commit, StatusTone.OK);
}

function getTestHandoff(lines: readonly string[]): string {
  if (hasLine(lines, /리뷰어를 띄웠어요/)) {
    return "리뷰어에게 넘겼어요";
  }
  if (hasLine(lines, /^재작업 트리거됨/)) {
    return "일꾼에게 다시 맡겼어요";
  }
  if (hasLine(lines, /^diff 없음/)) {
    return "diff 가 없어 넘기지 않았어요";
  }
  if (hasLine(lines, /^⚠️|재작업을 띄우지 않아요/)) {
    return "멈췄어요 — 사람이 봐야 해요";
  }
  return getLastLine(lines);
}

function makeTestSummary(lines: readonly string[]): LogDraft {
  const verdict = findLastValue(lines, VERDICT_PATTERN);
  return {
    facts: [...makeVerdictFacts(verdict, "PASSED"), ...makeTestCountFacts(lines), ...makeExitCodeFacts(lines), makeTestCommitFact(lines)],
    handoff: getTestHandoff(lines),
  };
}

function makeFindingFacts(lines: readonly string[]): LogFact[] {
  const count = countFindings(lines);
  if (count === null) {
    return [];
  }
  return [makeFact("지적", `${count}개`, count === 0 ? StatusTone.OK : StatusTone.WAITING)];
}

function getReviewHandoff(lines: readonly string[], verdict: string | null): string {
  if (hasLine(lines, /^재작업 트리거됨/)) {
    return "일꾼에게 다시 맡겼어요";
  }
  if (hasLine(lines, /^⚠️|사람에게 넘김/)) {
    return "멈췄어요 — 사람이 봐야 해요";
  }
  if (verdict === "APPROVED") {
    return "지켜보기에게 넘겼어요(CI 확인)";
  }
  if (hasLine(lines, /^테스터가 먼저 돌아요/)) {
    return "테스터가 먼저 돌아요";
  }
  if (hasLine(lines, /^diff 없음/)) {
    return "diff 가 없어 넘기지 않았어요";
  }
  return getLastLine(lines);
}

function makeReviewSummary(lines: readonly string[]): LogDraft {
  const verdict = findLastValue(lines, VERDICT_PATTERN);
  return {
    facts: [...makeVerdictFacts(verdict, "APPROVED"), ...makeFindingFacts(lines)],
    handoff: getReviewHandoff(lines, verdict),
  };
}

function makeStartedText(issueNumbers: readonly string[], startedCount: number): string {
  if (issueNumbers.length > 0 && issueNumbers.length <= MAX_LISTED_COUNT) {
    return `이슈 ${issueNumbers.map((issueNumber) => `#${issueNumber}`).join(", ")} 착수`;
  }
  return startedCount > 0 ? `착수 ${startedCount}건` : "";
}

function makeDispatchSummary(lines: readonly string[]): LogDraft {
  const total = findLastMatch(lines, DISPATCH_TOTAL_PATTERN);
  const startedIssues = readValues(lines, STARTED_ISSUE_PATTERN);
  const startedCount = total === null ? startedIssues.length : Number(total[2]);
  const askedCount = total === null ? countMatches(lines, /질문했어요/) : Number(total[3]);
  const skippedCount = countMatches(lines, SKIPPED_NOT_ASKED_PATTERN);

  const resultText = joinTexts([
    makeStartedText(startedIssues, startedCount),
    skippedCount > 0 ? `건너뜀 ${skippedCount}건` : "",
    askedCount > 0 ? `질문 ${askedCount}건` : "",
  ]);
  const hasChecked = total !== null || hasLine(lines, /이슈 \d+개를 봐요/);
  const emptyText = hasChecked ? "맡을 이슈 없음" : getLastLine(lines);
  return {
    facts: [
      ...(total === null ? [] : [makeFact("검사", `${total[1]}건`, StatusTone.IDLE)]),
      makeFact("착수", `${startedCount}건`, startedCount > 0 ? StatusTone.OK : StatusTone.IDLE),
      makeFact("건너뜀", `${skippedCount}건`, StatusTone.IDLE),
      makeFact("질문", `${askedCount}건`, StatusTone.IDLE),
    ],
    handoff: resultText === "" ? emptyText : resultText,
  };
}

function readCiResults(lines: readonly string[]): string[] {
  return lines.flatMap((line): string[] => {
    const match = CI_RESULT_PATTERN.exec(line);
    return match === null ? [] : [`#${match[1]} ${match[2]}`];
  });
}

function getCiTone(ciResults: readonly string[]): StatusTone {
  if (ciResults.some((result) => result.endsWith("failure"))) {
    return StatusTone.FAILED;
  }
  return ciResults.every((result) => result.endsWith("success")) ? StatusTone.OK : StatusTone.WAITING;
}

function makeCiFacts(ciResults: readonly string[]): LogFact[] {
  return ciResults.length === 0 ? [] : [makeFact("CI", ciResults.join(", "), getCiTone(ciResults))];
}

function makeGateFacts(lines: readonly string[]): LogFact[] {
  const passedCount = countMatches(lines, /관문 ✓/);
  const failedCount = countMatches(lines, /관문 ✗/);
  if (passedCount + failedCount === 0) {
    return [];
  }
  return [makeFact("관문", `✓ ${passedCount} · ✗ ${failedCount}`, failedCount === 0 ? StatusTone.OK : StatusTone.WAITING)];
}

function makeActionFact(action: string): LogFact {
  const isFailed = /멈춤|못했어요/.test(action);
  return makeFact("마지막 조치", action.replace(WATCH_ACTION_START_PATTERN, ""), isFailed ? StatusTone.FAILED : StatusTone.OK);
}

function getActionHandoff(action: string): string {
  const pullName = `PR #${/#(\d+)/.exec(action)?.[1] ?? "?"}`;
  if (action.includes("병합했어요")) {
    return `${pullName} 병합함`;
  }
  if (action.includes("고치기 요청")) {
    return `${pullName} → 일꾼에게(CI 고치기)`;
  }
  if (action.includes("claude-passed") || action.includes("멈춤")) {
    return `${pullName} → 사람에게(병합 결정)`;
  }
  if (action.includes("다시 돌렸어요")) {
    return `${pullName} CI 다시 돌림`;
  }
  return `${pullName} CI 기다림`;
}

function getNoActionHandoff(lines: readonly string[], ciResults: readonly string[]): string {
  if (ciResults.length > 0) {
    return `CI 확인 · ${ciResults.join(", ")}`;
  }
  const start = findLastMatch(lines, WATCH_START_PATTERN);
  if (start === null) {
    return getLastLine(lines);
  }
  const limitCount = start[1];
  const ciCount = start[2];
  return limitCount === "0" && ciCount === "0" ? "CI 대기 없음" : `한도 라벨 ${limitCount}건 · CI 대기 ${ciCount}건`;
}

function makeWatchSummary(lines: readonly string[]): LogDraft {
  const ciResults = readCiResults(lines);
  const facts: LogFact[] = [...makeCiFacts(ciResults), ...makeGateFacts(lines)];
  const lastAction = findLastMatch(lines, WATCH_ACTION_PATTERN)?.input ?? null;
  if (lastAction === null) {
    return { facts: facts, handoff: getNoActionHandoff(lines, ciResults) };
  }
  return { facts: [...facts, makeActionFact(lastAction)], handoff: getActionHandoff(lastAction) };
}

function readClosedTexts(lines: readonly string[]): string[] {
  return lines.flatMap((line): string[] => {
    const match = CLOSED_TARGET_PATTERN.exec(line);
    if (match === null) {
      return [];
    }
    const kindName = match[1] === "issue" ? "이슈" : "PR";
    const resultName = match[3] === "닫았어요" ? "닫음" : "지움";
    return [`${kindName} #${match[2]} ${resultName}`];
  });
}

function getCleanupHandoff(lines: readonly string[], closedCount: number): string {
  const closedTexts = readClosedTexts(lines);
  if (closedTexts.length > MAX_LISTED_COUNT) {
    return `${closedTexts.length}개 정리함`;
  }
  if (closedTexts.length > 0) {
    return joinTexts(closedTexts);
  }
  if (closedCount > 0) {
    return `${closedCount}개 정리함`;
  }
  return hasLine(lines, /^⚠/) ? getLastLine(lines) : "정리할 것 없음";
}

function makeCleanupSummary(lines: readonly string[]): LogDraft {
  const closedCount = countMatches(lines, /닫았어요|지웠어요/);
  const keptCount = countMatches(lines, /그대로 둬요|건너뜀/);
  const facts: LogFact[] = [
    makeFact("닫음", `${closedCount}개`, closedCount > 0 ? StatusTone.OK : StatusTone.IDLE),
    makeFact("그대로 둠", `${keptCount}개`, StatusTone.IDLE),
  ];
  return { facts: lines.length === 0 ? [] : facts, handoff: getCleanupHandoff(lines, closedCount) };
}

function makeShortText(text: string): string {
  const plain = text.replace(/[`*#]/g, "").replace(/\s+/g, " ").replace(/…$/, "").trim();
  return plain.length > SHORT_LENGTH ? `${plain.slice(0, SHORT_LENGTH).trimEnd()}…` : plain;
}

function makeClaudeSummary(lines: readonly string[]): LogDraft {
  const commitTitles = readCommitTitles(lines);
  const lastSaidText = makeShortText(findLastValue(lines, /^💬 (.+)$/) ?? "");
  const resultText = joinTexts([commitTitles.length > 0 ? `커밋 ${commitTitles.length}개` : "", lastSaidText]);
  const usefulLines = lines.filter((line) => !NOISE_LINE_PATTERN.test(line));
  return {
    facts: [
      makeFact("Claude 호출", `${countMatches(lines, /^✅ 완료/)}번`, StatusTone.IDLE),
      makeFact("도구 호출", `${countMatches(lines, /^→ /)}번`, StatusTone.IDLE),
      ...(commitTitles.length === 0 ? [] : [makeCommitFact(commitTitles)]),
      makeToolErrorFact(lines),
    ],
    handoff: resultText === "" ? getLastLine(usefulLines) : resultText,
  };
}

type SummaryMaker = (lines: readonly string[]) => LogDraft;

const SUMMARY_MAKERS: Record<RoleKey, SummaryMaker> = {
  [RoleKey.WORK]: makeWorkSummary,
  [RoleKey.TEST]: makeTestSummary,
  [RoleKey.REVIEW]: makeReviewSummary,
  [RoleKey.DISPATCH]: makeDispatchSummary,
  [RoleKey.WATCH]: makeWatchSummary,
  [RoleKey.CLEANUP]: makeCleanupSummary,
  [RoleKey.EVAL]: makeClaudeSummary,
  [RoleKey.WORKSPACE]: makeClaudeSummary,
};

export function makeLogSummary(role: string, lines: readonly string[]): LogSummary {
  const makeSummary = SUMMARY_MAKERS[role as RoleKey] ?? makeClaudeSummary;
  const summary = makeSummary(lines);
  return { ...summary, fromLog: summary.handoff !== "" && summary.handoff === getLastLine(lines) };
}

export function readIssueNumbers(lines: readonly string[]): number[] {
  const handledLines = lines.filter((line) => !/건너뜀|그대로 둬요/.test(line));
  const numbers = readValues(handledLines, /(?:^issue|이슈) #(\d+)/).map((value) => Number(value));
  return [...new Set(numbers)].sort((left, right) => left - right);
}

export function pickSummaryFiles<T extends { readonly role: string }>(files: readonly T[], max: number, periodicMax: number): T[] {
  return [
    ...files.filter((file) => !isPeriodicRole(file.role)).slice(0, max),
    ...files.filter((file) => isPeriodicRole(file.role)).slice(0, periodicMax),
  ];
}
