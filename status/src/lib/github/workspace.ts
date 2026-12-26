import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { ApiError } from "@/lib/api-error";
import { api } from "@/lib/api-client";
import { contentsPath, fetchFolder, fetchRawText, fetchTextFile, saveTextFile, type TextFile } from "@/lib/github/contents";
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

/** 작업 공간 목록과 대화를 두는 브랜치입니다. 작업 브랜치와 섞이지 않게 따로 둡니다. */
export const LOG_BRANCH: string = "claude-workspace";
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
  const file: TextFile | null = await fetchTextFile(WORKSPACES_PATH, LOG_BRANCH);
  return file === null ? [] : JSON.parse(file.text);
}

async function hasLogBranch(): Promise<boolean> {
  try {
    await api.get<unknown>(`/branches/${LOG_BRANCH}`);
    return true;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return false;
    }
    throw error;
  }
}

/** 기록 브랜치가 없으면 작업 브랜치의 기록과 섞이지 않게 부모 없는 커밋으로 만듭니다. */
async function createLogBranch(text: string): Promise<void> {
  const tree: { sha: string } = await api.post<{ sha: string }, unknown>("/git/trees", {
    tree: [{ path: WORKSPACES_PATH, mode: "100644", type: "blob", content: text }],
  });
  const commit: { sha: string } = await api.post<{ sha: string }, unknown>("/git/commits", {
    message: "chore:대화로 작업 기록 브랜치 만들기", tree: tree.sha, parents: [],
  });
  await api.post<unknown, unknown>("/git/refs", { ref: `refs/heads/${LOG_BRANCH}`, sha: commit.sha });
}

async function saveWorkspaces(change: (list: readonly Workspace[]) => readonly Workspace[]): Promise<void> {
  if (!(await hasLogBranch())) {
    await createLogBranch(JSON.stringify(change([]), null, 2));
    return;
  }
  const file: TextFile | null = await fetchTextFile(WORKSPACES_PATH, LOG_BRANCH);
  const list: readonly Workspace[] = file === null ? [] : JSON.parse(file.text);
  await saveTextFile({
    path: WORKSPACES_PATH,
    text: JSON.stringify(change(list), null, 2),
    sha: file === null ? null : file.sha,
    message: "chore:등록한 작업 목록 변경",
    branch: LOG_BRANCH,
  });
}

export function registerWorkspace(workspace: Workspace): Promise<void> {
  return saveWorkspaces((list: readonly Workspace[]): Workspace[] => [
    ...list.filter((old: Workspace): boolean => old.name !== workspace.name),
    workspace,
  ]);
}

/** 목록에서만 뺍니다. 브랜치와 대화 기록은 남습니다. */
export function removeWorkspace(name: string): Promise<void> {
  return saveWorkspaces((list: readonly Workspace[]): Workspace[] => list.filter((old: Workspace): boolean => old.name !== name));
}

// 목록이 주는 sha 가 그대로인 대화 파일은 다시 읽지 않는다. 15초마다 파일을 다 읽으면 대화가 늘수록 요청 한도에 닿는다
const threadCache: Map<string, { sha: string; thread: Thread }> = new Map();

async function fetchThread(entry: ContentEntry): Promise<Thread | null> {
  const cached: { sha: string; thread: Thread } | undefined = threadCache.get(entry.path);
  if (cached !== undefined && cached.sha === entry.sha) {
    return cached.thread;
  }
  const file: TextFile | null = await fetchTextFile(entry.path, LOG_BRANCH);
  if (file === null) {
    return null;
  }
  const saved: Omit<Thread, "id"> = JSON.parse(file.text);
  const thread: Thread = { ...saved, id: entry.name.replace(/\.json$/, "") };
  // 목록을 읽은 뒤 파일이 또 바뀌었을 수 있어 읽은 파일의 sha 로 기억한다
  threadCache.set(entry.path, { sha: file.sha, thread: thread });
  return thread;
}

/** 대화 하나를 읽습니다. 역할이 아직 기록을 남기지 않았으면 null 입니다. */
export async function fetchThreadById(name: string, id: string): Promise<Thread | null> {
  const file: TextFile | null = await fetchTextFile(`threads/${name}/${id}.json`, LOG_BRANCH, "", true);
  if (file === null) {
    return null;
  }
  const saved: Omit<Thread, "id"> = JSON.parse(file.text);
  return { ...saved, id: id };
}

/**
 * 이슈 초안 대화에 만든 이슈 번호를 적습니다. 역할은 기록을 쓸 때 다른 필드를 그대로 두므로 지워지지 않습니다.
 * 그사이 역할이 기록을 고쳤으면 GitHub 이 409 로 거절합니다.
 */
export async function markThreadIssue(name: string, id: string, issue: number): Promise<void> {
  const path: string = `threads/${name}/${id}.json`;
  const file: TextFile | null = await fetchTextFile(path, LOG_BRANCH);
  if (file === null) {
    return;
  }
  await saveTextFile({
    path: path,
    text: JSON.stringify({ ...JSON.parse(file.text), issue: issue }, null, 2),
    sha: file.sha,
    message: `chore:이슈 초안 대화를 #${issue} 로 만듦`,
    branch: LOG_BRANCH,
  });
}

/** 대화 기록 파일을 지웁니다. 이미 없으면 그대로 둡니다. */
export async function deleteThread(name: string, id: string): Promise<void> {
  const path: string = `threads/${name}/${id}.json`;
  const file: TextFile | null = await fetchTextFile(path, LOG_BRANCH);
  if (file === null) {
    return;
  }
  await api.delete(contentsPath(path, null), { message: "chore:대화 기록 지우기", sha: file.sha, branch: LOG_BRANCH });
}

export async function fetchThreads(name: string): Promise<readonly Thread[]> {
  const entries: readonly ContentEntry[] = await fetchFolder(`threads/${name}`, LOG_BRANCH, true);
  const threads: (Thread | null)[] = await Promise.all(entries.map(fetchThread));
  return threads.filter((thread: Thread | null): thread is Thread => thread !== null);
}

async function fetchWorkspaceRuns(): Promise<readonly WorkflowRun[]> {
  try {
    const list: WorkflowRunList = await api.get<WorkflowRunList>(`${WORKFLOW_PATH}/runs?per_page=30`);
    return list.workflow_runs;
  } catch (error) {
    // 작업 저장소에 claude-workspace.yml 을 아직 복사하지 않았다
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}

export async function sendMessage(message: Message): Promise<void> {
  // 역할은 대화를 기록 브랜치에 쓰므로 처음 쓰는 저장소면 먼저 만든다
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
      // 예전 호출 워크플로에는 mode 입력이 없어 쓸 때만 보낸다
      ...(message.mode === undefined ? {} : { mode: message.mode }),
    },
  });
}

/** 브랜치의 파일 목록입니다. 브랜치가 아직 없으면(첫 요청 전) 빈 목록입니다. */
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

/** 커밋이나 브랜치(ref)의 파일 목록입니다. 브랜치가 지워진 뒤에도 커밋 번호로 읽을 수 있어요. 저장소가 커서 GitHub 이 일부만 주면 truncated 가 true 예요. */
export function fetchTreeAt(ref: string): Promise<CodeTree> {
  return api.get<CodeTree>(`/git/trees/${encodeURIComponent(ref)}?recursive=1`);
}

/**
 * 파일을 읽습니다. 마크다운은 GitHub 이 그린 HTML 로, 나머지는 원문으로 받습니다.
 *
 * GitHub 은 마크다운을 그릴 때 스크립트와 이벤트 속성을 걸러 냅니다. github.com 의 파일 화면과 같은 HTML 입니다.
 */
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

/**
 * 기준 브랜치에서 작업 공간 브랜치까지 바뀐 파일입니다. 작업 공간 브랜치가 아직 없으면 null 입니다.
 *
 * compare 는 기준 브랜치가 없거나 공통 조상이 없어도 404 를 내므로, 작업 공간 브랜치가 있을 때는 오류를 그대로 보여 줍니다.
 */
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

/**
 * 한 차례의 전체 기록(Claude 의 stream-json)입니다. 기록이 생기기 전에 끝난 차례면 null 입니다.
 *
 * 1MB 가 넘을 수 있어 원문으로 받습니다.
 */
async function fetchFullLog(name: string, threadId: string, run: number): Promise<string | null> {
  try {
    return await api.getText(
      `/contents/logs/${encodeURIComponent(name)}/${encodeURIComponent(threadId)}/${run}.jsonl?ref=${LOG_BRANCH}`,
      "application/vnd.github.raw",
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

// 아래는 조회 옵션이다. 조회 hook(use-get-*)은 이 옵션을 그대로 useQuery 에 넘긴다. queryKey 는 여기에만 적는다

/** 등록한 작업 공간 목록 조회의 옵션입니다. */
export function workspacesOptions() {
  return queryOptions({ queryKey: workspaceQueryKeys.list, queryFn: fetchWorkspaces });
}

/** 작업 공간 워크플로의 실행 목록 조회의 옵션입니다. */
export function workspaceRunsOptions() {
  return queryOptions({ queryKey: workspaceQueryKeys.runs, queryFn: fetchWorkspaceRuns, refetchInterval: RELOAD_INTERVAL_MS });
}

/** 작업 공간의 대화 목록 조회의 옵션입니다. 읽는 주기는 도는 대화가 있는지에 따라 조회 hook 이 정해요. */
export function threadsOptions(name: string) {
  return queryOptions({ queryKey: workspaceQueryKeys.threads(name), queryFn: (): Promise<readonly Thread[]> => fetchThreads(name) });
}

/** 브랜치의 파일 목록 조회의 옵션입니다. */
export function treeOptions(branch: string) {
  return queryOptions({ queryKey: workspaceQueryKeys.tree(branch), queryFn: (): Promise<readonly TreeEntry[]> => fetchTree(branch) });
}

/**
 * 고른 파일의 원문 조회의 옵션입니다. 고른 파일이 없으면(path 가 null) 읽지 않아요.
 * 브랜치에 파일이 없으면 빈 글자가 아니라 ApiError(404) 로 실패합니다. 빈 파일과 없는 파일을 화면에서 가르려고요.
 */
export function fileTextOptions(branch: string, path: string | null) {
  return queryOptions({
    queryKey: workspaceQueryKeys.file(branch, path ?? ""),
    // 마크다운도 원문으로 받는다. 대시보드의 MarkdownView 로 그려 다른 화면의 마크다운과 모양을 맞추고 머리말을 따로 보여 준다
    queryFn: (): Promise<string> => fetchRawText(path ?? "", branch),
    enabled: path !== null,
  });
}

/** 기준 브랜치에서 바뀐 파일 조회의 옵션입니다. 기준 브랜치를 알기 전(base 가 null)에는 읽지 않아요. */
export function changesOptions(base: string | null, branch: string) {
  return queryOptions({
    queryKey: workspaceQueryKeys.changes(branch),
    queryFn: (): Promise<readonly ChangedFile[] | null> => fetchChanges(base ?? "", branch),
    enabled: base !== null,
  });
}

/** 한 차례의 전체 기록 조회의 옵션입니다. 끝난 차례의 기록은 바뀌지 않으니 펼쳤을 때(isEnabled) 한 번만 읽어요. */
export function fullLogOptions(name: string, threadId: string, run: number, isEnabled: boolean) {
  return queryOptions({
    queryKey: workspaceQueryKeys.fullLog(name, threadId, run),
    queryFn: (): Promise<string | null> => fetchFullLog(name, threadId, run),
    enabled: isEnabled,
    staleTime: Infinity,
  });
}
