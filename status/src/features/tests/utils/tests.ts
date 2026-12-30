import { type FailedTest, type TestRow, TestVerdict } from "@/features/tests/types";
import {
  readFailedTests,
  readUnmetCriteria,
  type TestStep,
} from "@/features/tests/utils/test-report";
import type { Comment, WorkflowRun } from "@/types/github";
import { StatusTone } from "@/types/shared";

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

// 실행 하나의 판정 옆에 붙이는 한 줄. 실패한 테스트의 이름을 알면 그것을, 모르면 통과하지 못한 완료 기준을 적는다
export function makeVerdictNote(row: TestRow): string {
  const { verdict, failedTests, unmetCriteria } = row;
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

function makeNamesNote(label: string, failed: FailedTest[]): string {
  const firstName = failed[0].name;
  const otherCount = failed.length - 1;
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
const RUN_TITLE_PR = /PR #(\d+)\s*$/i;
// 실행이 끝난 뒤에도 코멘트가 이만큼 늦게 달릴 수 있다
const COMMENT_WAIT_MS = 2 * 60 * 1000;

export function findRunPr(run: WorkflowRun): number | null {
  const match = RUN_TITLE_PR.exec(run.display_title);
  return match === null ? null : Number(match[1]);
}

export function readCommentVerdict(comment: Comment): TestVerdict {
  const title = comment.body.split("\n")[0];
  for (const [text, verdict] of VERDICT_BY_TITLE) {
    if (title.includes(text)) {
      return verdict;
    }
  }
  return TestVerdict.NONE;
}

// 결과 파일(result.json)에 적힌 낱말을 판정으로 바꾼다. 모르는 낱말이면 「판정 없음」이다
export function readVerdict(word: string): TestVerdict {
  const found = Object.values(TestVerdict).find((verdict) => verdict === word);
  return found ?? TestVerdict.NONE;
}

// 실행이 남긴 코멘트를 찾는다
export function findRunComment(run: WorkflowRun, comments: Comment[]): Comment | undefined {
  // 다시 돌린 실행은 번호가 같아 마지막 코멘트를 본다
  const marked = comments.findLast((comment) =>
    comment.body.includes(`<!-- claude-run:${run.id} -->`),
  );
  if (marked !== undefined) {
    return marked;
  }
  // 예전 코멘트에는 claude-run 표시가 없어 생긴 시각으로 짝짓는다
  const start = Date.parse(run.run_started_at);
  const end = run.status === "completed" ? Date.parse(run.updated_at) + COMMENT_WAIT_MS : Infinity;
  return comments.find((comment) => {
    const hasMark = comment.body.includes("<!-- claude-run:");
    const createdTime = Date.parse(comment.created_at);
    return !hasMark && start <= createdTime && createdTime <= end;
  });
}

export function makeTestRows(runs: WorkflowRun[], commentsByPr: Map<number, Comment[]>): TestRow[] {
  return runs.map((run) => {
    const pr = findRunPr(run);
    const comment = pr === null ? undefined : findRunComment(run, commentsByPr.get(pr) ?? []);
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

// 끝난 실행을 판정마다 센다
export function countVerdicts(rows: TestRow[]): Record<TestVerdict, number> {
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

// 실행이 걸린 시간. 아직 도는 중이면 지금까지 걸린 시간이다
export function makeDurationText(run: WorkflowRun, now: number): string {
  const start = Date.parse(run.run_started_at);
  const end = run.status === "completed" ? Date.parse(run.updated_at) : now;
  const seconds = Math.max(0, Math.round((end - start) / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}

// Playwright 는 테스트 이름을 - 로 이은 폴더에 그림을 남긴다. 예: cart-합계가-보인다/test-finished-1.png
function getCaptureFolder(name: string): string {
  return name.split("/").at(-2) ?? "";
}

export function findCaptureTitle(name: string): string | null {
  const folder = getCaptureFolder(name);
  return folder === "" ? null : folder.replaceAll("-", " ");
}

const NOT_LETTER_OR_DIGIT = /[^\p{L}\p{N}]/gu;
// 이보다 짧게 겹치면 우연히 같은 것으로 본다
const MIN_OVERLAP = 6;

function keepLettersAndDigits(text: string): string {
  return text.toLowerCase().replace(NOT_LETTER_OR_DIGIT, "");
}

// 어느 테스트가 찍은 캡처인지 찾는다.
// Playwright 가 긴 폴더 이름을 잘라 앞부분이 가장 길게 겹치는 테스트를 고른다
export function findCaptureStep(name: string, steps: TestStep[]): TestStep | null {
  const folder = keepLettersAndDigits(getCaptureFolder(name));
  let bestStep: TestStep | null = null;
  let bestLength = 0;
  for (const step of steps) {
    const length = countOverlap(step.name, folder);
    if (length >= MIN_OVERLAP && length > bestLength) {
      bestStep = step;
      bestLength = length;
    }
  }
  return bestStep;
}

// 테스트 이름의 앞부분이 폴더 이름에 몇 글자까지 들어 있는지 센다
function countOverlap(testName: string, folder: string): number {
  let beginning = keepLettersAndDigits(testName);
  while (beginning !== "" && !folder.includes(beginning)) {
    beginning = beginning.slice(0, -1);
  }
  return beginning.length;
}

export enum CaptureKind {
  WEB = "WEB",
  MOBILE = "MOBILE",
}

const MOBILE_MAX_WIDTH = 600;

// 목록에서 그림을 담는 틀의 가장 길쭉한 비율(폭 ÷ 높이)
const FRAME_MIN_RATIO: Record<CaptureKind, number> = {
  [CaptureKind.WEB]: 1,
  [CaptureKind.MOBILE]: 9 / 20,
};

// ponytail: 2~3배로 찍은 휴대폰 캡처(폭 750px 이상)는 웹 화면으로 본다
export function getCaptureKind(width: number, height: number): CaptureKind {
  const isMobile = height > width && width <= MOBILE_MAX_WIDTH;
  return isMobile ? CaptureKind.MOBILE : CaptureKind.WEB;
}

export function getFrameRatio(width: number, height: number): number {
  const kind = getCaptureKind(width, height);
  return Math.max(width / height, FRAME_MIN_RATIO[kind]);
}

// 그림이 틀보다 길쭉해 아래쪽이 잘려 보이는지
export function isCutInFrame(width: number, height: number): boolean {
  return width / height < getFrameRatio(width, height);
}
