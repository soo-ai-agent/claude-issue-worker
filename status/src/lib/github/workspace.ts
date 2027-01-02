import { queryOptions } from "@tanstack/react-query";

import { ISSUE_DRAFT_WORKSPACE } from "@/config/dashboard";
import { EngineWorkflow } from "@/config/engine";
import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import { hasBranch } from "@/lib/github/branch";
import { RAW_MEDIA_TYPE, getContentsPath, getLiveFolderEntries, getLiveTextFile, getTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
import { getWorkflowRuns, startWorkflow } from "@/lib/github/run";
import type { Thread } from "@/types/shared";
import type { ContentEntry, GitObject, WorkflowRun } from "@/types/github";

export interface Message {
  threadId: string;
  prompt: string;
}

export const WORKSPACE_LOG_BRANCH: string = "claude-workspace";
const LOG_BRANCH_README: string = "대시보드의 새 이슈에서 나눈 대화 기록이에요.\n";
const WORKSPACE_RUN_COUNT: number = 30;

export const workspaceQueryKeys = {
  threads: (name: string): readonly ["workspace-threads", string] => ["workspace-threads", name] as const,
  thread: (name: string, id: string): readonly ["workspace-thread", string, string] => ["workspace-thread", name, id] as const,
  runs: ["workspace-runs"] as const,
};

async function createLogBranch(): Promise<void> {
  const tree: GitObject = await api.post<GitObject>("/git/trees", {
    tree: [{ path: "README.md", mode: "100644", type: "blob", content: LOG_BRANCH_README }],
  });
  const commit: GitObject = await api.post<GitObject>("/git/commits", {
    message: "chore:대화 기록 브랜치 만들기",
    tree: tree.sha,
    parents: [],
  });
  await api.postOnly("/git/refs", {
    ref: `refs/heads/${WORKSPACE_LOG_BRANCH}`,
    sha: commit.sha,
  });
}

function getThreadPath(name: string, id: string): string {
  return `threads/${name}/${id}.json`;
}

function readThread(file: TextFile, id: string): Thread {
  return { issue: 0, ...JSON.parse(file.text), id };
}

interface CachedThread {
  sha: string;
  thread: Thread;
}

const threadCache: Map<string, CachedThread> = new Map<string, CachedThread>();

async function getThread(entry: ContentEntry): Promise<Thread | null> {
  const cached: CachedThread | undefined = threadCache.get(entry.path);
  if (cached !== undefined && cached.sha === entry.sha) {
    return cached.thread;
  }
  const file: TextFile | null = await getTextFile(entry.path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return null;
  }
  const thread: Thread = readThread(file, entry.name.replace(/\.json$/, ""));
  // 목록을 읽은 뒤 파일이 또 바뀌었을 수 있어, 읽은 파일의 sha 로 기억한다
  threadCache.set(entry.path, { sha: file.sha, thread });
  return thread;
}

export async function getThreadById(name: string, id: string): Promise<Thread | null> {
  const file: TextFile | null = await getLiveTextFile(getThreadPath(name, id), WORKSPACE_LOG_BRANCH);
  return file === null ? null : readThread(file, id);
}

export async function saveThreadIssue(name: string, id: string, issue: number): Promise<void> {
  const path: string = getThreadPath(name, id);
  const file: TextFile | null = await getTextFile(path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return;
  }
  await saveTextFile({
    path,
    text: JSON.stringify({ ...JSON.parse(file.text), issue }, null, 2),
    sha: file.sha,
    message: `chore:이슈 초안 대화를 #${issue} 로 만듦`,
    branch: WORKSPACE_LOG_BRANCH,
  });
}

export async function deleteThread(name: string, id: string): Promise<void> {
  const path: string = getThreadPath(name, id);
  const file: TextFile | null = await getTextFile(path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return;
  }
  await api.delete(getContentsPath(path), {
    message: "chore:대화 기록 지우기",
    sha: file.sha,
    branch: WORKSPACE_LOG_BRANCH,
  });
}

export async function getThreads(name: string): Promise<Thread[]> {
  const entries: ContentEntry[] = await getLiveFolderEntries(`threads/${name}`, WORKSPACE_LOG_BRANCH);
  const threads: (Thread | null)[] = await Promise.all(entries.map(getThread));
  return threads.filter((thread: Thread | null): thread is Thread => thread !== null);
}

export async function sendMessage(message: Message): Promise<void> {
  if (!(await hasBranch(WORKSPACE_LOG_BRANCH))) {
    await createLogBranch();
  }
  await startWorkflow(EngineWorkflow.WORKSPACE, {
    workspace: ISSUE_DRAFT_WORKSPACE,
    branch: `claude-draft/${message.threadId}`,
    thread: message.threadId,
    prompt: message.prompt,
  });
}

export function getFileView(branch: string, path: string): Promise<string> {
  const isMarkdown: boolean = /\.(md|markdown)$/i.test(path);
  const mediaType: string = isMarkdown ? "application/vnd.github.html" : RAW_MEDIA_TYPE;
  return api.getText(getContentsPath(path, branch), mediaType);
}

export function workspaceRunsOptions() {
  return queryOptions({
    queryKey: workspaceQueryKeys.runs,
    queryFn: (): Promise<WorkflowRun[]> => getWorkflowRuns(EngineWorkflow.WORKSPACE, WORKSPACE_RUN_COUNT),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function threadsOptions(name: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.threads(name),
    queryFn: (): Promise<Thread[]> => getThreads(name),
  });
}
