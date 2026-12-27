import type {
  Issue,
  PullRequest,
  WorkflowRun,
  Commit,
  Comment,
  IssueEvent,
  RepositoryIssueEvent,
} from "@/types/github";
import type { RoleKey } from "@/config/engine";

export interface Board {
  issues: Issue[];
  pullRequests: PullRequest[];
  runs: WorkflowRun[];
  repliedIssueNumbers: number[];
}

export interface BranchCommits {
  issueNumber: number;
  commits: Commit[];
}

export interface ChangedFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch?: string;
}

export interface CodeTree {
  tree: TreeEntry[];
  truncated: boolean;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export interface IssueChange {
  issueNumber: number;
  title: string;
  body: string;
}

export interface IssueDetail {
  issue: Issue;
  comments: Comment[];
  issueEvents: IssueEvent[];
  pullRequest: PullRequest | null;
  pullRequestComments: Comment[];
  pullRequestEvents: IssueEvent[];
  commits: Commit[];
  runs: WorkflowRun[];
}

export interface LogFile {
  role: RoleKey;
  runId: number;
  attempt: number;
  hasJsonl: boolean;
  logBytes: number;
}

export interface LogList {
  files: LogFile[];
  isCut: boolean;
}

export interface Message {
  workspace: Workspace;
  threadId: string;
  prompt: string;
  mode?: string;
}

export interface NewIssue {
  title: string;
  body: string;
}

export type PersonComments = Pick<IssueDetail, "comments" | "pullRequestComments">;

export interface Point {
  x: number;
  y: number;
}

export interface QuickSetupForm {
  savedValues: Record<string, string>;
  currentValues: Record<string, string>;
  fillFields: (values: Record<string, string>) => void;
  isSaving: boolean;
  isSaveFailed: boolean;
  isSaved: boolean;
}

export interface RepoSurvey {
  paths: string[];
  manifest: string | null;
}

export enum StatusTone {
  RUNNING = "running",
  WAITING = "waiting",
  FAILED = "failed",
  DONE = "done",
  OK = "ok",
  IDLE = "idle",
}

export interface TestResult {
  run: number | null;
  pr: number;
  verdict: string;
  exitCode: number;
  command: string;
  at: string;
  captures: string[];
}

export interface Thread {
  id: string;
  title: string;
  turns: Turn[];
  issue?: number;
}

export interface TimelineSource {
  board: Board;
  labelEvents: RepositoryIssueEvent[];
  comments: Comment[];
  branchCommits: BranchCommits[];
}

export interface TreeEntry {
  path: string;
  type: string;
  size?: number;
  sha?: string;
  mode?: string;
}

export interface TurnCommit {
  sha: string;
  message: string;
}

export enum TurnState {
  RUNNING = "running",
  DONE = "done",
  FAILED = "failed",
  LIMITED = "limited",
}

export interface Turn {
  run: number;
  at: string;
  prompt: string;
  state: TurnState;
  reply: string;
  activity: string;
  commits: TurnCommit[];
}

export interface Workspace {
  name: string;
  branch: string;
  folder: string;
}
