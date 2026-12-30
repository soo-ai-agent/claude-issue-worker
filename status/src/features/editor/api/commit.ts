import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import { ApiError, InputError } from "@/lib/api-error";

const BRANCH_GONE =
  "작업 브랜치가 없어져서 올리지 못했어요. PR 이 병합됐거나 이슈가 닫혀 브랜치가 지워졌어요. 내 수정은 그대로 남아 있어요.";
const BRANCH_MOVED =
  "그 사이 코드가 바뀌었어요. 다른 커밋이 먼저 올라와서 내 커밋을 올리지 않았어요. 내 수정은 그대로 남아 있어요.";

export class BranchRefusedError extends InputError {
  reason: string;

  constructor(reason: string) {
    super("GitHub 이 이 코드에 바로 올리는 것을 거절했어요. 내 수정은 그대로 남아 있어요.");
    this.reason = reason;
  }
}

export const COMMIT_MUTATION_KEY = ["commit-files"];

export interface CommitFileInput {
  path: string;
  text: string;
  mode: string;
}

interface NewCommit {
  branch: string;
  baseSha: string;
  message: string;
  files: CommitFileInput[];
}

export function branchHeadOptions(branch: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["branch-head", branch],
    queryFn: () => fetchBranchHead(branch),
    enabled: isEnabled,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

async function fetchBranchHead(branch: string): Promise<string | null> {
  try {
    const ref = await api.get<{ object: { sha: string } }>(
      `/git/ref/heads/${encodeBranch(branch)}`,
    );
    return ref.object.sha;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

function encodeBranch(branch: string): string {
  return branch.split("/").map(encodeURIComponent).join("/");
}

export async function commitFiles({ branch, baseSha, message, files }: NewCommit): Promise<string> {
  const head = await fetchBranchHead(branch);
  if (head === null) {
    throw new InputError(BRANCH_GONE);
  }
  if (head !== baseSha) {
    throw new InputError(BRANCH_MOVED);
  }
  const treeSha = await createTree(head, files);
  const commit = await api.post<{ sha: string }>("/git/commits", {
    message,
    tree: treeSha,
    parents: [head],
  });
  await moveBranch(branch, head, commit.sha);
  return commit.sha;
}

async function createTree(head: string, files: CommitFileInput[]): Promise<string> {
  const headCommit = await api.get<{ tree: { sha: string } }>(
    `/git/commits/${encodeURIComponent(head)}`,
  );
  const entries: { path: string; mode: string; type: string; sha: string }[] = [];
  // GitHub 은 쓰는 요청을 동시에 여러 개 보내면 막을 수 있어 차례로 보낸다
  for (const file of files) {
    const blob = await api.post<{ sha: string }>("/git/blobs", {
      content: file.text,
      encoding: "utf-8",
    });
    entries.push({ path: file.path, mode: file.mode, type: "blob", sha: blob.sha });
  }
  const tree = await api.post<{ sha: string }>("/git/trees", {
    base_tree: headCommit.tree.sha,
    tree: entries,
  });
  return tree.sha;
}

const REFUSED_STATUSES = [403, 409, 422];

// force 를 켜면 그 사이 올라온 남의 커밋을 덮는다
async function moveBranch(branch: string, oldHead: string, newHead: string) {
  try {
    await api.patch(`/git/refs/heads/${encodeBranch(branch)}`, { sha: newHead, force: false });
  } catch (error) {
    if (!(error instanceof ApiError) || !REFUSED_STATUSES.includes(error.status)) {
      throw error;
    }
    // 보호 규칙마다 거절 코드가 달라서, 브랜치의 머리가 옮겨 갔는지를 다시 읽어 까닭을 가린다
    const currentHead = await fetchBranchHead(branch);
    if (currentHead === oldHead) {
      throw new BranchRefusedError(error.reason);
    }
    throw new InputError(BRANCH_MOVED);
  }
}
