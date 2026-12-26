import { EngineLabel } from "@/config/engine";
import { PENDING_REQUESTS_MAX, type SentCodeRequest, getSentCodeRequests } from "@/features/dashboard/utils/code-request";
import type { IssueDetail } from "@/types/issue-detail";
import type { Label } from "@/types/github/label";
import { hasClaudeLabel } from "@/utils/claude-label";

function hasLabel(labels: readonly Label[], ...names: readonly string[]): boolean {
  return labels.some((label: Label): boolean => names.includes(label.name));
}

export function findCodeRequestBlock(detail: IssueDetail): string | null {
  if (detail.issue.state !== "open") {
    return "닫힌 이슈라 요청을 보내도 Claude 가 읽지 않아요.";
  }
  if (!hasClaudeLabel(detail.issue)) {
    return "claude 라벨이 없는 이슈라 요청을 남겨도 Claude 가 읽지 않아요.";
  }
  const waiting: number = getSentCodeRequests(detail.comments).filter((request: SentCodeRequest): boolean => !request.hasStartAfter).length;
  return waiting >= PENDING_REQUESTS_MAX
    ? `Claude 가 아직 읽지 않은 요청이 ${waiting}개 쌓였어요. 더 쌓이면 오래된 요청이 빠질 수 있어요. Claude 가 다시 시작한 뒤에 더 보내 주세요.`
    : null;
}

export function getTextAfterRequest(detail: IssueDetail): string {
  if (hasLabel(detail.issue.labels, EngineLabel.WORKING)) {
    return "Claude 가 지금 하는 작업을 마친 뒤에 다시 시작해서 고쳐요.";
  }
  if (hasLabel(detail.pullRequest?.labels ?? [], EngineLabel.TESTING, EngineLabel.REVIEWING)) {
    return "Claude 가 테스트나 리뷰를 기다리지 않고 다시 시작해서 고쳐요.";
  }
  return "Claude 가 보통 몇 분 안에 다시 시작해서 고쳐요. 다른 일을 하거나 쉬는 중이면 그 뒤에 시작해요.";
}
