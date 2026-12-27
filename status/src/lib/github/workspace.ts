import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { ApiError, getOrNull } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import {
  RAW_MEDIA_TYPE,
  getContentsPath,
  fetchLiveFolder,
  fetchLiveTextFile,
  fetchRawText,
  fetchTextFile,
  saveTextFile,
  type TextFile,
} from "@/lib/github/contents";
import type { ChangedFile } from "@/types/changed-file";
import type { CodeTree } from "@/types/code-tree";
import type { Message } from "@/types/message";
import type { Thread } from "@/types/thread";
import type { TreeEntry } from "@/types/tree-entry";
import type { Workspace } from "@/types/workspace";
import type { ContentEntry } from "@/types/github/content-entry";
import type { Repository } from "@/types/github/repository";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { WorkflowRunList } from "@/types/github/workflow-run-list";

export const WORKSPACE_LOG_BRANCH = "claude-workspace";
const WORKSPACES_PATH = "workspaces.json";
const WORKFLOW_PATH = "/actions/workflows/claude-workspace.yml";

export const workspaceQueryKeys = {
  list: ["workspaces"] as const,
  threads: (name: string): ["workspace-threads", string] => ["workspace-threads", name] as const,
  thread: (name: string, id: string): ["workspace-thread", string, string] =>
    ["workspace-thread", name, id] as const,
  runs: ["workspace-runs"] as const,
  tree: (branch: string): ["workspace-tree", string] => ["workspace-tree", branch] as const,
  file: (branch: string, path: string): ["workspace-file", string, string] =>
    ["workspace-file", branch, path] as const,
  changes: (branch: string): ["workspace-changes", string] =>
    ["workspace-changes", branch] as const,
  fullLog: (name: string, threadId: string, run: number) =>
    ["workspace-full-log", name, threadId, run] as const,
};

function readWorkspaces(file: TextFile | null): Workspace[] {
  return file === null ? [] : JSON.parse(file.text);
}

async function fetchWorkspaces(): Promise<Workspace[]> {
  return readWorkspaces(await fetchTextFile(WORKSPACES_PATH, WORKSPACE_LOG_BRANCH));
}

async function hasBranch(branch: string): Promise<boolean> {
  const found = await getOrNull(api.get<object>(`/branches/${encodeURIComponent(branch)}`), [404]);
  return found !== null;
}

async function createLogBranch(text: string) {
  const tree = await api.post<{ sha: string }>("/git/trees", {
    tree: [{ path: WORKSPACES_PATH, mode: "100644", type: "blob", content: text }],
  });
  const commit = await api.post<{ sha: string }>("/git/commits", {
    message: "chore:대화로 작업 기록 브랜치 만들기",
    tree: tree.sha,
    parents: [],
  });
  await api.post<unknown>("/git/refs", {
    ref: `refs/heads/${WORKSPACE_LOG_BRANCH}`,
    sha: commit.sha,
  });
}

async function saveWorkspaces(change: (list: Workspace[]) => Workspace[]) {
  if (!(await hasBranch(WORKSPACE_LOG_BRANCH))) {
    await createLogBranch(JSON.stringify(change([]), null, 2));
    return;
  }
  const file = await fetchTextFile(WORKSPACES_PATH, WORKSPACE_LOG_BRANCH);
  await saveTextFile({
    path: WORKSPACES_PATH,
    text: JSON.stringify(change(readWorkspaces(file)), null, 2),
    sha: file === null ? null : file.sha,
    message: "chore:등록한 작업 목록 변경",
    branch: WORKSPACE_LOG_BRANCH,
  });
}

export function registerWorkspace(workspace: Workspace) {
  return saveWorkspaces((list): Workspace[] => [
    ...list.filter((old) => old.name !== workspace.name),
    workspace,
  ]);
}

export function removeWorkspace(name: string) {
  return saveWorkspaces((list) => list.filter((old) => old.name !== name));
}

function getThreadPath(name: string, id: string): string {
  return `threads/${name}/${id}.json`;
}

function readThread(file: TextFile, id: string): Thread {
  return { ...JSON.parse(file.text), id };
}

const threadCache = new Map<string, { sha: string; thread: Thread }>();

async function fetchThread(entry: ContentEntry): Promise<Thread | null> {
  const cached = threadCache.get(entry.path);
  if (cached !== undefined && cached.sha === entry.sha) {
    return cached.thread;
  }
  const file = await fetchTextFile(entry.path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return null;
  }
  const thread = readThread(file, entry.name.replace(/\.json$/, ""));
  // 목록을 읽은 뒤 파일이 또 바뀌었을 수 있어, 목록이 아니라 읽은 파일의 sha 로 기억한다
  threadCache.set(entry.path, { sha: file.sha, thread });
  return thread;
}

export async function fetchThreadById(name: string, id: string): Promise<Thread | null> {
  const file = await fetchLiveTextFile(getThreadPath(name, id), WORKSPACE_LOG_BRANCH);
  return file === null ? null : readThread(file, id);
}

export async function saveThreadIssue(name: string, id: string, issue: number) {
  const path = getThreadPath(name, id);
  const file = await fetchTextFile(path, WORKSPACE_LOG_BRANCH);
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

export async function deleteThread(name: string, id: string) {
  const path = getThreadPath(name, id);
  const file = await fetchTextFile(path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return;
  }
  await api.delete(getContentsPath(path, null), {
    message: "chore:대화 기록 지우기",
    sha: file.sha,
    branch: WORKSPACE_LOG_BRANCH,
  });
}

export async function fetchThreads(name: string): Promise<Thread[]> {
  const entries = await fetchLiveFolder(`threads/${name}`, WORKSPACE_LOG_BRANCH);
  const threads = await Promise.all(entries.map(fetchThread));
  return threads.filter((thread) => thread !== null);
}

async function fetchWorkspaceRuns(): Promise<WorkflowRun[]> {
  const list = await getOrNull(
    api.get<WorkflowRunList>(`${WORKFLOW_PATH}/runs?per_page=30`),
    [404],
  );
  return list === null ? [] : list.workflow_runs;
}

export async function sendMessage(message: Message) {
  if (!(await hasBranch(WORKSPACE_LOG_BRANCH))) {
    await createLogBranch("[]");
  }
  const repository = await api.get<Repository>("");
  await api.trigger(`${WORKFLOW_PATH}/dispatches`, {
    ref: repository.default_branch,
    inputs: {
      workspace: message.workspace.name,
      branch: message.workspace.branch,
      folder: message.workspace.folder,
      thread: message.threadId,
      prompt: message.prompt,
      // 예전 호출 워크플로에는 mode 입력이 없어, 모르는 입력을 GitHub 이 거절하지 않게 쓸 때만 보낸다
      ...(message.mode === undefined ? {} : { mode: message.mode }),
    },
  });
}

export function fetchTreeAt(ref: string): Promise<CodeTree> {
  return api.get<CodeTree>(`/git/trees/${encodeURIComponent(ref)}?recursive=1`);
}

async function fetchBranchTree(branch: string): Promise<CodeTree> {
  const head = await api.get<{ commit: { commit: { tree: { sha: string } } } }>(
    `/branches/${encodeURIComponent(branch)}`,
  );
  return fetchTreeAt(head.commit.commit.tree.sha);
}

async function fetchTreeEntries(branch: string): Promise<TreeEntry[]> {
  const found = await getOrNull(fetchBranchTree(branch), [404]);
  return found === null ? [] : found.tree;
}

export function fetchFileView(branch: string, path: string): Promise<string> {
  const isMarkdown = /\.(md|markdown)$/i.test(path);
  return api.getText(
    getContentsPath(path, branch),
    isMarkdown ? "application/vnd.github.html" : RAW_MEDIA_TYPE,
  );
}

// GitHub 의 compare 는 기준 브랜치가 없거나 공통 조상이 없어도 404 를 낸다
export async function fetchChanges(base: string, branch: string): Promise<ChangedFile[] | null> {
  try {
    const comparison = await api.get<{ files?: ChangedFile[] }>(
      `/compare/${encodeURIComponent(base)}...${encodeURIComponent(branch)}`,
    );
    return comparison.files ?? [];
  } catch (error) {
    if (error instanceof ApiError && error.status === 404 && !(await hasBranch(branch))) {
      return null;
    }
    throw error;
  }
}

function fetchFullLog(name: string, threadId: string, run: number): Promise<string | null> {
  return getOrNull(
    fetchRawText(`logs/${name}/${threadId}/${run}.jsonl`, WORKSPACE_LOG_BRANCH),
    [404],
  );
}

export function workspacesOptions() {
  return queryOptions({ queryKey: workspaceQueryKeys.list, queryFn: fetchWorkspaces });
}

export function workspaceRunsOptions() {
  return queryOptions({
    queryKey: workspaceQueryKeys.runs,
    queryFn: fetchWorkspaceRuns,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export function threadsOptions(name: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.threads(name),
    queryFn: () => fetchThreads(name),
  });
}

export function treeOptions(branch: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.tree(branch),
    queryFn: () => fetchTreeEntries(branch),
  });
}

export function fileTextOptions(branch: string, path: string | null) {
  return queryOptions({
    queryKey: workspaceQueryKeys.file(branch, path ?? ""),
    queryFn: () => fetchRawText(path ?? "", branch),
    enabled: path !== null,
  });
}

export function changesOptions(base: string | null, branch: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.changes(branch),
    queryFn: () => fetchChanges(base ?? "", branch),
    enabled: base !== null,
  });
}

export function fullLogOptions(name: string, threadId: string, run: number, isEnabled: boolean) {
  return queryOptions({
    queryKey: workspaceQueryKeys.fullLog(name, threadId, run),
    queryFn: () => fetchFullLog(name, threadId, run),
    enabled: isEnabled,
    staleTime: Infinity,
  });
}
