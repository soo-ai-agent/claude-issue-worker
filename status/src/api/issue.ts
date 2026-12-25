import { fetchRoleRuns } from "@/api/board";
import { fetchBranchCommits } from "@/api/branch";
import { api } from "@/api/common/client";
import { fetchChanges } from "@/api/workspace";
import { REPOSITORY, branchOfIssue, runUrl } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { ChangedFile } from "@/features/workspace/types/workspace";
import type { IssueChange, IssueDetail, NewIssue } from "@/types/dashboard";
import type {
  Comment, Commit, CommitDetail, CommitFile, Issue, IssueEvent, PullRequest, Repository,
} from "@/types/github";

const ISSUES_PATH: string = "/issues";

export const issueQueryKeys = {
  // 이슈 상세 전부. 이슈마다의 키(detail)가 이것으로 시작한다
  all: ["issue"] as const,
  detail: (issueNumber: number) => ["issue", issueNumber] as const,
  commitFiles: (sha: string) => ["commit-files", sha] as const,
  comment: (id: number) => ["comment", id] as const,
  jobUrl: (runId: number) => ["job-url", runId] as const,
  codeTree: (ref: string) => ["code-tree", ref] as const,
  changedFiles: (issueNumber: number, ref: string) => ["issue-changed-files", issueNumber, ref] as const,
  // 사람 확인이 필요한 이슈의 까닭을 읽는 코멘트. 이슈나 PR 이 바뀐 때가 달라지면 다시 읽는다
  personComments: (issueNumber: number, changedAt: string) => ["person-comments", issueNumber, changedAt] as const,
};

/** 코멘트 하나를 읽습니다. 이슈와 PR 의 코멘트를 같은 경로로 읽어요. */
export function fetchComment(id: number): Promise<Comment> {
  return api.get<Comment>(`${ISSUES_PATH}/comments/${id}`, true);
}

/** 실행의 첫 잡 주소입니다. GitHub 이 그 화면에서 로그를 실시간으로 흘려 보여 줘요. 잡이 아직 없으면 실행 주소를 돌려줘요. */
export async function fetchJobUrl(runId: number): Promise<string> {
  const list: { jobs: { html_url: string }[] } = await api.get(`/actions/runs/${runId}/jobs`);
  return list.jobs[0]?.html_url ?? runUrl(runId);
}

// 오래된 것부터 온다. 역할마다 코멘트가 늘어 100개를 넘으면 지금 실행의 활동 코멘트가 다음 쪽에 있다
/** 이슈나 PR 의 코멘트를 모두 읽습니다. */
export async function fetchComments(number: number): Promise<Comment[]> {
  const comments: Comment[] = [];
  for (let page: number = 1; ; page++) {
    const part: Comment[] = await api.get<Comment[]>(`${ISSUES_PATH}/${number}/comments?per_page=100&page=${page}`);
    comments.push(...part);
    if (part.length < 100) {
      return comments;
    }
  }
}

/**
 * 이슈와 그 PR 의 코멘트만 읽습니다. 목록 화면이 사람 확인이 필요한 이슈의 까닭을 읽을 때 써요.
 * 이슈 상세(fetchIssueDetail)는 요청이 열 개쯤이라 목록에서 이슈마다 부르지 않아요.
 */
export async function fetchPersonComments(
  issueNumber: number, pullRequestNumber: number | null,
): Promise<Pick<IssueDetail, "comments" | "pullRequestComments">> {
  const [comments, pullRequestComments] = await Promise.all([
    fetchComments(issueNumber),
    pullRequestNumber === null ? [] : fetchComments(pullRequestNumber),
  ]);
  return { comments: comments, pullRequestComments: pullRequestComments };
}

function fetchEvents(number: number): Promise<IssueEvent[]> {
  return api.get<IssueEvent[]>(`${ISSUES_PATH}/${number}/events?per_page=100`);
}

export async function fetchIssueDetail(issueNumber: number): Promise<IssueDetail> {
  const owner: string = REPOSITORY.split("/")[0];
  const branch: string = branchOfIssue(issueNumber);
  // 함께 보낸 요청은 Promise.all 로 한꺼번에 기다린다. 하나씩 기다리면 먼저 실패한 요청을 아무도 받지 않아
  // 없는 이슈(404)에서 「잡히지 않은 오류」가 요청 수만큼 브라우저에 남는다
  const [issue, comments, issueEvents, pullRequests, runs, repository] = await Promise.all([
    api.get<Issue>(`${ISSUES_PATH}/${issueNumber}`),
    fetchComments(issueNumber),
    fetchEvents(issueNumber),
    api.get<PullRequest[]>(`/pulls?head=${owner}:${encodeURIComponent(branch)}&state=all&per_page=1`),
    fetchRoleRuns(),
    api.get<Repository>(""),
  ]);
  const issueParts = { issue: issue, comments: comments, issueEvents: issueEvents, runs: runs };

  if (pullRequests.length === 0) {
    return {
      ...issueParts,
      pullRequest: null,
      pullRequestComments: [],
      pullRequestEvents: [],
      commits: await fetchBranchCommits(repository.default_branch, branch),
    };
  }
  const number: number = pullRequests[0].number;
  const [pullRequest, pullRequestComments, pullRequestEvents, commits] = await Promise.all([
    // 목록에는 mergeable 이 없어 PR 하나를 다시 읽는다
    api.get<PullRequest>(`/pulls/${number}`),
    fetchComments(number),
    fetchEvents(number),
    // 병합되면 커밋이 기준 브랜치에 들어가 비교가 비고, 정리가 브랜치를 지우면 404 가 난다. PR 의 커밋은 남는다
    api.get<Commit[]>(`/pulls/${number}/commits?per_page=100`),
  ]);
  return {
    ...issueParts,
    pullRequest: pullRequest,
    pullRequestComments: pullRequestComments,
    pullRequestEvents: pullRequestEvents,
    commits: commits,
  };
}

export async function fetchCommitFiles(sha: string): Promise<readonly CommitFile[]> {
  const detail: CommitDetail = await api.get<CommitDetail>(`/commits/${encodeURIComponent(sha)}`);
  return detail.files;
}

// GitHub 이 한 번에 주는 가장 많은 수. 넘는 파일은 「바뀜」 표시 없이 보인다
export const CHANGED_FILES_MAX: number = 100;

/**
 * 이 이슈의 작업으로 바뀐 파일입니다. PR 이 있으면 PR 의 파일, 없으면 기본 브랜치와 작업 브랜치를 견줍니다.
 * 커밋이 아직 없으면 요청 없이 빈 목록이에요.
 */
export async function fetchIssueChangedFiles(detail: IssueDetail): Promise<readonly ChangedFile[]> {
  if (detail.pullRequest !== null) {
    return api.get<ChangedFile[]>(`/pulls/${detail.pullRequest.number}/files?per_page=${CHANGED_FILES_MAX}`);
  }
  if (detail.commits.length === 0) {
    return [];
  }
  return await fetchChanges("HEAD", branchOfIssue(detail.issue.number)) ?? [];
}

const CLAUDE_LABEL: string = EngineLabel.CLAUDE;

export function createIssue(newIssue: NewIssue): Promise<Issue> {
  return api.post<Issue, NewIssue & { labels: string[] }>(ISSUES_PATH, { ...newIssue, labels: [CLAUDE_LABEL] });
}

export function updateIssue(change: IssueChange): Promise<Issue> {
  return api.patch<Issue, NewIssue>(`${ISSUES_PATH}/${change.issueNumber}`, { title: change.title, body: change.body });
}

/** 이슈에 코멘트를 남깁니다. 쓰기 권한자의 코멘트는 엔진이 답이나 다시 착수하라는 요청으로 읽습니다. */
export function createComment(issueNumber: number, body: string): Promise<Comment> {
  return api.post<Comment, { body: string }>(`${ISSUES_PATH}/${issueNumber}/comments`, { body: body });
}

/** 이슈를 닫습니다. GitHub 은 이슈를 지우지 못하게 하므로 닫는 것이 지우기입니다. */
export function closeIssue(issueNumber: number): Promise<Issue> {
  return api.patch<Issue, { state: string }>(`${ISSUES_PATH}/${issueNumber}`, { state: "closed" });
}
