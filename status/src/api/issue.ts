import { fetchRoleRuns } from "@/api/board";
import { fetchBranchCommits } from "@/api/branch";
import { api } from "@/api/common/client";
import { fetchChanges } from "@/api/workspace";
import { REPOSITORY, branchOfIssue } from "@/config/dashboard";
import { EngineLabel } from "@/config/engine";
import type { ChangedFile } from "@/features/workspace/types/workspace";
import type { IssueChange, IssueDetail, NewIssue } from "@/types/dashboard";
import type {
  Comment, Commit, CommitDetail, CommitFile, Issue, IssueEvent, Label, PullRequest, Repository, WorkflowRun,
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
};

/** 코멘트 하나를 읽습니다. 이슈와 PR 의 코멘트를 같은 경로로 읽어요. */
export function fetchComment(id: number): Promise<Comment> {
  return api.get<Comment>(`${ISSUES_PATH}/comments/${id}`, true);
}

/** 실행 화면 주소입니다. */
export function runUrl(runId: number): string {
  return `https://github.com/${REPOSITORY}/actions/runs/${runId}`;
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

function fetchEvents(number: number): Promise<IssueEvent[]> {
  return api.get<IssueEvent[]>(`${ISSUES_PATH}/${number}/events?per_page=100`);
}

export async function fetchIssueDetail(issueNumber: number): Promise<IssueDetail> {
  const owner: string = REPOSITORY.split("/")[0];
  const branch: string = branchOfIssue(issueNumber);
  const issueRequest: Promise<Issue> = api.get<Issue>(`${ISSUES_PATH}/${issueNumber}`);
  const commentsRequest: Promise<Comment[]> = fetchComments(issueNumber);
  const eventsRequest: Promise<IssueEvent[]> = fetchEvents(issueNumber);
  const pullRequestsRequest: Promise<PullRequest[]> = api.get<PullRequest[]>(
    `/pulls?head=${owner}:${encodeURIComponent(branch)}&state=all&per_page=1`,
  );
  const runsRequest: Promise<WorkflowRun[]> = fetchRoleRuns();
  const repositoryRequest: Promise<Repository> = api.get<Repository>("");

  const pullRequests: PullRequest[] = await pullRequestsRequest;
  const repository: Repository = await repositoryRequest;
  const issueParts = {
    issue: await issueRequest,
    comments: await commentsRequest,
    issueEvents: await eventsRequest,
    runs: await runsRequest,
  };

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
  // 목록에는 mergeable 이 없어 PR 하나를 다시 읽는다
  const pullRequestRequest: Promise<PullRequest> = api.get<PullRequest>(`/pulls/${number}`);
  const pullRequestCommentsRequest: Promise<Comment[]> = fetchComments(number);
  const pullRequestEventsRequest: Promise<IssueEvent[]> = fetchEvents(number);
  // 병합되면 커밋이 기준 브랜치에 들어가 비교가 비고, 정리가 브랜치를 지우면 404 가 난다. PR 의 커밋은 남는다
  const commitsRequest: Promise<Commit[]> = api.get<Commit[]>(`/pulls/${number}/commits?per_page=100`);
  const pullRequest: PullRequest = await pullRequestRequest;
  return {
    ...issueParts,
    pullRequest: pullRequest,
    pullRequestComments: await pullRequestCommentsRequest,
    pullRequestEvents: await pullRequestEventsRequest,
    commits: await commitsRequest,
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

/** 만든 이슈에 claude 라벨이 붙었는지 돌려줍니다. 쓰기 권한이 없는 토큰이면 GitHub 이 라벨을 말없이 뺍니다. */
export function hasClaudeLabel(issue: Issue): boolean {
  return issue.labels.some((label: Label) => label.name === CLAUDE_LABEL);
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
