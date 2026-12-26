import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { ApiError, InputError } from "@/lib/api-error";
import { api } from "@/lib/api-client";

export class BranchGoneError extends InputError {
  constructor() {
    super("작업 브랜치가 없어져서 올리지 못했어요. PR 이 병합됐거나 이슈가 닫혀 브랜치가 지워졌어요. 내 수정은 그대로 남아 있어요.");
  }
}

export class BranchMovedError extends InputError {
  constructor() {
    super("그 사이 코드가 바뀌었어요. 다른 커밋이 먼저 올라와서 내 커밋을 올리지 않았어요. 내 수정은 그대로 남아 있어요.");
  }
}

export class BranchRefusedError extends InputError {
  readonly reason: string;

  constructor(reason: string) {
    super("GitHub 이 이 코드에 바로 올리는 것을 거절했어요. 내 수정은 그대로 남아 있어요.");
    this.reason = reason;
  }
}

export const COMMIT_MUTATION_KEY: readonly string[] = ["commit-files"];

export interface CommitFileInput {
  readonly path: string;
  readonly text: string;
  readonly mode: string;
}

export interface NewCommit {
  readonly branch: string;
  readonly baseSha: string;
  readonly message: string;
  readonly files: readonly CommitFileInput[];
}

const REFUSED_STATUSES: readonly number[] = [403, 409, 422];

function getRefPath(kind: "ref" | "refs", branch: string): string {
  return `/git/${kind}/heads/${branch.split("/").map(encodeURIComponent).join("/")}`;
}

async function fetchBranchHead(branch: string): Promise<string | null> {
  try {
    const ref: { object: { sha: string } } = await api.get(getRefPath("ref", branch));
    return ref.object.sha;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export function branchHeadOptions(branch: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["branch-head", branch],
    queryFn: (): Promise<string | null> => fetchBranchHead(branch),
    enabled: isEnabled,
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

export async function commitFiles(commit: NewCommit): Promise<string> {
  const head: string | null = await fetchBranchHead(commit.branch);
  if (head === null) {
    throw new BranchGoneError();
  }
  if (head !== commit.baseSha) {
    throw new BranchMovedError();
  }
  const parent: { tree: { sha: string } } = await api.get(`/git/commits/${encodeURIComponent(head)}`);
  const entries: { path: string; mode: string; type: string; sha: string }[] = [];
  // GitHub 은 쓰는 요청을 동시에 여러 개 보내면 막을 수 있어 차례로 보낸다
  for (const file of commit.files) {
    const blob: { sha: string } = await api.post("/git/blobs", { content: file.text, encoding: "utf-8" });
    entries.push({ path: file.path, mode: file.mode, type: "blob", sha: blob.sha });
  }
  const tree: { sha: string } = await api.post("/git/trees", { base_tree: parent.tree.sha, tree: entries });
  const created: { sha: string } = await api.post("/git/commits", { message: commit.message, tree: tree.sha, parents: [head] });
  try {
    await api.patch(getRefPath("refs", commit.branch), { sha: created.sha, force: false });
  } catch (error) {
    // 보호 규칙마다 거절 코드가 달라서, 브랜치의 머리가 옮겨 갔는지를 다시 읽어 까닭을 가린다
    if (error instanceof ApiError && REFUSED_STATUSES.includes(error.status)) {
      const isHeadSame: boolean = await fetchBranchHead(commit.branch) === head;
      throw isHeadSame ? new BranchRefusedError(error.reason) : new BranchMovedError();
    }
    throw error;
  }
  return created.sha;
}
