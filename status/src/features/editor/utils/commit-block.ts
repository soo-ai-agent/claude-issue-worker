import type { Label } from "@/types/github";
import { EngineLabel } from "@/config/engine";
import { NO_BRANCH_HEAD } from "@/features/editor/api/commit";
import { hasLabel } from "@/utils/claude-label";
import type { IssueDetail } from "@/types/shared";

export enum BlockKind {
  NONE = "none",
  TEMPORARY = "temporary",
  LASTING = "lasting",
}

export interface CommitBlock {
  kind: BlockKind;
  reason: string;
}

const CHECKING_LABELS: string[] = [EngineLabel.TESTING, EngineLabel.REVIEWING, EngineLabel.FIXING];

const NO_BLOCK: CommitBlock = { kind: BlockKind.NONE, reason: "" };
const CLOSED_ISSUE: CommitBlock = {
  kind: BlockKind.LASTING,
  reason: "닫힌 이슈라 여기서 직접 고쳐 올릴 수 없어요. 더 고칠 것이 있으면 새 이슈로 맡겨 주세요.",
};
const MERGED_PULL_REQUEST: CommitBlock = {
  kind: BlockKind.LASTING,
  reason: "이 이슈의 PR 이 이미 병합돼서 작업 브랜치에 더 올릴 수 없어요.",
};
const CLOSED_PULL_REQUEST: CommitBlock = {
  kind: BlockKind.LASTING,
  reason: "이 이슈의 PR 이 닫혀 있어 작업 브랜치에 올릴 수 없어요.",
};
const NO_BRANCH_YET: CommitBlock = {
  kind: BlockKind.LASTING,
  reason: "아직 이 이슈의 작업 브랜치가 없어요. Claude 가 한 번 작업해 브랜치를 만든 뒤에 직접 고칠 수 있어요. 지금 저장소의 코드를 고치려면 위에서 「기본 코드」를 골라 주세요.",
};
const DELETED_BRANCH: CommitBlock = {
  kind: BlockKind.LASTING,
  reason: "작업 브랜치가 지워져서 올릴 수 없어요.",
};
const CHECKING_BRANCH: CommitBlock = {
  kind: BlockKind.TEMPORARY,
  reason: "작업 브랜치를 확인하는 중이에요.",
};
const CLAUDE_WORKING: CommitBlock = {
  kind: BlockKind.TEMPORARY,
  reason: "지금 Claude 가 이 이슈를 작업하는 중이에요. 같은 브랜치에 함께 올리면 서로 엉켜요. 작업이 끝난 뒤에 올려 주세요. 내 수정은 그대로 남아 있어요.",
};
const CHECKS_RUNNING: CommitBlock = {
  kind: BlockKind.TEMPORARY,
  reason: "지금 이 이슈의 테스트나 리뷰, 다시 고치기가 도는 중이에요. 끝난 뒤에 올려 주세요. 지금 올리면 그 실행이 멈출 수 있어요. 내 수정은 그대로 남아 있어요.",
};
const NEW_COMMIT_ARRIVED: CommitBlock = {
  kind: BlockKind.TEMPORARY,
  reason: "그 사이 새 커밋이 올라왔어요. 화면이 새 코드를 읽는 중이니 잠시 뒤에 올려 주세요.",
};
export const LOADING_NEW_CODE: CommitBlock = {
  kind: BlockKind.TEMPORARY,
  reason: "화면이 새 코드를 읽는 중이에요. 잠시 뒤에 올려 주세요.",
};

export function findCommitBlock(detail: IssueDetail | null, branchHead: string | undefined, codeRef: string): CommitBlock {
  const issueBlock: CommitBlock = detail === null ? NO_BLOCK : findIssueBlock(detail, branchHead, codeRef);
  if (issueBlock.kind !== BlockKind.NONE) {
    return issueBlock;
  }
  return branchHead === codeRef ? NO_BLOCK : NEW_COMMIT_ARRIVED;
}

function findIssueBlock({ issue, pullRequest }: IssueDetail, branchHead: string | undefined, codeRef: string): CommitBlock {
  if (issue.state !== "open") {
    return CLOSED_ISSUE;
  }
  if (pullRequest !== null && pullRequest.merged_at !== "") {
    return MERGED_PULL_REQUEST;
  }
  if (pullRequest !== null && pullRequest.state !== "open") {
    return CLOSED_PULL_REQUEST;
  }
  if (branchHead === undefined) {
    return CHECKING_BRANCH;
  }
  if (branchHead === NO_BRANCH_HEAD) {
    return codeRef === "HEAD" ? NO_BRANCH_YET : DELETED_BRANCH;
  }
  if (hasLabel(issue, EngineLabel.WORKING)) {
    return CLAUDE_WORKING;
  }
  const pullRequestLabels: Label[] = pullRequest?.labels ?? [];
  if (pullRequestLabels.some((label: Label): boolean => CHECKING_LABELS.includes(label.name))) {
    return CHECKS_RUNNING;
  }
  return NO_BLOCK;
}

// 엔진은 사람이 올린 커밋을 검사하지 않고, PR 의 통과 라벨도 그대로 둔다
export function isUnchecked(committed: string, head: string, reviewedSha: string): boolean {
  return committed === head && reviewedSha !== committed;
}
