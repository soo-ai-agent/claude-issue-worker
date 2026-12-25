/** GitHub REST API 응답 가운데 대시보드가 읽는 필드입니다. */

export interface Label {
  readonly name: string;
}

export interface Issue {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly html_url: string;
  // 본문을 비워 만든 이슈는 GitHub 이 null 로 보낸다
  readonly body: string | null;
  readonly labels: readonly Label[];
  // 마일스톤이 없으면 null. 시험용 가짜 이슈는 비워 둘 수 있게 선택으로 둔다
  readonly milestone?: Milestone | null;
}

export interface Milestone {
  readonly title: string;
  readonly html_url: string;
  // 마감일을 정하지 않은 마일스톤은 null
  readonly due_on: string | null;
}

export interface BranchRef {
  readonly ref: string;
}

export interface HeadRef extends BranchRef {
  readonly sha: string;
  // 브랜치가 있는 저장소. 포크가 지워졌으면 null
  readonly repo?: { readonly full_name: string } | null;
}

export interface PullRequest {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly html_url: string;
  readonly updated_at: string;
  // 병합되지 않은 PR 은 GitHub 이 null 로 보낸다
  readonly merged_at: string | null;
  readonly draft: boolean;
  // PR 하나를 읽을 때만 온다. GitHub 이 아직 계산하지 못했으면 null 이다
  readonly mergeable?: boolean | null;
  readonly head: HeadRef;
  readonly base: BranchRef;
  readonly labels: readonly Label[];
}

export interface WorkflowRun {
  readonly id: number;
  readonly name: string;
  readonly path: string;
  readonly display_title: string;
  readonly status: string;
  // 끝나지 않은 실행은 GitHub 이 null 로 보낸다
  readonly conclusion: string | null;
  readonly run_started_at: string;
  readonly updated_at: string;
  readonly html_url: string;
}

export interface WorkflowRunList {
  readonly workflow_runs: readonly WorkflowRun[];
}

export interface Commit {
  readonly sha: string;
  readonly html_url: string;
  readonly commit: {
    readonly message: string;
    readonly committer: { readonly date: string };
  };
}

export interface Comparison {
  readonly commits: readonly Commit[];
}

export interface CommitFile {
  readonly filename: string;
  readonly additions: number;
  readonly deletions: number;
  // added, removed, modified, renamed 들
  readonly status: string;
  // 이름을 바꾼 파일에만 온다
  readonly previous_filename?: string;
  // 바이너리이거나 너무 큰 파일에는 오지 않는다
  readonly patch?: string;
}

export interface CommitDetail {
  readonly files: readonly CommitFile[];
}

export interface Comment {
  readonly id: number;
  readonly body: string;
  readonly created_at: string;
  // 활동 코멘트는 도는 동안 고쳐 쓰므로 만든 시각보다 늦다
  readonly updated_at: string;
  readonly html_url: string;
  readonly issue_url: string;
  // 쓴 사람과 이 저장소의 관계. OWNER, MEMBER, COLLABORATOR, CONTRIBUTOR, NONE 따위
  readonly author_association: string;
}

export interface PlainIssueEvent {
  readonly event: string;
  readonly created_at: string;
}

/** 라벨을 붙이거나 뗀 기록에만 label 이 있습니다. */
export interface LabelIssueEvent extends PlainIssueEvent {
  readonly label: Label;
}

export type IssueEvent = PlainIssueEvent | LabelIssueEvent;

/** 저장소 전체 기록에는 어느 이슈의 것인지가 함께 옵니다. */
export type RepositoryIssueEvent = IssueEvent & { readonly issue: { readonly number: number } };

export interface Workflow {
  readonly state: string;
  readonly path: string;
}

export interface WorkflowList {
  readonly workflows: readonly Workflow[];
}

export interface SecretList {
  readonly secrets: readonly { readonly name: string }[];
}

export interface RateLimit {
  readonly rate: { readonly remaining: number; readonly limit: number };
}

export interface Repository {
  readonly default_branch: string;
  readonly full_name: string;
  readonly private: boolean;
  // 토큰으로 읽으면 그 토큰이 이 저장소에 무엇을 할 수 있는지가 함께 온다
  readonly permissions?: { readonly admin: boolean; readonly push: boolean };
}

export interface FileContent {
  readonly sha: string;
  // 1MB 를 넘는 파일은 빈 글자로 온다
  readonly content: string;
  readonly size: number;
}

export interface ContentEntry {
  readonly name: string;
  readonly path: string;
  readonly type: string;
  readonly sha: string;
}

export interface CheckRun {
  readonly id: number;
  readonly name: string;
  readonly status: string;
  // 끝나지 않은 검사는 GitHub 이 null 로 보낸다
  readonly conclusion: string | null;
  readonly html_url: string;
}

export interface CheckRunList {
  readonly check_runs: readonly CheckRun[];
}
