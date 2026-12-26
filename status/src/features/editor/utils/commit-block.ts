import { BranchRefusedError } from "@/features/editor/api/commit";
import { EngineLabel } from "@/config/engine";
import type { IssueDetail } from "@/types/issue-detail";
import type { Label } from "@/types/github/label";

/** 직접 고쳐 올릴 수 없는 까닭입니다. */
export interface CommitBlock {
  readonly reason: string;
  // true 면 고치기도 막는다(닫힌 이슈, 없는 브랜치). false 면 잠깐 막힌 것이라 고치기는 되고 올리기만 기다린다
  readonly isLasting: boolean;
}

function hasLabel(labels: readonly Label[], ...names: readonly string[]): boolean {
  return labels.some((label: Label): boolean => names.includes(label.name));
}

// 고치기도 막는다
function lasting(reason: string): CommitBlock {
  return { reason: reason, isLasting: true };
}

// 올리기만 기다린다
function waiting(reason: string): CommitBlock {
  return { reason: reason, isLasting: false };
}

/**
 * 화면이 보여 주는 브랜치에 사람이 직접 커밋을 올려도 되는지 봅니다. 되면 null 이에요.
 * 기본 브랜치(이슈가 없음)는 그 사이 새 커밋이 올라왔는지만 봐요. 아래는 이슈의 작업 브랜치(claude/issue-N)의 규칙이에요.
 *
 * 엔진의 사정에 맞춘 규칙이에요:
 * - 닫힌 이슈의 브랜치는 정리(cleanup)가 지워요. 병합된 PR 의 브랜치에 올려도 어디에도 반영되지 않아요.
 * - 일꾼과 테스터는 같은 브랜치에 강제 없이 push 해요. 도는 중에 사람이 올리면 그 push 가 거절돼 실행이 멈춰요(test/test 의 push_tests).
 *
 * @param detail - 이슈. 기본 브랜치를 보고 있으면 null.
 * @param branchHead - 작업 브랜치의 머리 커밋. 브랜치가 없으면 null, 아직 읽지 못했으면 undefined.
 * @param codeRef - 화면이 보여 주는 커밋.
 */
export function commitBlockOf(detail: IssueDetail | null, branchHead: string | null | undefined, codeRef: string): CommitBlock | null {
  if (detail === null) {
    return branchHead === codeRef ? null : waiting("그 사이 새 커밋이 올라왔어요. 화면이 새 코드를 읽는 중이니 잠시 뒤에 올려 주세요.");
  }
  if (detail.issue.state !== "open") {
    return lasting("닫힌 이슈라 여기서 직접 고쳐 올릴 수 없어요. 더 고칠 것이 있으면 새 이슈로 맡겨 주세요.");
  }
  if (detail.pullRequest !== null && detail.pullRequest.merged_at !== null) {
    return lasting("이 이슈의 PR 이 이미 병합돼서 작업 브랜치에 더 올릴 수 없어요.");
  }
  if (detail.pullRequest !== null && detail.pullRequest.state !== "open") {
    return lasting("이 이슈의 PR 이 닫혀 있어 작업 브랜치에 올릴 수 없어요.");
  }
  if (branchHead === undefined) {
    return waiting("작업 브랜치를 확인하는 중이에요.");
  }
  if (branchHead === null) {
    return lasting(codeRef === "HEAD"
      ? "아직 이 이슈의 작업 브랜치가 없어요. Claude 가 한 번 작업해 브랜치를 만든 뒤에 직접 고칠 수 있어요. 지금 저장소의 코드를 고치려면 위에서 「기본 코드」를 골라 주세요."
      : "작업 브랜치가 지워져서 올릴 수 없어요.");
  }
  if (hasLabel(detail.issue.labels, EngineLabel.WORKING)) {
    return waiting("지금 Claude 가 이 이슈를 작업하는 중이에요. 같은 브랜치에 함께 올리면 서로 엉켜요. 작업이 끝난 뒤에 올려 주세요. 내 수정은 그대로 남아 있어요.");
  }
  if (hasLabel(detail.pullRequest?.labels ?? [], EngineLabel.TESTING, EngineLabel.REVIEWING, EngineLabel.FIXING)) {
    return waiting("지금 이 이슈의 테스트나 리뷰, 다시 고치기가 도는 중이에요. 끝난 뒤에 올려 주세요. 지금 올리면 그 실행이 멈출 수 있어요. 내 수정은 그대로 남아 있어요.");
  }
  if (branchHead !== codeRef) {
    return waiting("그 사이 새 커밋이 올라왔어요. 화면이 새 코드를 읽는 중이니 잠시 뒤에 올려 주세요.");
  }
  return null;
}

/**
 * 이 화면에서 올린 커밋이 아직 검사(테스트와 리뷰)를 거치지 않은 채 맨 앞에 있는지 봅니다.
 * 사람이 직접 올린 커밋에는 엔진이 테스터와 리뷰어를 다시 돌리지 않고, PR 의 통과 라벨(claude-passed)도 그대로 남아요.
 * 다른 브라우저에서도 보이는 경고는 unreviewedHeadOf 가 맡아요. 이것은 PR 이 없거나 리뷰한 적이 없는 이슈에서도 올린 사람에게 알리려고 둬요.
 *
 * @param committed - 이 화면에서 마지막으로 올린 커밋.
 * @param head - 지금 작업 브랜치의 머리 커밋.
 * @param reviewedSha - 리뷰어가 마지막으로 본 커밋. 리뷰한 적이 없으면 null.
 */
export function isUnchecked(committed: string | null, head: string, reviewedSha: string | null): boolean {
  return committed !== null && committed === head && reviewedSha !== committed;
}

/**
 * GitHub 이 브랜치에 바로 올리기를 거절한 오류(브랜치 보호 등)인지 봅니다.
 *
 * @param error - 커밋 올리기가 낸 오류. 없으면 null.
 * @returns 거절이면 GitHub 이 알려 준 이유(없으면 빈 글자). 거절이 아니면 null.
 */
export function refusedReasonOf(error: Error | null): string | null {
  return error instanceof BranchRefusedError ? error.reason : null;
}

/** PR 에 「통과」로 보이는 라벨이 남아 있는지 봅니다. */
export function looksPassed(labels: readonly Label[]): boolean {
  return hasLabel(labels, EngineLabel.PASSED, EngineLabel.CI);
}
