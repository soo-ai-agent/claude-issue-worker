import type { CheckRun, PullRequest } from "@/types/github";

// GitHub 의 병합 상자가 막는 결과만 실패로 본다. 취소, 건너뜀, 중립은 막지 않는다
const FAILED_CONCLUSIONS: readonly string[] = ["failure", "timed_out", "action_required", "startup_failure"];

/**
 * PR 을 지금 병합하면 안 되는 이유를 찾습니다.
 *
 * 어떤 검사가 필수인지는 토큰으로 읽을 수 없어 모든 검사를 봅니다.
 *
 * @param pullRequest - 열린 PR.
 * @param checks - 머리 커밋의 검사. 아직 읽지 못했으면 undefined 이고, 그때도 막습니다.
 * @returns 막는 이유. 병합해도 되면 null.
 */
export function findMergeBlock(pullRequest: PullRequest, checks: readonly CheckRun[] | undefined): string | null {
  if (pullRequest.draft) {
    return "초안 PR 이라 병합할 수 없어요.";
  }
  if (pullRequest.mergeable === false) {
    return "충돌이 있어 병합할 수 없어요. 브랜치를 먼저 고쳐 주세요.";
  }
  // 검사를 못 읽었으면 막는다. 못 읽은 채 병합하면 실패한 검사를 놓친다
  if (checks === undefined) {
    return "검사 결과를 아직 읽지 못했어요.";
  }
  const failed: CheckRun | undefined = checks.find(
    (check: CheckRun) => check.conclusion !== null && FAILED_CONCLUSIONS.includes(check.conclusion),
  );
  if (failed !== undefined) {
    return `실패한 검사가 있어요: ${failed.name}`;
  }
  const running: CheckRun | undefined = checks.find((check: CheckRun) => check.status !== "completed");
  if (running !== undefined) {
    return `아직 끝나지 않은 검사가 있어요: ${running.name}`;
  }
  return null;
}
