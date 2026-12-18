import { ApiError } from "@/api/common/api-error";
import { api } from "@/api/common/client";
import { fetchFolder, fetchTextFile, saveTextFile, type TextFile } from "@/api/contents";
import type {
  ChangedFile, Message, Thread, TreeEntry, Workspace,
} from "@/features/workspace/types/workspace";
import type { ContentEntry, Repository, WorkflowRun, WorkflowRunList } from "@/types/github";

/** 작업 공간 목록과 대화를 두는 브랜치입니다. 작업 브랜치와 섞이지 않게 따로 둡니다. */
export const LOG_BRANCH: string = "claude-workspace";
const WORKSPACES_PATH: string = "workspaces.json";
const WORKFLOW_PATH: string = "/actions/workflows/claude-workspace.yml";

export const workspaceQueryKeys = {
  list: ["workspaces"] as const,
  threads: (name: string) => ["workspace-threads", name] as const,
  runs: ["workspace-runs"] as const,
  tree: (branch: string) => ["workspace-tree", branch] as const,
  file: (branch: string, path: string) => ["workspace-file", branch, path] as const,
  changes: (branch: string) => ["workspace-changes", branch] as const,
  fullLog: (name: string, threadId: string, run: number) => ["workspace-full-log", name, threadId, run] as const,
};

export async function fetchWorkspaces(): Promise<readonly Workspace[]> {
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
    message: "chore:작업 공간 기록 브랜치 만들기", tree: tree.sha, parents: [],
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
    message: "chore:작업 공간 목록 변경",
    branch: LOG_BRANCH,
  });
}

export function registerWorkspace(workspace: Workspace): Promise<void> {
  return saveWorkspaces((list: readonly Workspace[]) => [
    ...list.filter((old: Workspace) => old.name !== workspace.name),
    workspace,
  ]);
}

/** 목록에서만 뺍니다. 브랜치와 대화 기록은 남습니다. */
export function removeWorkspace(name: string): Promise<void> {
  return saveWorkspaces((list: readonly Workspace[]) => list.filter((old: Workspace) => old.name !== name));
}

export async function fetchThreads(name: string): Promise<readonly Thread[]> {
  const entries: readonly ContentEntry[] = await fetchFolder(`threads/${name}`, LOG_BRANCH);
  const files: (TextFile | null)[] = await Promise.all(
    entries.map((entry: ContentEntry) => fetchTextFile(entry.path, LOG_BRANCH)),
  );
  return entries.flatMap((entry: ContentEntry, index: number): Thread[] => {
    const file: TextFile | null = files[index];
    if (file === null) {
      return [];
    }
    const saved: Omit<Thread, "id"> = JSON.parse(file.text);
    return [{ id: entry.name.replace(/\.json$/, ""), title: saved.title, turns: saved.turns }];
  });
}

export async function fetchWorkspaceRuns(): Promise<readonly WorkflowRun[]> {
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
  const repository: Repository = await api.get<Repository>("");
  await api.trigger(`${WORKFLOW_PATH}/dispatches`, {
    ref: repository.default_branch,
    inputs: {
      workspace: message.workspace.name,
      branch: message.workspace.branch,
      folder: message.workspace.folder,
      thread: message.threadId,
      prompt: message.prompt,
    },
  });
}

/** 브랜치의 파일 목록입니다. 브랜치가 아직 없으면(첫 요청 전) 빈 목록입니다. */
export async function fetchTree(branch: string): Promise<readonly TreeEntry[]> {
  try {
    const head: { commit: { commit: { tree: { sha: string } } } } = await api.get(`/branches/${encodeURIComponent(branch)}`);
    const tree: { tree: TreeEntry[] } = await api.get(`/git/trees/${head.commit.commit.tree.sha}?recursive=1`);
    return tree.tree;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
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

/** 기준 브랜치에서 작업 공간 브랜치까지 바뀐 파일입니다. */
export async function fetchChanges(base: string, branch: string): Promise<readonly ChangedFile[]> {
  try {
    const comparison: { files?: ChangedFile[] } = await api.get(
      `/compare/${encodeURIComponent(base)}...${encodeURIComponent(branch)}`,
    );
    return comparison.files ?? [];
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return [];
    }
    throw error;
  }
}


/**
 * 한 차례의 전체 기록(Claude 의 stream-json)입니다. 기록이 생기기 전에 끝난 차례면 null 입니다.
 *
 * 1MB 가 넘을 수 있어 원문으로 받습니다.
 */
export async function fetchFullLog(name: string, threadId: string, run: number): Promise<string | null> {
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
