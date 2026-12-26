import { REPOSITORY, findIssueNumber } from "@/config/dashboard";
import { RoleKey } from "@/config/engine";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseHeader } from "@/features/logs/utils/logs";
import type { PullRequest } from "@/types/github/pull-request";
import type { LogFile } from "@/types/log-file";

const CREATED_PULL_BRANCH_PATTERN: RegExp = /^PR #([1-9]\d{0,8}) 생성됨 \((\S+) →/m;

export function makeIssueFinder(pullRequests: readonly PullRequest[], repository: string = REPOSITORY): IssueOfPull {
  return (pullNumber: number): number | null => {
    const found: PullRequest | null = pullRequests.find((pullRequest: PullRequest): boolean => pullRequest.number === pullNumber) ?? null;
    // 포크의 브랜치 이름은 남이 마음대로 지을 수 있어 이 저장소의 브랜치만 믿는다
    const isOwnBranch: boolean = found?.head.repo?.full_name.toLowerCase() === repository.toLowerCase();
    return found === null || !isOwnBranch ? null : findIssueNumber(found.head.ref);
  };
}

export interface CreatedPull {
  readonly pull: number;
  readonly issue: number;
}

export function findCreatedPull(text: string): CreatedPull | null {
  const match: RegExpExecArray | null = CREATED_PULL_BRANCH_PATTERN.exec(text);
  if (match === null) {
    return null;
  }
  const issue: number | null = findIssueNumber(match[2]);
  return issue === null ? null : { pull: Number(match[1]), issue: issue };
}

// 로그 글에는 다른 PR 이야기가 섞일 수 있어 머리말의 이슈와 번호가 같을 때만 믿는다
export function makePullIssueMap(files: readonly LogFile[], getText: (file: LogFile) => string): Map<number, number> {
  const issueByPull: Map<number, number> = new Map();
  for (const file of files.filter((found: LogFile): boolean => found.role === RoleKey.WORK)) {
    const text: string = getText(file);
    const created: CreatedPull | null = findCreatedPull(text);
    if (created !== null && parseHeader(text)?.target === `issue#${created.issue}`) {
      issueByPull.set(created.pull, created.issue);
    }
  }
  return issueByPull;
}

export function findBaseIssue(header: LogHeader | null, target: LogRowTarget | null, findIssueOfPull: IssueOfPull): number | null {
  if (target === null || target.kind === "workspace") {
    return null;
  }
  return target.kind === "issue" ? target.number : findIssueOfPull(target.number) ?? header?.issue ?? null;
}
