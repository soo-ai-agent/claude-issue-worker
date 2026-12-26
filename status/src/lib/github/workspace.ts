import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { getContentsPath, fetchFolder, fetchRawText, fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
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

export const WORKSPACE_LOG_BRANCH: string = "claude-workspace";
const WORKSPACES_PATH: string = "workspaces.json";
const WORKFLOW_PATH: string = "/actions/workflows/claude-workspace.yml";

export const workspaceQueryKeys = {
  list: ["workspaces"] as const,
  threads: (name: string): readonly ["workspace-threads", string] => ["workspace-threads", name] as const,
  thread: (name: string, id: string): readonly ["workspace-thread", string, string] => ["workspace-thread", name, id] as const,
  runs: ["workspace-runs"] as const,
  tree: (branch: string): readonly ["workspace-tree", string] => ["workspace-tree", branch] as const,
  file: (branch: string, path: string): readonly ["workspace-file", string, string] => ["workspace-file", branch, path] as const,
  changes: (branch: string): readonly ["workspace-changes", string] => ["workspace-changes", branch] as const,
  fullLog: (name: string, threadId: string, run: number) => ["workspace-full-log", name, threadId, run] as const,
};

async function fetchWorkspaces(): Promise<readonly Workspace[]> {
  const file: TextFile | null = await fetchTextFile(WORKSPACES_PATH, WORKSPACE_LOG_BRANCH);
  return file === null ? [] : JSON.parse(file.text);
}

async function hasLogBranch(): Promise<boolean> {
  try {
    await api.get<unknown>(`/branches/${WORKSPACE_LOG_BRANCH}`);
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return false;
    }
    throw error;
  }
}

async function createLogBranch(text: string): Promise<void> {
  const tree: { sha: string } = await api.post<{ sha: string }, unknown>("/git/trees", {
    tree: [{ path: WORKSPACES_PATH, mode: "100644", type: "blob", content: text }],
  });
  const commit: { sha: string } = await api.post<{ sha: string }, unknown>("/git/commits", {
    message: "chore:대화로 작업 기록 브랜치 만들기", tree: tree.sha, parents: [],
  });
  await api.post<unknown, unknown>("/git/refs", { ref: `refs/heads/${WORKSPACE_LOG_BRANCH}`, sha: commit.sha });
}

async function saveWorkspaces(change: (list: readonly Workspace[]) => readonly Workspace[]): Promise<void> {
  if (!(await hasLogBranch())) {
    await createLogBranch(JSON.stringify(change([]), null, 2));
    return;
  }
  const file: TextFile | null = await fetchTextFile(WORKSPACES_PATH, WORKSPACE_LOG_BRANCH);
  const list: readonly Workspace[] = file === null ? [] : JSON.parse(file.text);
  await saveTextFile({
    path: WORKSPACES_PATH,
    text: JSON.stringify(change(list), null, 2),
    sha: file === null ? null : file.sha,
    message: "chore:등록한 작업 목록 변경",
    branch: WORKSPACE_LOG_BRANCH,
  });
}

export function registerWorkspace(workspace: Workspace): Promise<void> {
  return saveWorkspaces((list: readonly Workspace[]): Workspace[] => [
    ...list.filter((old: Workspace): boolean => old.name !== workspace.name),
    workspace,
  ]);
}

export function removeWorkspace(name: string): Promise<void> {
  return saveWorkspaces((list: readonly Workspace[]): Workspace[] => list.filter((old: Workspace): boolean => old.name !== name));
}

const threadCache: Map<string, { sha: string; thread: Thread }> = new Map();

async function fetchThread(entry: ContentEntry): Promise<Thread | null> {
  const cached: { sha: string; thread: Thread } | undefined = threadCache.get(entry.path);
  if (cached !== undefined && cached.sha === entry.sha) {
    return cached.thread;
  }
  const file: TextFile | null = await fetchTextFile(entry.path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return null;
  }
  const saved: Omit<Thread, "id"> = JSON.parse(file.text);
  const thread: Thread = { ...saved, id: entry.name.replace(/\.json$/, "") };
  // 목록을 읽은 뒤 파일이 또 바뀌었을 수 있어, 목록이 아니라 읽은 파일의 sha 로 기억한다
  threadCache.set(entry.path, { sha: file.sha, thread: thread });
  return thread;
}

export async function fetchThreadById(name: string, id: string): Promise<Thread | null> {
  const file: TextFile | null = await fetchTextFile(`threads/${name}/${id}.json`, WORKSPACE_LOG_BRANCH, "", true);
  if (file === null) {
    return null;
  }
  const saved: Omit<Thread, "id"> = JSON.parse(file.text);
  return { ...saved, id: id };
}

export async function saveThreadIssue(name: string, id: string, issue: number): Promise<void> {
  const path: string = `threads/${name}/${id}.json`;
  const file: TextFile | null = await fetchTextFile(path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return;
  }
  await saveTextFile({
    path: path,
    text: JSON.stringify({ ...JSON.parse(file.text), issue: issue }, null, 2),
    sha: file.sha,
    message: `chore:이슈 초안 대화를 #${issue} 로 만듦`,
    branch: WORKSPACE_LOG_BRANCH,
  });
}

export async function deleteThread(name: string, id: string): Promise<void> {
  const path: string = `threads/${name}/${id}.json`;
  const file: TextFile | null = await fetchTextFile(path, WORKSPACE_LOG_BRANCH);
  if (file === null) {
    return;
  }
  await api.delete(getContentsPath(path, null), { message: "chore:대화 기록 지우기", sha: file.sha, branch: WORKSPACE_LOG_BRANCH });
}

export async function fetchThreads(name: string): Promise<readonly Thread[]> {
  const entries: readonly ContentEntry[] = await fetchFolder(`threads/${name}`, WORKSPACE_LOG_BRANCH, true);
  const threads: (Thread | null)[] = await Promise.all(entries.map(fetchThread));
  return threads.filter((thread: Thread | null): thread is Thread => thread !== null);
}

async function fetchWorkspaceRuns(): Promise<readonly WorkflowRun[]> {
  try {
    const list: WorkflowRunList = await api.get<WorkflowRunList>(`${WORKFLOW_PATH}/runs?per_page=30`);
    return list.workflow_runs;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

export async function sendMessage(message: Message): Promise<void> {
  if (!(await hasLogBranch())) {
    await createLogBranch("[]");
  }
  const repository: Repository = await api.get<Repository>("");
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

async function fetchTree(branch: string): Promise<readonly TreeEntry[]> {
  try {
    const head: { commit: { commit: { tree: { sha: string } } } } = await api.get(`/branches/${encodeURIComponent(branch)}`);
    const tree: { tree: TreeEntry[] } = await api.get(`/git/trees/${encodeURIComponent(head.commit.commit.tree.sha)}?recursive=1`);
    return tree.tree;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

export function fetchTreeAt(ref: string): Promise<CodeTree> {
  return api.get<CodeTree>(`/git/trees/${encodeURIComponent(ref)}?recursive=1`);
}

export function fetchFileView(branch: string, path: string): Promise<string> {
  const isMarkdown: boolean = /\.(md|markdown)$/i.test(path);
  const encodedPath: string = path.split("/").map(encodeURIComponent).join("/");
  return api.getText(
    `/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
    isMarkdown ? "application/vnd.github.html" : "application/vnd.github.raw",
  );
}

async function hasBranch(branch: string): Promise<boolean> {
  try {
    await api.get<unknown>(`/branches/${encodeURIComponent(branch)}`);
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return false;
    }
    throw error;
  }
}

// GitHub 의 compare 는 기준 브랜치가 없거나 공통 조상이 없어도 404 를 낸다
export async function fetchChanges(base: string, branch: string): Promise<readonly ChangedFile[] | null> {
  try {
    const comparison: { files?: ChangedFile[] } = await api.get(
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

async function fetchFullLog(name: string, threadId: string, run: number): Promise<string | null> {
  try {
    return await api.getText(
      `/contents/logs/${encodeURIComponent(name)}/${encodeURIComponent(threadId)}/${run}.jsonl?ref=${WORKSPACE_LOG_BRANCH}`,
      "application/vnd.github.raw",
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function workspacesOptions() {
  return queryOptions({ queryKey: workspaceQueryKeys.list, queryFn: fetchWorkspaces });
}

export function workspaceRunsOptions() {
  return queryOptions({ queryKey: workspaceQueryKeys.runs, queryFn: fetchWorkspaceRuns, refetchInterval: RELOAD_INTERVAL_MS });
}

export function threadsOptions(name: string) {
  return queryOptions({ queryKey: workspaceQueryKeys.threads(name), queryFn: (): Promise<readonly Thread[]> => fetchThreads(name) });
}

export function treeOptions(branch: string) {
  return queryOptions({ queryKey: workspaceQueryKeys.tree(branch), queryFn: (): Promise<readonly TreeEntry[]> => fetchTree(branch) });
}

export function fileTextOptions(branch: string, path: string | null) {
  return queryOptions({
    queryKey: workspaceQueryKeys.file(branch, path ?? ""),
    queryFn: (): Promise<string> => fetchRawText(path ?? "", branch),
    enabled: path !== null,
  });
}

export function changesOptions(base: string | null, branch: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.changes(branch),
    queryFn: (): Promise<readonly ChangedFile[] | null> => fetchChanges(base ?? "", branch),
    enabled: base !== null,
  });
}

export function fullLogOptions(name: string, threadId: string, run: number, isEnabled: boolean) {
  return queryOptions({
    queryKey: workspaceQueryKeys.fullLog(name, threadId, run),
    queryFn: (): Promise<string | null> => fetchFullLog(name, threadId, run),
    enabled: isEnabled,
    staleTime: Infinity,
  });
}
