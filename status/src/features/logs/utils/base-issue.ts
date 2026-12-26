import { REPOSITORY, issueNumberOfBranch } from "@/config/dashboard";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { PullRequest } from "@/types/github/pull-request";

export function makeIssueFinder(pullRequests: readonly PullRequest[], repository: string = REPOSITORY): IssueOfPull {
  return (pullNumber: number): number | null => {
    const found: PullRequest | null = pullRequests.find((pullRequest: PullRequest): boolean => pullRequest.number === pullNumber) ?? null;
    // 포크의 브랜치 이름은 남이 마음대로 지을 수 있어 이 저장소의 브랜치만 믿는다
    const isOwnBranch: boolean = found?.head.repo?.full_name.toLowerCase() === repository.toLowerCase();
    return found === null || !isOwnBranch ? null : issueNumberOfBranch(found.head.ref);
  };
}

export interface CreatedPull {
  readonly pull: number;
  readonly issue: number;
}

export function findCreatedPull(text: string): CreatedPull | null {
  const match: RegExpExecArray | null = /^PR #([1-9]\d{0,8}) 생성됨 \((\S+) →/m.exec(text);
  const issue: number | null = match === null ? null : issueNumberOfBranch(match[2]);
  return match === null || issue === null ? null : { pull: Number(match[1]), issue: issue };
}

export function findBaseIssue(header: LogHeader | null, target: LogRowTarget | null, findIssueOfPull: IssueOfPull): number | null {
  if (target === null || target.kind === "workspace") {
    return null;
  }
  return target.kind === "issue" ? target.number : findIssueOfPull(target.number) ?? header?.issue ?? null;
}
