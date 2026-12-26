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

// 판정 이름만으로는 뜻을 알기 어려워 한 줄 풀이를 붙인다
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

// 엔진(test/test)이 결과 코멘트 제목 줄에 쓰는 글
const VERDICT_BY_TITLE: readonly (readonly [string, TestVerdict])[] = [
  ["✅ 통과", TestVerdict.PASSED],
  ["❌ 실패", TestVerdict.FAILED],
  ["⚠️ 실행 불가", TestVerdict.BLOCKED],
];

// 결과가 늦게 남아도 짝짓게, 실행이 끝난 뒤 이만큼까지 생긴 코멘트를 본다
const COMMENT_GRACE_MS: number = 2 * 60 * 1000;

/** "claude-test PR #12" 실행의 PR 번호입니다. */
export function prOfTestRun(run: WorkflowRun): number | null {
  const match: RegExpExecArray | null = /PR #(\d+)\s*$/i.exec(run.display_title);
  return match === null ? null : Number(match[1]);
}

/** 테스터 결과 코멘트 제목 줄의 판정입니다. */
export function verdictOfComment(comment: Comment): TestVerdict {
  const title: string = comment.body.split("\n")[0];
  return VERDICT_BY_TITLE.find(([text]: readonly [string, TestVerdict]): boolean => title.includes(text))?.[1] ?? TestVerdict.NONE;
}

/** 엔진의 판정 낱말(result.json)을 판정으로 바꿉니다. */
export function verdictOfWord(word: string): TestVerdict {
  return Object.values(TestVerdict).find((verdict: TestVerdict): boolean => verdict === word) ?? TestVerdict.NONE;
}

/**
 * 실행이 남긴 결과 코멘트입니다. 숨은 표시(<!-- claude-run:번호 -->)로 짝짓고,
 * 표시가 없는 예전 코멘트는 실행이 시작한 뒤부터 끝나고 조금 뒤까지 생긴 첫 코멘트로 봅니다.
 *
 * @param run - 테스트 실행.
 * @param comments - 그 PR 의 테스터 결과 코멘트. 오래된 것부터입니다.
 */
export function commentOfRun(run: WorkflowRun, comments: readonly Comment[]): Comment | undefined {
  // 다시 돌린 실행은 번호가 같으므로 마지막 시도의 코멘트를 본다
  const marked: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.includes(`<!-- claude-run:${run.id} -->`));
  if (marked !== undefined) {
    return marked;
  }
  const start: number = Date.parse(run.run_started_at);
  const end: number = run.status === "completed" ? Date.parse(run.updated_at) + COMMENT_GRACE_MS : Infinity;
  return comments.find((comment: Comment): boolean => {
    const at: number = Date.parse(comment.created_at);
    return !comment.body.includes("<!-- claude-run:") && at >= start && at <= end;
  });
}

/**
 * 테스트 실행마다 PR, 결과 코멘트, 판정을 붙입니다.
 *
 * @param runs - claude-test 실행. 최근 것부터입니다.
 * @param commentsByPr - PR 번호마다 테스터 결과 코멘트.
 */
export function testRows(runs: readonly WorkflowRun[], commentsByPr: ReadonlyMap<number, readonly Comment[]>): TestRow[] {
  return runs.map((run: WorkflowRun): TestRow => {
    const pr: number | null = prOfTestRun(run);
    const comment: Comment | undefined = pr === null ? undefined : commentOfRun(run, commentsByPr.get(pr) ?? []);
    return { run: run, pr: pr, comment: comment, verdict: comment === undefined ? TestVerdict.NONE : verdictOfComment(comment) };
  });
}

/** 끝난 실행의 판정 수입니다. 도는 실행은 세지 않아요. */
export function verdictCounts(rows: readonly TestRow[]): Record<TestVerdict, number> {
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

/** 실행을 부르는 이름입니다. PR 을 알면 「PR #번호」, 모르면 실행 제목이에요. */
export function runNameOf(row: TestRow): string {
  return row.pr === null ? row.run.display_title : `PR #${row.pr}`;
}

/** 걸린 시간을 "3분 20초" 처럼 씁니다. 도는 중이면 지금까지입니다. */
export function durationText(run: WorkflowRun, now: number): string {
  const end: number = run.status === "completed" ? Date.parse(run.updated_at) : now;
  const seconds: number = Math.max(0, Math.round((end - Date.parse(run.run_started_at)) / 1000));
  const minutes: number = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}초` : `${minutes}분 ${seconds % 60}초`;
}

/**
 * 캡처 파일 경로에서 사람이 읽을 이름을 만듭니다. 화면 테스트 도구는 「<테스트 이름을 - 로 이은 폴더>/<파일>」 로 남겨요.
 *
 * @param name - "cart-장바구니-화면에-제목이-보인다/test-finished-1.png" 같은 경로.
 * @returns 폴더 이름의 - 를 띄어쓰기로 바꾼 글. 폴더가 없으면 null.
 */
export function captureTitle(name: string): string | null {
  const folder: string | undefined = name.split("/").at(-2);
  return folder === undefined || folder === "" ? null : folder.replaceAll("-", " ");
}

/** 테스트 하나가 하는 일을 쉬운 말로 적은 줄입니다. 테스터 보고의 「쓴 테스트」 표에서 읽어요. */
export interface TestStep {
  readonly name: string;
  readonly steps: string;
}

// 낱자와 숫자만 남긴다. 캡처 폴더는 테스트 이름의 띄어쓰기와 기호를 - 로 바꿔 만든다
function plain(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/**
 * 테스터 보고(report.md)의 「쓴 테스트」 표를 읽습니다. 표가 없으면(예전 보고) 빈 배열이에요.
 *
 * @param report - 보고 글 전체.
 */
export function testStepsOf(report: string): TestStep[] {
  const section: string = report.split(/^## 쓴 테스트[ \t]*$/m)[1]?.split(/^## /m)[0] ?? "";
  return section.split("\n")
    .map((line: string): RegExpExecArray | null => /^\|(.+)\|(.+)\|\s*$/.exec(line))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match: RegExpExecArray): TestStep => ({ name: match[1].trim().replace(/^`|`$/g, ""), steps: match[2].trim() }))
    // 머리 줄과 구분 줄을 뺀다
    .filter((row: TestStep): boolean => row.name !== "테스트 이름" && !/^:?-+:?$/.test(row.name));
}

/**
 * 캡처가 어느 테스트의 화면인지 찾습니다. 폴더 이름에 테스트 이름이 들어 있으면 그 테스트예요.
 * 도구가 긴 이름을 자르기도 해서, 이름의 앞부분이 가장 길게 들어 있는 것을 고릅니다. 6자보다 짧게 겹치면 모르는 것으로 봐요.
 *
 * @param name - 캡처 파일 경로.
 * @param steps - 보고에서 읽은 테스트들.
 */
export function stepOfCapture(name: string, steps: readonly TestStep[]): TestStep | null {
  const folder: string = plain(name.split("/").at(-2) ?? "");
  const overlap = (step: TestStep): number => {
    const title: string = plain(step.name);
    let length: number = title.length;
    while (length > 0 && !folder.includes(title.slice(0, length))) {
      length -= 1;
    }
    return length;
  };
  const best: TestStep | undefined = steps.toSorted((a: TestStep, b: TestStep): number => overlap(b) - overlap(a))[0];
  return best !== undefined && overlap(best) >= 6 ? best : null;
}

/** 캡처 그림의 종류입니다. 그림의 실제 크기로 가릅니다. */
export enum CaptureKind {
  WEB = "WEB",
  MOBILE = "MOBILE",
}

// 휴대폰 화면 폭은 CSS 픽셀로 320~430 이고, 태블릿은 768 부터다
const MOBILE_MAX_WIDTH: number = 600;

// 목록의 틀이 가질 수 있는 가장 세로로 긴 비율(가로/세로). 이보다 긴 그림은 위쪽만 보인다
const FRAME_MIN_RATIO: Record<CaptureKind, number> = {
  [CaptureKind.WEB]: 1,
  [CaptureKind.MOBILE]: 9 / 20,
};

/**
 * 캡처가 웹 화면인지 모바일 화면인지 가릅니다. 세로가 더 길고 폭이 600px 이하면 모바일이에요.
 * 폭이 넓으면 세로로 길어도(전체 화면 캡처) 웹 화면입니다.
 * ponytail: 화소를 2~3배로 찍은 휴대폰 캡처(폭 750px 이상)는 웹 화면으로 본다. 그림만으로는 배율을 알 수 없다
 */
export function captureKindOf(width: number, height: number): CaptureKind {
  return height > width && width <= MOBILE_MAX_WIDTH ? CaptureKind.MOBILE : CaptureKind.WEB;
}

/** 목록에서 캡처를 담는 틀의 비율(가로/세로)입니다. 그림 비율 그대로이고, 아주 긴 그림만 틀의 가장 긴 비율로 막아요. */
export function frameRatioOf(width: number, height: number): number {
  return Math.max(width / height, FRAME_MIN_RATIO[captureKindOf(width, height)]);
}

/** 그림이 틀보다 길어 목록에서 아래쪽이 잘려 보이는지입니다. */
export function isCutInFrame(width: number, height: number): boolean {
  return width / height < frameRatioOf(width, height);
}
