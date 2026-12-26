import { REPOSITORY, issueNumberOfBranch } from "@/config/dashboard";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { PullRequest } from "@/types/github/pull-request";

/**
 * 열린 PR 의 head 브랜치(claude/issue-N)로 PR 번호에서 이슈 번호를 찾는 함수를 만들어요.
 * 포크의 브랜치 이름은 남이 정하므로 이 저장소의 브랜치만 믿어요.
 */
export function issueOfPullIn(pullRequests: readonly PullRequest[], repository: string = REPOSITORY): IssueOfPull {
  return (pullNumber: number): number | null => {
    const found: PullRequest | null = pullRequests.find((pullRequest: PullRequest): boolean => pullRequest.number === pullNumber) ?? null;
    // GitHub 은 저장소 이름의 대소문자를 가리지 않아요
    const isOwnBranch: boolean = found?.head.repo?.full_name.toLowerCase() === repository.toLowerCase();
    return found === null || !isOwnBranch ? null : issueNumberOfBranch(found.head.ref);
  };
}

/** 일꾼이 만든 PR 과 그 이슈 번호입니다. */
export interface CreatedPull {
  readonly pull: number;
  readonly issue: number;
}

/** 일꾼 로그의 「PR #18 생성됨 (claude/issue-17 → main)」 줄에서 PR 과 이슈 번호를 읽어요. 없으면 null 이에요. */
export function createdPullOf(text: string): CreatedPull | null {
  const match: RegExpExecArray | null = /^PR #([1-9]\d{0,8}) 생성됨 \((\S+) →/m.exec(text);
  const issue: number | null = match === null ? null : issueNumberOfBranch(match[2]);
  return match === null || issue === null ? null : { pull: Number(match[1]), issue: issue };
}

/**
 * 이 실행이 어느 이슈의 일인지 정해요. 대상이 이슈면 그 번호, 대상이 PR 이면 issueOfPull → 머리말의 issue 순서예요.
 *
 * @param issueOfPull - PR 번호로 이슈 번호를 찾는 함수. 보드의 열린 PR 에서 읽어요.
 */
export function baseIssueOf(header: LogHeader | null, target: LogRowTarget | null, issueOfPull: IssueOfPull): number | null {
  if (target === null || target.kind === "workspace") {
    return null;
  }
  return target.kind === "issue" ? target.number : issueOfPull(target.number) ?? header?.issue ?? null;
}
