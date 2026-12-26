import { EngineLabel } from "@/config/engine";
import type { CheckRun } from "@/types/github/check-run";
import type { Label } from "@/types/github/label";
import type { PullRequest } from "@/types/github/pull-request";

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
  const failed: CheckRun | null = checks.find((check: CheckRun): boolean => check.conclusion !== null && FAILED_CONCLUSIONS.includes(check.conclusion)) ?? null;
  if (failed !== null) {
    return `실패한 검사가 있어요: ${failed.name}`;
  }
  const running: CheckRun | null = checks.find((check: CheckRun): boolean => check.status !== "completed") ?? null;
  if (running !== null) {
    return `아직 끝나지 않은 검사가 있어요: ${running.name}`;
  }
  return null;
}

// 엔진(watch/watch 의 REVIEW_MARK)과 같은 무늬. 줄 머리에서만 읽는다: 코멘트에 인용된 diff 의 줄은 표식이 되지 못한다
const REVIEW_MARK: RegExp = /^<!-- claude-review sha=([0-9a-f]{40}) -->/m;

/**
 * 리뷰어가 마지막으로 본 커밋입니다. 리뷰어는 본 커밋을 리뷰 코멘트 끝에 적어요(review/review). 리뷰한 적이 없으면 null 이에요.
 *
 * ponytail: 표식을 누가 썼는지는 보지 않는다(엔진은 봇이 쓴 코멘트만 믿는다). 화면의 경고를 띄우고 내리는 데만 쓰고, 병합을 푸는 데는 쓰지 않는다.
 * 올릴 길: 코멘트의 글쓴이(user.login)를 읽어 엔진 계정과 견준다.
 *
 * @param comments - PR 코멘트. 오래된 것부터.
 */
export function reviewedShaOf(comments: readonly { readonly body: string }[]): string | null {
  for (let index: number = comments.length - 1; index >= 0; index -= 1) {
    const found: RegExpExecArray | null = REVIEW_MARK.exec(comments[index].body);
    if (found !== null) {
      return found[1];
    }
  }
  return null;
}

/**
 * 「통과」로 보이는 열린 PR 의 맨 앞 커밋이 리뷰 뒤에 올라온 것이면 그 커밋을 돌려줍니다. 아니면 null 이에요.
 *
 * 사람이 작업 브랜치에 직접 올린 커밋에는 엔진이 테스터와 리뷰어를 다시 돌리지 않고 통과 라벨도 그대로 둬요.
 * 엔진의 자동 병합은 「리뷰한 커밋이 지금 커밋과 같음」을 봐서 막지만(watch/watch 의 관문), 사람의 병합 버튼에는 그 검사가 없어 화면이 알려요.
 * 테스트, 리뷰, 다시 고치기가 도는 중에는 곧 다시 검사되므로 알리지 않아요. 리뷰어를 쓰지 않는 저장소(표식 없음)도 알 수 없어 알리지 않아요.
 */
export function unreviewedHeadOf(pullRequest: PullRequest | null, comments: readonly { readonly body: string }[]): string | null {
  if (pullRequest === null || pullRequest.state !== "open") {
    return null;
  }
  const looksPassed: boolean = pullRequest.labels.some((label: Label): boolean => label.name === EngineLabel.PASSED || label.name === EngineLabel.CI);
  const reviewed: string | null = reviewedShaOf(comments);
  return looksPassed && reviewed !== null && reviewed !== pullRequest.head.sha ? pullRequest.head.sha : null;
}
