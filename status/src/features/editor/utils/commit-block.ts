import { BranchRefusedError } from "@/features/editor/api/commit";
import { EngineLabel } from "@/config/engine";
import type { IssueDetail } from "@/types/issue-detail";
import type { Label } from "@/types/github/label";

export interface CommitBlock {
  readonly reason: string;
  readonly isLasting: boolean;
}

function hasLabel(labels: readonly Label[], ...names: readonly string[]): boolean {
  return labels.some((label: Label): boolean => names.includes(label.name));
}

function makeLastingBlock(reason: string): CommitBlock {
  return { reason: reason, isLasting: true };
}

function makeWaitingBlock(reason: string): CommitBlock {
  return { reason: reason, isLasting: false };
}

export function findCommitBlock(detail: IssueDetail | null, branchHead: string | null | undefined, codeRef: string): CommitBlock | null {
  if (detail === null) {
    return branchHead === codeRef ? null : makeWaitingBlock("그 사이 새 커밋이 올라왔어요. 화면이 새 코드를 읽는 중이니 잠시 뒤에 올려 주세요.");
  }
  if (detail.issue.state !== "open") {
    return makeLastingBlock("닫힌 이슈라 여기서 직접 고쳐 올릴 수 없어요. 더 고칠 것이 있으면 새 이슈로 맡겨 주세요.");
  }
  if (detail.pullRequest !== null && detail.pullRequest.merged_at !== null) {
    return makeLastingBlock("이 이슈의 PR 이 이미 병합돼서 작업 브랜치에 더 올릴 수 없어요.");
  }
  if (detail.pullRequest !== null && detail.pullRequest.state !== "open") {
    return makeLastingBlock("이 이슈의 PR 이 닫혀 있어 작업 브랜치에 올릴 수 없어요.");
  }
  if (branchHead === undefined) {
    return makeWaitingBlock("작업 브랜치를 확인하는 중이에요.");
  }
  if (branchHead === null) {
    return makeLastingBlock(codeRef === "HEAD"
      ? "아직 이 이슈의 작업 브랜치가 없어요. Claude 가 한 번 작업해 브랜치를 만든 뒤에 직접 고칠 수 있어요. 지금 저장소의 코드를 고치려면 위에서 「기본 코드」를 골라 주세요."
      : "작업 브랜치가 지워져서 올릴 수 없어요.");
  }
  if (hasLabel(detail.issue.labels, EngineLabel.WORKING)) {
    return makeWaitingBlock("지금 Claude 가 이 이슈를 작업하는 중이에요. 같은 브랜치에 함께 올리면 서로 엉켜요. 작업이 끝난 뒤에 올려 주세요. 내 수정은 그대로 남아 있어요.");
  }
  if (hasLabel(detail.pullRequest?.labels ?? [], EngineLabel.TESTING, EngineLabel.REVIEWING, EngineLabel.FIXING)) {
    return makeWaitingBlock("지금 이 이슈의 테스트나 리뷰, 다시 고치기가 도는 중이에요. 끝난 뒤에 올려 주세요. 지금 올리면 그 실행이 멈출 수 있어요. 내 수정은 그대로 남아 있어요.");
  }
  if (branchHead !== codeRef) {
    return makeWaitingBlock("그 사이 새 커밋이 올라왔어요. 화면이 새 코드를 읽는 중이니 잠시 뒤에 올려 주세요.");
  }
  return null;
}

// 엔진은 사람이 올린 커밋을 검사하지 않고, PR 의 통과 라벨도 그대로 둔다
export function isUnchecked(committed: string | null, head: string, reviewedSha: string | null): boolean {
  return committed !== null && committed === head && reviewedSha !== committed;
}

export function findRefusedReason(error: Error | null): string | null {
  return error instanceof BranchRefusedError ? error.reason : null;
}

export function hasPassedLabel(labels: readonly Label[]): boolean {
  return hasLabel(labels, EngineLabel.PASSED, EngineLabel.CI);
}
