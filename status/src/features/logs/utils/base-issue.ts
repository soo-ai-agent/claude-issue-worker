// 실행이 어느 이슈에서 시작한 일인지 찾는다. PR 을 두고 돈 실행도 그 PR 을 낳은 이슈로 묶는다
import { REPOSITORY, findIssueNumber } from "@/config/dashboard";
import { RoleKey } from "@/config/engine";
import { parseHeader } from "@/features/logs/utils/logs";
import type { IssueOfPull, LogHeader, LogRowTarget } from "@/features/logs/types";
import type { PullRequest } from "@/types/github";
import type { LogFile } from "@/types/shared";

// 예: 「PR #18 생성됨 (claude/issue-17 → main)」
const CREATED_PULL_PATTERN = /^PR #([1-9]\d{0,8}) 생성됨 \((\S+) →/m;

export function findBaseIssue(
  header: LogHeader | null,
  target: LogRowTarget | null,
  findIssueOfPull: IssueOfPull,
): number | null {
  if (target === null || target.kind === "workspace") {
    return null;
  }
  if (target.kind === "issue") {
    return target.number;
  }
  return findIssueOfPull(target.number) ?? header?.issue ?? null;
}

// PR 의 브랜치 이름(claude/issue-17)에서 이슈 번호를 읽는 함수를 만든다
export function makeIssueFinder(
  pullRequests: PullRequest[],
  repository: string = REPOSITORY,
): IssueOfPull {
  return (pullNumber) => {
    const found = pullRequests.find((pullRequest) => pullRequest.number === pullNumber);
    if (found === undefined) {
      return null;
    }
    // 포크의 브랜치 이름은 남이 마음대로 지을 수 있어 이 저장소의 브랜치만 믿는다
    const isOwnBranch = found.head.repo?.full_name.toLowerCase() === repository.toLowerCase();
    return isOwnBranch ? findIssueNumber(found.head.ref) : null;
  };
}

// 일꾼의 로그를 읽어 PR 번호마다 이슈 번호를 적은 표를 만든다. 보드에 없는 PR 의 이슈를 찾을 때 쓴다
export function makePullIssueMap(
  files: LogFile[],
  getText: (file: LogFile) => string,
): Map<number, number> {
  const issueByPull = new Map<number, number>();
  for (const file of files) {
    if (file.role !== RoleKey.WORK) {
      continue;
    }
    const text = getText(file);
    const created = findCreatedPull(text);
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
  const match = CREATED_PULL_PATTERN.exec(text);
  if (match === null) {
    return null;
  }
  const issue = findIssueNumber(match[2]);
  return issue === null ? null : { pull: Number(match[1]), issue };
}
