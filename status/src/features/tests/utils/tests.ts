import { makeSpentTimeText } from "@/features/logs/utils/logs";
import type { FailedTest } from "@/features/tests/types/failed-test";
import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
import { readFailedTests, readUnmetCriteria, type TestStep } from "@/features/tests/utils/test-report";
import type { Comment } from "@/types/github/comment";
import type { WorkflowRun } from "@/types/github/workflow-run";
import { StatusTone } from "@/types/status-tone";

export const VERDICT_TEXT: Record<TestVerdict, string> = {
  [TestVerdict.PASSED]: "통과",
  [TestVerdict.FAILED]: "실패",
  [TestVerdict.BLOCKED]: "실행 불가",
  [TestVerdict.NONE]: "판정 없음",
};

export const VERDICT_HINT: Record<TestVerdict, string> = {
  [TestVerdict.PASSED]: "검사 명령이 성공했어요",
  [TestVerdict.FAILED]: "일꾼이 고치고, 정한 횟수에 닿으면 멈춰요",
  [TestVerdict.BLOCKED]: "환경 문제로 끝까지 못 돌았어요",
  [TestVerdict.NONE]: "테스터가 결과를 남기지 않았어요",
};

export function makeVerdictNote(row: TestRow): string {
  const { verdict, failedTests, unmetCriteria }: TestRow = row;
  if (verdict !== TestVerdict.FAILED) {
    return VERDICT_HINT[verdict];
  }
  if (failedTests.length > 0) {
    return makeNamesNote("실패한 테스트", failedTests);
  }
  if (unmetCriteria.length > 0) {
    return makeNamesNote("통과하지 못한 것", unmetCriteria);
  }
  return VERDICT_HINT[verdict];
}

function makeNamesNote(label: string, failed: readonly FailedTest[]): string {
  const firstName: string = failed[0].name;
  const otherCount: number = failed.length - 1;
  if (otherCount === 0) {
    return `${label}: ${firstName}`;
  }
  return `${label}: ${firstName} 외 ${otherCount}개`;
}

export const VERDICT_TONE: Record<TestVerdict, StatusTone> = {
  [TestVerdict.PASSED]: StatusTone.OK,
  [TestVerdict.FAILED]: StatusTone.FAILED,
  [TestVerdict.BLOCKED]: StatusTone.WAITING,
  [TestVerdict.NONE]: StatusTone.IDLE,
};

// 엔진(test/test)이 결과 코멘트 제목 줄에 쓰는 글과 같아야 한다
const VERDICT_BY_TITLE: [string, TestVerdict][] = [
  ["✅ 통과", TestVerdict.PASSED],
  ["❌ 실패", TestVerdict.FAILED],
  ["⚠️ 실행 불가", TestVerdict.BLOCKED],
];

// 맞는 글의 보기: claude-test PR #12
const RUN_TITLE_PR: RegExp = /PR #(\d+)\s*$/i;
const MAX_COMMENT_DELAY_MS: number = 2 * 60 * 1000;

export function findRunPr(run: WorkflowRun): number | null {
  const match: RegExpExecArray | null = RUN_TITLE_PR.exec(run.display_title);
  return match === null ? null : Number(match[1]);
}

export function readCommentVerdict(comment: Comment): TestVerdict {
  const title: string = comment.body.split("\n")[0];
  for (const [text, verdict] of VERDICT_BY_TITLE) {
    if (title.includes(text)) {
      return verdict;
    }
  }
  return TestVerdict.NONE;
}

export function readVerdict(word: string): TestVerdict {
  const found: TestVerdict | undefined = Object.values(TestVerdict).find((verdict: TestVerdict): boolean => verdict === word);
  return found ?? TestVerdict.NONE;
}

export function findRunComment(run: WorkflowRun, comments: readonly Comment[]): Comment | undefined {
  // 다시 돌린 실행은 번호가 같아 마지막 코멘트를 본다
  const marked: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.includes(`<!-- claude-run:${run.id} -->`));
  return marked ?? findOldCommentByTime(run, comments);
}

function findOldCommentByTime(run: WorkflowRun, comments: readonly Comment[]): Comment | undefined {
  const start: number = Date.parse(run.run_started_at);
  const end: number = run.status === "completed" ? Date.parse(run.updated_at) + MAX_COMMENT_DELAY_MS : Infinity;
  return comments.find((comment: Comment): boolean => {
    const hasMark: boolean = comment.body.includes("<!-- claude-run:");
    const createdTime: number = Date.parse(comment.created_at);
    return !hasMark && start <= createdTime && createdTime <= end;
  });
}

export function makeTestRows(runs: readonly WorkflowRun[], commentsByPr: Map<number, Comment[]>): TestRow[] {
  return runs.map((run: WorkflowRun) => {
    const pr: number | null = findRunPr(run);
    const comment: Comment | undefined = pr === null ? undefined : findRunComment(run, commentsByPr.get(pr) ?? []);
    if (comment === undefined) {
      return { run, pr, verdict: TestVerdict.NONE, failedTests: [], unmetCriteria: [] };
    }
    return {
      run,
      pr,
      verdict: readCommentVerdict(comment),
      failedTests: readFailedTests(comment.body),
      unmetCriteria: readUnmetCriteria(comment.body),
    };
  });
}

export function countVerdicts(rows: readonly TestRow[]): Record<TestVerdict, number> {
  const counts = {
    [TestVerdict.PASSED]: 0,
    [TestVerdict.FAILED]: 0,
    [TestVerdict.BLOCKED]: 0,
    [TestVerdict.NONE]: 0,
  };
  for (const row of rows) {
    if (row.run.status === "completed") {
      counts[row.verdict] += 1;
    }
  }
  return counts;
}

export function getRunName(row: TestRow): string {
  return row.pr === null ? row.run.display_title : `PR #${row.pr}`;
}

export function makeDurationText(run: WorkflowRun, now: number): string {
  const start: number = Date.parse(run.run_started_at);
  const end: number = run.status === "completed" ? Date.parse(run.updated_at) : now;
  return makeSpentTimeText(start, end);
}

// Playwright 는 테스트 이름을 - 로 이은 폴더에 그림을 남긴다. 예: cart-합계가-보인다/test-finished-1.png
function getCaptureFolder(name: string): string {
  return name.split("/").at(-2) ?? "";
}

export function findCaptureTitle(name: string): string | null {
  const folder: string = getCaptureFolder(name);
  return folder === "" ? null : folder.replaceAll("-", " ");
}

const NOT_LETTER_OR_DIGIT: RegExp = /[^\p{L}\p{N}]/gu;
const MIN_OVERLAP: number = 6;

function keepLettersAndDigits(text: string): string {
  return text.toLowerCase().replace(NOT_LETTER_OR_DIGIT, "");
}

// Playwright 가 긴 폴더 이름을 잘라 앞부분이 가장 길게 겹치는 테스트를 고른다
export function findCaptureStep(name: string, steps: readonly TestStep[]): TestStep | null {
  const folder: string = keepLettersAndDigits(getCaptureFolder(name));
  let bestStep: TestStep | null = null;
  let bestLength: number = 0;
  for (const step of steps) {
    const length: number = countOverlap(step.name, folder);
    if (length >= MIN_OVERLAP && length > bestLength) {
      bestStep = step;
      bestLength = length;
    }
  }
  return bestStep;
}

function countOverlap(testName: string, folder: string): number {
  let beginning: string = keepLettersAndDigits(testName);
  while (beginning !== "" && !folder.includes(beginning)) {
    beginning = beginning.slice(0, -1);
  }
  return beginning.length;
}

export enum CaptureKind {
  WEB = "WEB",
  MOBILE = "MOBILE",
}

const MOBILE_MAX_WIDTH: number = 600;

const FRAME_MIN_RATIO: Record<CaptureKind, number> = {
  [CaptureKind.WEB]: 1,
  [CaptureKind.MOBILE]: 9 / 20,
};

// ponytail: 2~3배로 찍은 휴대폰 캡처(폭 750px 이상)는 웹 화면으로 본다
export function getCaptureKind(width: number, height: number): CaptureKind {
  const isMobile: boolean = height > width && width <= MOBILE_MAX_WIDTH;
  return isMobile ? CaptureKind.MOBILE : CaptureKind.WEB;
}

export function getFrameRatio(width: number, height: number): number {
  const kind: CaptureKind = getCaptureKind(width, height);
  return Math.max(width / height, FRAME_MIN_RATIO[kind]);
}

export function isCutInFrame(width: number, height: number): boolean {
  return width / height < getFrameRatio(width, height);
}
