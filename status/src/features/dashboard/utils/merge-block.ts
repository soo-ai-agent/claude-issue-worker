import { EngineLabel } from "@/config/engine";
import type { CheckRun, PullRequest } from "@/types/github";

// GitHub 의 병합 상자는 취소, 건너뜀, 중립으로 끝난 검사를 막지 않는다.
const FAILED_CONCLUSIONS = ["failure", "timed_out", "action_required", "startup_failure"];

export function findMergeBlock(
  pullRequest: PullRequest,
  checks: CheckRun[] | undefined,
): string | null {
  if (pullRequest.draft) {
    return "초안 PR 이라 병합할 수 없어요.";
  }
  if (pullRequest.mergeable === false) {
    return "충돌이 있어 병합할 수 없어요. 브랜치를 먼저 고쳐 주세요.";
  }
  if (checks === undefined) {
    return "검사 결과를 아직 읽지 못했어요.";
  }
  const failedCheck = checks.find(
    (check) => check.conclusion !== null && FAILED_CONCLUSIONS.includes(check.conclusion),
  );
  if (failedCheck !== undefined) {
    return `실패한 검사가 있어요: ${failedCheck.name}`;
  }
  const runningCheck = checks.find((check) => check.status !== "completed");
  if (runningCheck !== undefined) {
    return `아직 끝나지 않은 검사가 있어요: ${runningCheck.name}`;
  }
  return null;
}

// 엔진(watch/gate.py)과 같은 식이다. 줄 머리만 봐야 인용된 diff 를 표식으로 읽지 않는다.
const REVIEW_MARK = /^<!-- claude-review sha=([0-9a-f]{40}) -->/m;

// ponytail: 표식을 누가 썼는지 보지 않으므로 경고에만 쓰고 병합을 푸는 데는 쓰지 않는다.
export function findReviewedSha(comments: { body: string }[]): string | null {
  for (const comment of comments.toReversed()) {
    const match = REVIEW_MARK.exec(comment.body);
    if (match !== null) {
      return match[1];
    }
  }
  return null;
}

export function findUnreviewedSha(
  pullRequest: PullRequest | null,
  comments: { body: string }[],
): string | null {
  if (pullRequest === null || pullRequest.state !== "open") {
    return null;
  }
  const looksPassed = pullRequest.labels.some(
    (label) => label.name === EngineLabel.PASSED || label.name === EngineLabel.CI,
  );
  const headSha = pullRequest.head.sha;
  const reviewedSha = findReviewedSha(comments);
  if (!looksPassed || reviewedSha === null || reviewedSha === headSha) {
    return null;
  }
  return headSha;
}
