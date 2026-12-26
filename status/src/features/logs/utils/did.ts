import { RoleKey } from "@/config/engine";
import type { LogHeader } from "@/features/logs/types/log-header";
import { CLOSED_TARGET_PATTERN, CREATED_PULL_PATTERN, PASS_COUNT_PATTERN, PUSH_PATTERN, STARTED_ISSUE_PATTERN, TEST_EXIT_CODE_PATTERN, VERDICT_PATTERN, countFindings, countMatches, findLastValue, hasLine, readCommitTitles, readValues } from "@/features/logs/utils/engine-line";

const CHANGED_FILE_PATTERN: RegExp = /^→ (?:Edit|Write)\s+(\S+)/;
const REASON_PATTERN: RegExp = /^REASON:\s*(.+)$/;
const CHECKED_COUNT_PATTERN: RegExp = /^검사 (\d+)건/;
const WATCHED_PULL_PATTERN: RegExp = /^(?:⚠ )?PR #(\d+)/;
const NOTHING_TO_WATCH_PATTERN: RegExp = /^한도 라벨 0건, CI 대기\S* 0건을 봐요/;
const EVAL_SKILL_PATTERN: RegExp = /^## 🧪 Eval — (\S+)/;
const EVAL_TOTAL_SCORE_PATTERN: RegExp = /^\| \*\*전체\*\* \| [^|]+ \| \*\*([^*]+)\*\*/;

function joinSentences(sentences: readonly string[]): string {
  return sentences.filter((sentence: string): boolean => sentence !== "").join(" ");
}

function getPullSentence(lines: readonly string[]): string {
  const pullNumber: string | null = findLastValue(lines, CREATED_PULL_PATTERN);
  if (pullNumber !== null) {
    return `PR #${pullNumber} 을 열었어요.`;
  }
  return hasLine(lines, PUSH_PATTERN) ? "PR 에 올렸어요." : "";
}

function makeWorkDoneText(lines: readonly string[]): string {
  if (hasLine(lines, /^변경 없음/)) {
    return "살펴봤지만 코드는 바꾸지 않았어요.";
  }
  const commitCount: number = readCommitTitles(lines).length;
  if (commitCount === 0) {
    return "";
  }
  const fileCount: number = new Set(readValues(lines, CHANGED_FILE_PATTERN)).size;
  const commitSentence: string = fileCount === 0
    ? `커밋 ${commitCount}개를 만들었어요.`
    : `파일 ${fileCount}개를 고쳐 커밋 ${commitCount}개를 만들었어요.`;
  return joinSentences([commitSentence, getPullSentence(lines)]);
}

function findTestVerdict(lines: readonly string[]): string | null {
  const exitCode: string | null = findLastValue(lines, TEST_EXIT_CODE_PATTERN);
  if (exitCode !== null && exitCode !== "0") {
    return "FAILED";
  }
  return findLastValue(lines, VERDICT_PATTERN);
}

function getPassCountSentence(lines: readonly string[]): string {
  const passCount: string | null = findLastValue(lines, PASS_COUNT_PATTERN);
  return passCount === null ? "" : `테스트 ${passCount}개가 통과했어요.`;
}

function makeTestDoneText(lines: readonly string[]): string {
  const verdict: string | null = findTestVerdict(lines);
  if (verdict === null) {
    return "";
  }
  const isWritingSkipped: boolean = hasLine(lines, /테스트 쓰기 — 사람이 push 한/);
  const reason: string = findLastValue(lines, REASON_PATTERN) ?? "";
  if (verdict === "PASSED") {
    const passedSentence: string = isWritingSkipped ? "테스트를 돌려 통과시켰어요." : "테스트를 쓰고 돌려 통과시켰어요.";
    return `${passedSentence} ${reason || getPassCountSentence(lines)}`.trim();
  }
  if (verdict === "FAILED") {
    const failedSentence: string = isWritingSkipped ? "테스트를 돌렸는데 통과하지 못했어요." : "테스트를 쓰고 돌렸는데 통과하지 못했어요.";
    return `${failedSentence} ${reason}`.trim();
  }
  return `테스트를 끝까지 돌리지 못했어요. ${reason}`.trim();
}

function makeReviewDoneText(lines: readonly string[]): string {
  const verdict: string | null = findLastValue(lines, VERDICT_PATTERN);
  if (verdict === null) {
    return "";
  }
  const reason: string = findLastValue(lines, REASON_PATTERN) ?? "";
  if (verdict === "APPROVED") {
    return `바뀐 코드를 읽고 고칠 점 없이 통과시켰어요. ${reason}`.trim();
  }
  if (verdict !== "CHANGES_REQUESTED") {
    return `바뀐 코드를 읽었지만 통과인지 판단하지 못했어요. ${reason}`.trim();
  }
  const findingCount: number = countFindings(lines) ?? 0;
  const foundSentence: string = findingCount === 0 ? "바뀐 코드를 읽고 고칠 점을 찾았어요." : `바뀐 코드를 읽고 고칠 점 ${findingCount}개를 찾았어요.`;
  return `${foundSentence} ${reason}`.trim();
}

function makeDispatchDoneText(lines: readonly string[]): string {
  const startedIssues: string[] = readValues(lines, STARTED_ISSUE_PATTERN).map((issueNumber: string): string => `#${issueNumber}`);
  const askedCount: number = countMatches(lines, /질문했어요/);
  const doneText: string = joinSentences([
    startedIssues.length === 0 ? "" : `이슈 ${startedIssues.join(", ")} 를 일꾼에게 맡겼어요.`,
    askedCount === 0 ? "" : `이슈 ${askedCount}개에 완료 기준을 물었어요.`,
  ]);
  if (doneText !== "") {
    return doneText;
  }
  const checkedCount: string | null = findLastValue(lines, CHECKED_COUNT_PATTERN);
  if (checkedCount === null) {
    return "";
  }
  return checkedCount === "0" ? "맡길 이슈가 없었어요." : `이슈 ${checkedCount}개를 살펴봤지만 새로 맡길 것은 없었어요.`;
}

interface WatchAction {
  readonly pattern: RegExp;
  readonly makeSentence: (pullNumber: string) => string;
}

const WATCH_ACTIONS: readonly WatchAction[] = [
  { pattern: /병합했어요/, makeSentence: (pullNumber: string): string => `PR #${pullNumber} 이 자동 검사를 통과해 병합했어요.` },
  { pattern: /병합하지 못했어요/, makeSentence: (pullNumber: string): string => `PR #${pullNumber} 을 병합하지 못해 사람에게 넘겼어요.` },
  { pattern: /멈춤/, makeSentence: (pullNumber: string): string => `PR #${pullNumber} 은 자동 검사가 계속 실패해 사람에게 넘겼어요.` },
  { pattern: /고치기 요청/, makeSentence: (pullNumber: string): string => `PR #${pullNumber} 의 자동 검사가 실패해 일꾼에게 고쳐 달라고 했어요.` },
  { pattern: /claude-passed 를 붙여요/, makeSentence: (pullNumber: string): string => `PR #${pullNumber} 이 자동 검사를 통과해 사람이 병합하도록 넘겼어요.` },
  { pattern: /CI pending|다음에 봐요/, makeSentence: (pullNumber: string): string => `PR #${pullNumber} 의 자동 검사가 끝나기를 기다렸어요.` },
];

function makeWatchDoneText(lines: readonly string[]): string {
  const sentenceByPull: Map<string, string> = new Map();
  for (const line of lines) {
    const pullNumber: string | null = WATCHED_PULL_PATTERN.exec(line)?.[1] ?? null;
    const action: WatchAction | null = WATCH_ACTIONS.find((found: WatchAction): boolean => found.pattern.test(line)) ?? null;
    if (pullNumber !== null && action !== null) {
      sentenceByPull.set(pullNumber, action.makeSentence(pullNumber));
    }
  }
  if (sentenceByPull.size > 0) {
    return [...sentenceByPull.values()].join(" ");
  }
  return hasLine(lines, NOTHING_TO_WATCH_PATTERN) ? "지켜볼 PR 이 없었어요." : "";
}

function makeCleanupDoneText(lines: readonly string[]): string {
  const doneSentences: string[] = lines.flatMap((line: string): string[] => {
    const match: RegExpExecArray | null = CLOSED_TARGET_PATTERN.exec(line);
    if (match === null) {
      return [];
    }
    return [match[1] === "issue" ? `일이 끝난 이슈 #${match[2]} 를 닫았어요.` : `이슈가 닫힌 PR #${match[2]} 을 닫았어요.`];
  });
  if (doneSentences.length > 0) {
    return doneSentences.join(" ");
  }
  return hasLine(lines, /^정리할 것이 없어요/) ? "끝난 일이 없어 정리한 것이 없어요." : "";
}

function makeEvalDoneText(lines: readonly string[]): string {
  const skills: string[] = readValues(lines, EVAL_SKILL_PATTERN);
  if (skills.length === 0) {
    return "";
  }
  const score: string | null = skills.length === 1 ? findLastValue(lines, EVAL_TOTAL_SCORE_PATTERN) : null;
  return joinSentences([
    `스킬 ${skills.join(", ")} 을 채점했어요.`,
    score === null ? "" : `점수는 ${score} 예요.`,
    hasLine(lines, /^❌/) ? "기준에 못 미쳤어요." : "기준을 지켰어요.",
  ]);
}

function makeWorkspaceDoneText(lines: readonly string[]): string {
  if (hasLine(lines, /^── 3\/3 정리 — 변경 버리기/)) {
    return "대화로 이슈 초안을 다듬었어요.";
  }
  const commitCount: number = readCommitTitles(lines).length;
  if (commitCount > 0) {
    return `대화에서 부탁받은 대로 고쳐 커밋 ${commitCount}개를 만들었어요.`;
  }
  return hasLine(lines, /^✅ 완료/) ? "대화에 답했고 코드는 바꾸지 않았어요." : "";
}

const DONE_TEXT_MAKERS: Record<RoleKey, (lines: readonly string[]) => string> = {
  [RoleKey.WORK]: makeWorkDoneText,
  [RoleKey.TEST]: makeTestDoneText,
  [RoleKey.REVIEW]: makeReviewDoneText,
  [RoleKey.DISPATCH]: makeDispatchDoneText,
  [RoleKey.WATCH]: makeWatchDoneText,
  [RoleKey.CLEANUP]: makeCleanupDoneText,
  [RoleKey.EVAL]: makeEvalDoneText,
  [RoleKey.WORKSPACE]: makeWorkspaceDoneText,
};

// 엔진이 머리말에 did= 를 남기기 전의 옛 로그만 본문에서 문장을 만든다
export function getDoneText(header: LogHeader | null, role: string, lines: readonly string[]): string {
  return header?.doneText ?? DONE_TEXT_MAKERS[role as RoleKey]?.(lines) ?? "";
}
