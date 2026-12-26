import type { TestRow } from "@/features/tests/types/test-row";
import { TestVerdict } from "@/features/tests/types/test-verdict";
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
  [TestVerdict.FAILED]: "테스트가 깨져 일꾼이 고쳐요",
  [TestVerdict.BLOCKED]: "환경 문제로 끝까지 못 돌았어요",
  [TestVerdict.NONE]: "테스터가 결과를 남기지 않았어요",
};

export const VERDICT_TONE: Record<TestVerdict, StatusTone> = {
  [TestVerdict.PASSED]: StatusTone.OK,
  [TestVerdict.FAILED]: StatusTone.FAILED,
  [TestVerdict.BLOCKED]: StatusTone.WAITING,
  [TestVerdict.NONE]: StatusTone.IDLE,
};

// 엔진(test/test)이 결과 코멘트 제목 줄에 쓰는 글과 같아야 한다
const VERDICT_BY_TITLE: readonly (readonly [string, TestVerdict])[] = [
  ["✅ 통과", TestVerdict.PASSED],
  ["❌ 실패", TestVerdict.FAILED],
  ["⚠️ 실행 불가", TestVerdict.BLOCKED],
];

const COMMENT_WAIT_MS: number = 2 * 60 * 1000;

export function findRunPr(run: WorkflowRun): number | null {
  const match: RegExpExecArray | null = /PR #(\d+)\s*$/i.exec(run.display_title);
  return match === null ? null : Number(match[1]);
}

export function readCommentVerdict(comment: Comment): TestVerdict {
  const title: string = comment.body.split("\n")[0];
  return VERDICT_BY_TITLE.find(([text]: readonly [string, TestVerdict]): boolean => title.includes(text))?.[1] ?? TestVerdict.NONE;
}

export function readVerdict(word: string): TestVerdict {
  return Object.values(TestVerdict).find((verdict: TestVerdict): boolean => verdict === word) ?? TestVerdict.NONE;
}

// 예전 코멘트에는 claude-run 표시가 없어 생긴 시각으로 짝짓는다
export function findRunComment(run: WorkflowRun, comments: readonly Comment[]): Comment | undefined {
  // 다시 돌린 실행은 번호가 같아 마지막 코멘트를 본다
  const marked: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.includes(`<!-- claude-run:${run.id} -->`));
  if (marked !== undefined) {
    return marked;
  }
  const start: number = Date.parse(run.run_started_at);
  const end: number = run.status === "completed" ? Date.parse(run.updated_at) + COMMENT_WAIT_MS : Infinity;
  return comments.find((comment: Comment): boolean => {
    const createdTime: number = Date.parse(comment.created_at);
    return !comment.body.includes("<!-- claude-run:") && createdTime >= start && createdTime <= end;
  });
}

export function makeTestRows(runs: readonly WorkflowRun[], commentsByPr: ReadonlyMap<number, readonly Comment[]>): TestRow[] {
  return runs.map((run: WorkflowRun): TestRow => {
    const pr: number | null = findRunPr(run);
    const comment: Comment | undefined = pr === null ? undefined : findRunComment(run, commentsByPr.get(pr) ?? []);
    return { run: run, pr: pr, comment: comment, verdict: comment === undefined ? TestVerdict.NONE : readCommentVerdict(comment) };
  });
}

export function countVerdicts(rows: readonly TestRow[]): Record<TestVerdict, number> {
  const counts: Record<TestVerdict, number> = {
    [TestVerdict.PASSED]: 0, [TestVerdict.FAILED]: 0, [TestVerdict.BLOCKED]: 0, [TestVerdict.NONE]: 0,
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
  const end: number = run.status === "completed" ? Date.parse(run.updated_at) : now;
  const seconds: number = Math.max(0, Math.round((end - Date.parse(run.run_started_at)) / 1000));
  const minutes: number = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}

// Playwright 는 테스트 이름을 - 로 이은 폴더에 그림을 남긴다
export function findCaptureTitle(name: string): string | null {
  const folder: string | undefined = name.split("/").at(-2);
  return folder === undefined || folder === "" ? null : folder.replaceAll("-", " ");
}

export interface TestStep {
  readonly name: string;
  readonly steps: string;
}

const TESTS_HEADING: RegExp = /^## 쓴 테스트[ \t]*$/m;
const NEXT_HEADING: RegExp = /^## /m;
const TWO_CELL_ROW: RegExp = /^\|(.+)\|(.+)\|\s*$/;
const TABLE_RULE: RegExp = /^:?-+:?$/;
const MIN_OVERLAP: number = 6;

function keepLettersAndDigits(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function readStepRow(line: string): TestStep[] {
  const match: RegExpExecArray | null = TWO_CELL_ROW.exec(line);
  if (match === null) {
    return [];
  }
  const name: string = match[1].trim().replace(/^`|`$/g, "");
  const isHeadRow: boolean = name === "테스트 이름" || TABLE_RULE.test(name);
  return isHeadRow ? [] : [{ name: name, steps: match[2].trim() }];
}

export function readTestSteps(report: string): TestStep[] {
  const section: string = report.split(TESTS_HEADING)[1]?.split(NEXT_HEADING)[0] ?? "";
  return section.split("\n").flatMap(readStepRow);
}

function countOverlap(step: TestStep, folder: string): number {
  const title: string = keepLettersAndDigits(step.name);
  let length: number = title.length;
  while (length > 0 && !folder.includes(title.slice(0, length))) {
    length -= 1;
  }
  return length;
}

// Playwright 가 긴 폴더 이름을 잘라 앞부분이 가장 길게 겹치는 테스트를 고른다
export function findCaptureStep(name: string, steps: readonly TestStep[]): TestStep | null {
  const folder: string = keepLettersAndDigits(name.split("/").at(-2) ?? "");
  const best: TestStep | undefined = steps.toSorted((left: TestStep, right: TestStep): number => countOverlap(right, folder) - countOverlap(left, folder))[0];
  return best !== undefined && countOverlap(best, folder) >= MIN_OVERLAP ? best : null;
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
  return height > width && width <= MOBILE_MAX_WIDTH ? CaptureKind.MOBILE : CaptureKind.WEB;
}

export function getFrameRatio(width: number, height: number): number {
  return Math.max(width / height, FRAME_MIN_RATIO[getCaptureKind(width, height)]);
}

export function isCutInFrame(width: number, height: number): boolean {
  return width / height < getFrameRatio(width, height);
}
