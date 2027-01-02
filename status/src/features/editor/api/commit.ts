import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { api } from "@/lib/api-client";
import { ApiError, getOrNull, InputError } from "@/lib/api-error";
import { encodePath } from "@/lib/github/contents";
import type { GitObject } from "@/types/github";
import type { TreeEntry } from "@/types/shared";

const BRANCH_GONE: string = "작업 브랜치가 없어져서 올리지 못했어요. PR 이 병합됐거나 이슈가 닫혀 브랜치가 지워졌어요. 내 수정은 그대로 남아 있어요.";
const BRANCH_MOVED: string = "그 사이 코드가 바뀌었어요. 다른 커밋이 먼저 올라와서 내 커밋을 올리지 않았어요. 내 수정은 그대로 남아 있어요.";

export class BranchRefusedError extends InputError {
  reason: string;

  constructor(reason: string) {
    super("GitHub 이 이 코드에 바로 올리는 것을 거절했어요. 내 수정은 그대로 남아 있어요.");
    this.reason = reason;
  }
}

export const NO_BRANCH_HEAD: string = "";

export const COMMIT_MUTATION_KEY: string[] = ["commit-files"];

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

interface GitRef {
  object: GitObject;
}

interface HeadCommit {
  tree: GitObject;
}

type NewTreeEntry = Pick<TreeEntry, "path" | "mode" | "type" | "sha">;

export function branchHeadOptions(branch: string) {
  return queryOptions({
    queryKey: ["branch-head", branch],
    queryFn: (): Promise<string> => getBranchHead(branch),
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

async function getBranchHead(branch: string): Promise<string> {
  const ref: GitRef | null = await getOrNull(api.get<GitRef>(`/git/ref/heads/${encodePath(branch)}`), [404]);
  return ref === null ? NO_BRANCH_HEAD : ref.object.sha;
}

export async function commitFiles({ branch, baseSha, message, files }: NewCommit): Promise<string> {
  const head: string = await getBranchHead(branch);
  if (head === NO_BRANCH_HEAD) {
    throw new InputError(BRANCH_GONE);
  }
  if (head !== baseSha) {
    throw new InputError(BRANCH_MOVED);
  }
  const treeSha: string = await createTree(head, files);
  const commit: GitObject = await api.post<GitObject>("/git/commits", {
    message,
    tree: treeSha,
    parents: [head],
  });
  await moveBranch(branch, head, commit.sha);
  return commit.sha;
}

async function createTree(head: string, files: readonly CommitFileInput[]): Promise<string> {
  const headCommit: HeadCommit = await api.get<HeadCommit>(`/git/commits/${encodeURIComponent(head)}`);
  const entries: NewTreeEntry[] = [];
  // GitHub 은 쓰는 요청을 동시에 여러 개 보내면 막을 수 있어 차례로 보낸다
  for (const file of files) {
    const blob: GitObject = await api.post<GitObject>("/git/blobs", {
      content: file.text,
      encoding: "utf-8",
    });
    entries.push({ path: file.path, mode: file.mode, type: "blob", sha: blob.sha });
  }
  const tree: GitObject = await api.post<GitObject>("/git/trees", {
    base_tree: headCommit.tree.sha,
    tree: entries,
  });
  return tree.sha;
}

const REFUSED_STATUSES: number[] = [403, 409, 422];

// force 를 켜면 그 사이 올라온 남의 커밋을 덮는다
async function moveBranch(branch: string, oldHead: string, newHead: string): Promise<void> {
  try {
    await api.patch(`/git/refs/heads/${encodePath(branch)}`, { sha: newHead, force: false });
  } catch (error) {
    if (!(error instanceof ApiError) || !REFUSED_STATUSES.includes(error.status)) {
      throw error;
    }
    // 보호 규칙마다 거절 코드가 달라서, 브랜치의 머리가 옮겨 갔는지를 다시 읽어 까닭을 가린다
    const currentHead: string = await getBranchHead(branch);
    if (currentHead === oldHead) {
      throw new BranchRefusedError(error.reason);
    }
    throw new InputError(BRANCH_MOVED);
  }
}
