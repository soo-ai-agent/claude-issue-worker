export interface BranchRef {
  ref: string;
}

export interface CheckRunList {
  check_runs: CheckRun[];
}

export interface CheckRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  html_url: string;
}

export interface Comment {
  id: number;
  body: string;
  created_at: string;
  updated_at: string;
  html_url: string;
  issue_url: string;
  author_association: string;
}

export interface CommitDetail {
  files: CommitFile[];
}

export interface CommitFile {
  filename: string;
  additions: number;
  deletions: number;
  status: string;
  previous_filename?: string;
  patch?: string;
}

export interface Commit {
  sha: string;
  html_url: string;
  commit: {
    message: string;
    committer: { date: string };
  };
}

export interface Comparison {
  commits: Commit[];
}

export interface ContentEntry {
  name: string;
  path: string;
  type: string;
  sha: string;
}

export interface FileContent {
  sha: string;
  content: string;
  size: number;
  git_url: string;
}

export interface HeadRef extends BranchRef {
  sha: string;
  repo?: { full_name: string } | null;
}

export type IssueEvent = PlainIssueEvent | LabelIssueEvent;

export interface Issue {
  number: number;
  title: string;
  state: string;
  created_at: string;
  updated_at: string;
  html_url: string;
  body: string | null;
  labels: Label[];
  milestone?: Milestone | null;
}

export interface LabelIssueEvent extends PlainIssueEvent {
  label: Label;
}

export interface Label {
  name: string;
}

export interface Milestone {
  title: string;
  html_url: string;
  due_on: string | null;
}

export interface PlainIssueEvent {
  event: string;
  created_at: string;
}

export interface PullRequest {
  number: number;
  title: string;
  state: string;
  html_url: string;
  updated_at: string;
  merged_at: string | null;
  draft: boolean;
  mergeable?: boolean | null;
  head: HeadRef;
  base: BranchRef;
  labels: Label[];
}

export interface RateLimit {
  rate: { remaining: number; limit: number };
}

export type RepositoryIssueEvent = IssueEvent & { issue: { number: number } };

export interface Repository {
  default_branch: string;
  full_name: string;
  private: boolean;
  permissions?: { admin: boolean; push: boolean };
}

export interface SecretList {
  secrets: { name: string }[];
}

export interface WorkflowList {
  workflows: Workflow[];
}

export interface WorkflowRunList {
  workflow_runs: WorkflowRun[];
}

export interface WorkflowRun {
  id: number;
  name: string;
  path: string;
  display_title: string;
  status: string;
  conclusion: string | null;
  run_started_at: string;
  updated_at: string;
  html_url: string;
}

export interface Workflow {
  state: string;
  path: string;
}
