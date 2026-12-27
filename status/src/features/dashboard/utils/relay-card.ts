// 이슈의 「역할별 처리 기록」에 그리는 카드 한 장. 역할이 남긴 코멘트를 읽어 카드로 바꾼다.
//
//   테스터 [실패]
//   무엇을 처리했나   결과 ❌ 실패 (1/3)
//                     테스트 커밋 2개 · 종료 코드 1
//   어떻게 넘겼나     실패 → 일꾼에게 다시 고치기
//
// 읽는 차례: 카드의 모양 → 착수 → 일꾼 → 테스터 → 리뷰어 → CI 의 카드. 카드를 놓는 차례는 relay.ts 가 정한다.
import { Stage } from "@/features/dashboard/types";
import type { Comment, Commit } from "@/types/github";
import { CommentStart, isCiFailedComment } from "@/utils/comment-kind";

// ── 카드의 모양 ─────────────────────────────────────

export enum RelayStatus {
  PASSED = "passed",
  FAILED = "failed",
  CHANGES = "changes",
  RUNNING = "running",
  HALTED = "halted",
  SKIPPED = "skipped",
  DONE = "done",
  WAITING = "waiting",
}

export const RELAY_STATUS_TEXT: Record<RelayStatus, string> = {
  [RelayStatus.PASSED]: "통과",
  [RelayStatus.FAILED]: "실패",
  [RelayStatus.CHANGES]: "수정 요청",
  [RelayStatus.RUNNING]: "진행 중",
  [RelayStatus.HALTED]: "멈춤",
  [RelayStatus.SKIPPED]: "건너뜀",
  [RelayStatus.DONE]: "마침",
  [RelayStatus.WAITING]: "기다림",
};

export interface RelayCard {
  role: Stage;
  status: RelayStatus;
  doneLines: RelayLine[]; // 「무엇을 처리했나」
  nextStepText: string; // 「어떻게 넘겼나」
  time: string | null;
  url: string | null;
}

// isData: 기록에서 읽은 값이면 true, 화면이 붙인 설명이면 false. 글꼴이 다르다
export interface RelayLine {
  text: string;
  isData: boolean;
}

export function makeDataLine(text: string): RelayLine {
  return { text, isData: true };
}

export function makePlainLine(text: string): RelayLine {
  return { text, isData: false };
}

// ── 착수 ────────────────────────────────────────────

// 착수 코멘트가 없어도 작업 라벨이 붙었으면 착수한 것이다.
export function findQueueCard(
  comments: Comment[],
  workingLabelTime: string | null,
): RelayCard | null {
  const startComment = comments.findLast(
    (comment) =>
      comment.body.startsWith(CommentStart.DISPATCH) ||
      comment.body.startsWith(CommentStart.QUESTION),
  );
  if (startComment === undefined && workingLabelTime === null) {
    return null;
  }
  if (startComment?.body.startsWith(CommentStart.QUESTION)) {
    return {
      role: Stage.QUEUE,
      status: RelayStatus.HALTED,
      doneLines: [makePlainLine("완료 기준이 없어 질문했어요")],
      nextStepText: "질문 → 사람 답 기다림",
      time: startComment.created_at,
      url: startComment.html_url,
    };
  }
  return {
    role: Stage.QUEUE,
    status: RelayStatus.DONE,
    doneLines: [makePlainLine("이슈를 읽고 일꾼 실행을 띄웠어요")],
    nextStepText: "착수 → 일꾼에게",
    time: startComment?.created_at ?? workingLabelTime,
    url: startComment?.html_url ?? null,
  };
}

// ── 일꾼 ────────────────────────────────────────────

export function makeWorkCard(
  commits: Commit[],
  report: Comment | undefined,
  nextStepText: string,
): RelayCard {
  const lastCommit = commits.at(-1);
  const doneLines = [makeDataLine(`커밋 ${commits.length}개`)];
  if (lastCommit !== undefined) {
    doneLines.push(makeDataLine(getFirstLine(lastCommit.commit.message)));
  }
  return {
    role: Stage.WORK,
    status: RelayStatus.DONE,
    doneLines,
    nextStepText,
    time: report?.created_at ?? lastCommit?.commit.committer.date ?? null,
    url: report?.html_url ?? lastCommit?.html_url ?? null,
  };
}

// ── 테스터 ──────────────────────────────────────────

// 엔진이 고치게 한 횟수. 예: 「(1/3)」. 사람이 올린 변경의 테스트에는 없다
const ROUND_COUNT = /\(\d+\/\d+\)/;

// 테스터가 쓴 보고에도 「종료 코드」가 나오므로 엔진이 쓴 줄만 읽는다.
// 예: 「## 테스트 명령」, 빈 줄, 「`npm test` 종료 코드 1.」
const EXIT_CODE = /^## 테스트 명령\n\n`[^\n]*` 종료 코드 (\d+)\./m;

export function makeTestCard(comment: Comment, testerCommitCount: number): RelayCard {
  const facts: string[] = [];
  if (testerCommitCount > 0) {
    facts.push(`테스트 커밋 ${testerCommitCount}개`);
  }
  const exitCode = EXIT_CODE.exec(comment.body);
  if (exitCode !== null) {
    facts.push(`종료 코드 ${exitCode[1]}`);
  }

  const title = getFirstLine(comment.body);
  const doneLines = [makeDataLine(`결과 ${getVerdict(title)}`)];
  if (facts.length > 0) {
    doneLines.push(makeDataLine(facts.join(" · ")));
  }

  let status = RelayStatus.HALTED;
  let nextStepText = "멈춤 → 사람 확인";
  if (title.includes("✅")) {
    status = RelayStatus.PASSED;
    nextStepText = "통과 → 리뷰어에게";
  } else if (title.includes("❌") && ROUND_COUNT.test(title)) {
    status = RelayStatus.FAILED;
    nextStepText = "실패 → 일꾼에게 다시 고치기";
  }

  return {
    role: Stage.TEST,
    status,
    doneLines,
    nextStepText,
    time: comment.created_at,
    url: comment.html_url,
  };
}

// ── 리뷰어 ──────────────────────────────────────────

export function makeReviewCard(comment: Comment): RelayCard {
  const title = getFirstLine(comment.body);

  let status = RelayStatus.HALTED;
  let nextStepText = "멈춤 → 사람 확인";
  if (title.includes("✅")) {
    status = RelayStatus.PASSED;
    nextStepText = "통과 → CI 확인으로";
  } else if (title.includes("❌")) {
    status = RelayStatus.CHANGES;
    nextStepText = "수정 요청 → 일꾼에게 다시 고치기";
  }

  return {
    role: Stage.REVIEW,
    status,
    doneLines: [
      makeDataLine(`판정 ${getVerdict(title)}`),
      makeDataLine(`지적 ${countReviewFindings(comment.body)}개`),
    ],
    nextStepText,
    time: comment.created_at,
    url: comment.html_url,
  };
}

const FINDINGS_HEADING = /^##\s*지적\s*$/m; // 「## 지적」 줄
const NEXT_HEADING = /^##\s/m; // 「## 확인하지 못한 것」처럼 다음 절이 시작되는 줄
const NUMBERED_LINE = /^\s*\d+\.\s/; // 「1. `a.ts:1` 문제」

// 리뷰의 「## 지적」 절에서 번호가 붙은 줄을 센다.
export function countReviewFindings(body: string): number {
  const afterHeading = body.split(FINDINGS_HEADING)[1];
  if (afterHeading === undefined) {
    return 0;
  }
  const findings = afterHeading.split(NEXT_HEADING)[0];
  return findings.split("\n").filter((line) => NUMBERED_LINE.test(line)).length;
}

// ── CI 확인 ─────────────────────────────────────────

const CI_LOG_HEADING = /^### /m; // 「### build 로그 끝」
const FAILED_CHECK_LINE = /^- .+: /gm; // 「- build: https://…」
const PASSED_GATE_LINE = /^- ✅/gm; // 「- ✅ 바뀐 줄 120 ≤ 500」
const BLOCKED_GATE_LINE = /^- ❌/gm;

// CI 가 실패하면 실패한 검사를, 통과하면 병합 관문의 결과를 적는다.
export function makeCiCard(comment: Comment): RelayCard {
  if (isCiFailedComment(comment)) {
    // 실패한 검사의 목록 뒤에 로그가 붙어 있다. 로그 안의 줄은 세지 않는다.
    const checkList = comment.body.split(CI_LOG_HEADING)[0];
    const failedCount = countMatches(checkList, FAILED_CHECK_LINE);
    const failedText = `실패한 검사 ${failedCount}개`;
    return {
      role: Stage.CI,
      status: RelayStatus.FAILED,
      doneLines: [failedCount > 0 ? makeDataLine(failedText) : makePlainLine("CI 실패")],
      nextStepText: "실패 → 일꾼에게 다시 고치기",
      time: comment.created_at,
      url: comment.html_url,
    };
  }

  const passedCount = countMatches(comment.body, PASSED_GATE_LINE);
  const totalCount = passedCount + countMatches(comment.body, BLOCKED_GATE_LINE);
  const isAutoMerge = comment.body.includes("를 병합해요");
  return {
    role: Stage.CI,
    status: RelayStatus.PASSED,
    doneLines: [
      makePlainLine("CI 통과"),
      makeDataLine(`병합 관문 ${passedCount}/${totalCount} 지남`),
    ],
    nextStepText: isAutoMerge ? "통과 → 자동 병합" : "통과 → 사람이 병합",
    time: comment.created_at,
    url: comment.html_url,
  };
}

// ── 글 읽기 ─────────────────────────────────────────

export function getFirstLine(text: string): string {
  return text.split("\n")[0];
}

// 첫 줄에서 판정만 꺼낸다. 예: 「## 🧪 Claude 테스트 — ❌ 실패 (1/3)」 → 「❌ 실패 (1/3)」
function getVerdict(title: string): string {
  const dashIndex = title.indexOf("—");
  if (dashIndex === -1) {
    return title.replace(/^#+\s*/, "");
  }
  return title.slice(dashIndex + 1).trim();
}

function countMatches(text: string, pattern: RegExp): number {
  return (text.match(pattern) ?? []).length;
}
