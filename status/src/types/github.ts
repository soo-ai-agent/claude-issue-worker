interface BranchRef {
  readonly ref: string;
}

export interface CheckRun {
  readonly id: number;
  readonly name: string;
  readonly status: string;
  readonly conclusion: string;
  readonly html_url: string;
}

export interface Comment {
  readonly id: number;
  readonly body: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly html_url: string;
  readonly issue_url: string;
  readonly user: { readonly login: string };
  readonly isFromWriter: boolean;
}

export interface Commit {
  readonly sha: string;
  readonly html_url: string;
  readonly commit: {
    readonly message: string;
    readonly committer: { readonly date: string };
  };
}

export interface ContentEntry {
  readonly name: string;
  readonly path: string;
  readonly type: string;
  readonly sha: string;
}

export interface FileContent {
  readonly sha: string;
  readonly content: string;
  readonly size: number;
  readonly git_url: string;
}

export interface GitBlob {
  readonly content: string;
}

export interface GitObject {
  readonly sha: string;
}

interface HeadRef extends BranchRef {
  readonly sha: string;
  readonly repo: { readonly full_name: string };
}

export type IssueEvent = PlainIssueEvent | LabelIssueEvent;

export interface Issue {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly html_url: string;
  readonly body: string;
  readonly labels: Label[];
  readonly milestone: Milestone | null;
}

interface LabelIssueEvent extends PlainIssueEvent {
  readonly label: Label;
}

export interface Label {
  readonly name: string;
}

export interface Milestone {
  readonly title: string;
  readonly html_url: string;
  readonly due_on: string;
}

interface PlainIssueEvent {
  readonly event: string;
  readonly created_at: string;
}

export interface PullRequest {
  readonly number: number;
  readonly title: string;
  readonly state: string;
  readonly html_url: string;
  readonly updated_at: string;
  readonly merged_at: string;
  readonly draft: boolean;
  readonly hasConflict: boolean;
  readonly head: HeadRef;
  readonly base: BranchRef;
  readonly labels: Label[];
}

export type RepositoryIssueEvent = IssueEvent & { readonly issue: { readonly number: number } };

export interface Repository {
  readonly default_branch: string;
  readonly full_name: string;
  readonly private: boolean;
  readonly canPush: boolean;
}

export interface WorkflowRun {
  readonly id: number;
  readonly name: string;
  readonly path: string;
  readonly display_title: string;
  readonly status: string;
  readonly conclusion: string;
  readonly run_started_at: string;
  readonly updated_at: string;
  readonly html_url: string;
}

export interface Workflow {
  readonly state: string;
  readonly path: string;
}
