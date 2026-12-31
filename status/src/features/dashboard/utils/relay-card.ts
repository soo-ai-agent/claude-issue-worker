import { Stage } from "@/features/dashboard/types/stage";
import { HEADING_MARK, getFirstLine } from "@/features/dashboard/utils/comment-title";
import { getCommitSubject } from "@/features/dashboard/utils/commits";
import type { Comment } from "@/types/github/comment";
import type { Commit } from "@/types/github/commit";
import { CommentStart, isCiFailedComment } from "@/utils/comment-kind";
import { readReviewFindings } from "@/utils/review-findings";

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
  doneLines: RelayLine[];
  nextStepText: string;
  time: string | null;
  url: string | null;
}

export interface RelayLine {
  text: string;
  isFromRecord: boolean;
}

export function makeDataLine(text: string): RelayLine {
  return { text, isFromRecord: true };
}

export function makePlainLine(text: string): RelayLine {
  return { text, isFromRecord: false };
}

export function findQueueCard(comments: readonly Comment[], workingLabelTime: string | null): RelayCard | null {
  const startComment: Comment | undefined = comments.findLast((comment: Comment): boolean => comment.body.startsWith(CommentStart.DISPATCH) || comment.body.startsWith(CommentStart.QUESTION));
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

export function makeWorkCard(commits: readonly Commit[], report: Comment | undefined, nextStepText: string): RelayCard {
  const lastCommit: Commit | undefined = commits.at(-1);
  const doneLines: RelayLine[] = [makeDataLine(`커밋 ${commits.length}개`)];
  if (lastCommit !== undefined) {
    doneLines.push(makeDataLine(getCommitSubject(lastCommit)));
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

// 예: 「(1/3)」. 사람이 올린 변경의 테스트에는 없다
const ROUND_COUNT: RegExp = /\(\d+\/\d+\)/;

// 테스터가 쓴 보고에도 「종료 코드」가 나오므로 엔진이 쓴 줄만 읽는다.
// 예: 「## 테스트 명령」, 빈 줄, 「`npm test` 종료 코드 1.」
const EXIT_CODE: RegExp = /^## 테스트 명령\n\n`[^\n]*` 종료 코드 (\d+)\./m;

export function makeTestCard(comment: Comment, testerCommitCount: number): RelayCard {
  const facts: string[] = [];
  if (testerCommitCount > 0) {
    facts.push(`테스트 커밋 ${testerCommitCount}개`);
  }
  const exitCode: RegExpExecArray | null = EXIT_CODE.exec(comment.body);
  if (exitCode !== null) {
    facts.push(`종료 코드 ${exitCode[1]}`);
  }

  const title: string = getFirstLine(comment.body);
  const doneLines: RelayLine[] = [makeDataLine(`결과 ${getVerdict(title)}`)];
  if (facts.length > 0) {
    doneLines.push(makeDataLine(facts.join(" · ")));
  }

  let status: RelayStatus = RelayStatus.HALTED;
  let nextStepText: string = "멈춤 → 사람 확인";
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

export function makeReviewCard(comment: Comment): RelayCard {
  const title: string = getFirstLine(comment.body);

  let status: RelayStatus = RelayStatus.HALTED;
  let nextStepText: string = "멈춤 → 사람 확인";
  if (title.includes("✅")) {
    status = RelayStatus.PASSED;
    nextStepText = "통과 → 자동 검사로";
  } else if (title.includes("❌")) {
    status = RelayStatus.CHANGES;
    nextStepText = "수정 요청 → 일꾼에게 다시 고치기";
  }

  const doneLines: RelayLine[] = [makeDataLine(`판정 ${getVerdict(title)}`)];
  const findings: string[] | null = readReviewFindings(comment.body.split("\n"));
  if (findings !== null) {
    doneLines.push(makeDataLine(`지적 ${findings.length}개`));
  }

  return {
    role: Stage.REVIEW,
    status,
    doneLines,
    nextStepText,
    time: comment.created_at,
    url: comment.html_url,
  };
}

const CI_LOG_HEADING: RegExp = /^### /m; // 「### build 로그 끝」
const FAILED_CHECK_LINE: RegExp = /^- .+: /gm; // 「- build: https://…」
const PASSED_GATE_LINE: RegExp = /^- ✅/gm; // 「- ✅ 바뀐 줄 120 ≤ 500」
const BLOCKED_GATE_LINE: RegExp = /^- ❌/gm;

export function makeCiCard(comment: Comment): RelayCard {
  if (isCiFailedComment(comment)) {
    // 목록 뒤에 붙은 로그에도 같은 모양의 줄이 있을 수 있다
    const checkList: string = comment.body.split(CI_LOG_HEADING)[0];
    const failedCount: number = countMatches(checkList, FAILED_CHECK_LINE);
    const failedText: string = `실패한 검사 ${failedCount}개`;
    return {
      role: Stage.CI,
      status: RelayStatus.FAILED,
      doneLines: [failedCount > 0 ? makeDataLine(failedText) : makePlainLine("CI 실패")],
      nextStepText: "실패 → 일꾼에게 다시 고치기",
      time: comment.created_at,
      url: comment.html_url,
    };
  }

  const passedCount: number = countMatches(comment.body, PASSED_GATE_LINE);
  const totalCount: number = passedCount + countMatches(comment.body, BLOCKED_GATE_LINE);
  const isAutoMerge: boolean = comment.body.includes("를 병합해요");
  return {
    role: Stage.CI,
    status: RelayStatus.PASSED,
    doneLines: [makePlainLine("CI 통과"), makeDataLine(`병합 관문 ${passedCount}/${totalCount} 지남`)],
    nextStepText: isAutoMerge ? "통과 → 자동 병합" : "통과 → 사람이 병합",
    time: comment.created_at,
    url: comment.html_url,
  };
}

function getVerdict(title: string): string {
  const dashIndex: number = title.indexOf("—");
  if (dashIndex === -1) {
    return title.replace(HEADING_MARK, "");
  }
  return title.slice(dashIndex + 1).trim();
}

function countMatches(text: string, pattern: RegExp): number {
  return (text.match(pattern) ?? []).length;
}
