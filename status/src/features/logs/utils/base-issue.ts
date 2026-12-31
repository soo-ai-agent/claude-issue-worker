import { REPOSITORY, findIssueNumber } from "@/config/dashboard";
import { RoleKey } from "@/config/engine";
import { parseHeader } from "@/features/logs/utils/logs";
import type { IssueOfPull } from "@/features/logs/types/issue-of-pull";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { PullRequest } from "@/types/github/pull-request";
import type { LogFile } from "@/types/log-file";

// 예: 「PR #18 생성됨 (claude/issue-17 → main)」
export const CREATED_PULL_PATTERN: RegExp = /^PR #([1-9]\d{0,8}) 생성됨 \((\S+) →/m;

export function findBaseIssue(header: LogHeader | null, target: LogRowTarget | null, findIssueOfPull: IssueOfPull): number | null {
  if (target === null || target.kind === "workspace") {
    return null;
  }
  if (target.kind === "issue") {
    return target.number;
  }
  return findIssueOfPull(target.number) ?? header?.issue ?? null;
}

export function makeIssueFinder(pullRequests: readonly PullRequest[], repository: string = REPOSITORY): IssueOfPull {
  return (pullNumber: number): number | null => {
    const found: PullRequest | undefined = pullRequests.find((pullRequest: PullRequest): boolean => pullRequest.number === pullNumber);
    if (found === undefined) {
      return null;
    }
    // 포크의 브랜치 이름은 남이 마음대로 지을 수 있어 이 저장소의 브랜치만 믿는다
    const isOwnBranch: boolean = found.head.repo?.full_name.toLowerCase() === repository.toLowerCase();
    return isOwnBranch ? findIssueNumber(found.head.ref) : null;
  };
}

export function makePullIssueMap(files: readonly LogFile[], getText: (file: LogFile) => string): Map<number, number> {
  const issueByPull: Map<number, number> = new Map<number, number>();
  for (const file of files) {
    if (file.role !== RoleKey.WORK) {
      continue;
    }
    const text: string = getText(file);
    const created: CreatedPull | null = findCreatedPull(text);
    // 로그 글에는 다른 PR 이야기가 섞일 수 있어 머리말의 이슈와 번호가 같을 때만 믿는다
    if (created !== null && parseHeader(text)?.target === `issue#${created.issue}`) {
      issueByPull.set(created.pull, created.issue);
    }
  }
  return issueByPull;
}

interface CreatedPull {
  pull: number;
  issue: number;
}

export function findCreatedPull(text: string): CreatedPull | null {
  const match: RegExpExecArray | null = CREATED_PULL_PATTERN.exec(text);
  if (match === null) {
    return null;
  }
  const issue: number | null = findIssueNumber(match[2]);
  return issue === null ? null : { pull: Number(match[1]), issue };
}
