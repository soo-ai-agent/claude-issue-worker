import { queryOptions } from "@tanstack/react-query";

import { RELOAD_INTERVAL_MS } from "@/config/refresh-interval";
import { ApiError, InputError } from "@/lib/api-error";
import { api } from "@/lib/api-client";

/** 브랜치가 없어 커밋할 수 없습니다. 병합되거나 이슈가 닫혀 정리(cleanup)가 지웠을 때예요. */
export class BranchGoneError extends InputError {
  constructor() {
    super("작업 브랜치가 없어져서 올리지 못했어요. PR 이 병합됐거나 이슈가 닫혀 브랜치가 지워졌어요. 내 수정은 그대로 남아 있어요.");
  }
}

/** 고치는 사이 브랜치에 새 커밋이 올라와 올리지 못했습니다. 덮어쓰지 않아요. */
export class BranchMovedError extends InputError {
  constructor() {
    super("그 사이 코드가 바뀌었어요. 다른 커밋이 먼저 올라와서 내 커밋을 올리지 않았어요. 내 수정은 그대로 남아 있어요.");
  }
}

/**
 * 다른 커밋이 끼어든 것도 아닌데 GitHub 이 브랜치에 올리기를 거절했습니다. 브랜치 보호 규칙처럼 바로 올리지 못하게 막아 둔 경우예요.
 * reason 은 GitHub 이 보낸 거절 이유예요. 없으면 빈 글자.
 */
export class BranchRefusedError extends InputError {
  readonly reason: string;

  constructor(reason: string) {
    super("GitHub 이 이 코드에 바로 올리는 것을 거절했어요. 내 수정은 그대로 남아 있어요.");
    this.reason = reason;
  }
}

// 커밋을 올리는 변경의 키. 올리는 중인지 다른 곳에서 물을 때 쓴다
export const COMMIT_MUTATION_KEY: readonly string[] = ["commit-files"];

export interface CommitFileInput {
  readonly path: string;
  readonly text: string;
  // 원래 파일의 모드(실행 파일은 100755). 그대로 지켜요
  readonly mode: string;
}

export interface NewCommit {
  readonly branch: string;
  // 내 수정이 기준으로 삼은 커밋. 브랜치의 머리가 이것과 다르면 올리지 않아요
  readonly base: string;
  readonly message: string;
  readonly files: readonly CommitFileInput[];
}

// 브랜치 이름의 / 는 주소의 마디 그대로 둔다
const refPath = (kind: "ref" | "refs", branch: string): string =>
  `/git/${kind}/heads/${branch.split("/").map(encodeURIComponent).join("/")}`;

/** 브랜치의 머리 커밋 번호입니다. 브랜치가 없으면 null 이에요. */
async function fetchBranchHead(branch: string): Promise<string | null> {
  try {
    const ref: { object: { sha: string } } = await api.get(refPath("ref", branch));
    return ref.object.sha;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

/** 브랜치의 머리 커밋 조회의 옵션입니다. 닫힌 이슈의 작업 브랜치는 읽지 않아요(isEnabled). */
export function branchHeadOptions(branch: string, isEnabled: boolean) {
  return queryOptions({
    queryKey: ["branch-head", branch],
    queryFn: (): Promise<string | null> => fetchBranchHead(branch),
    enabled: isEnabled,
    // 이슈 정보와 같은 주기로 다시 읽는다. 화면을 열어 둔 사이 일꾼이나 다른 사람이 커밋하면 이슈의 커밋만 바뀌고 이 값이 옛것에 머물러 올리기가 끝없이 막힌다
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

/**
 * 고친 파일 여러 개를 커밋 하나로 브랜치에 올립니다. GitHub 의 git data API 를 차례로 불러요:
 * 머리 확인 → 파일 내용(blobs) → 파일 목록(trees, base_tree 위에) → 커밋(commits) → 브랜치 옮기기(refs, 강제 아님).
 *
 * 커밋한 사람은 토큰의 주인입니다(author 를 보내지 않으면 GitHub 이 그렇게 적어요).
 * 브랜치가 그 사이 앞서 갔으면 올리기 전에 멈추고, 확인한 뒤에 앞서 가도 GitHub 이 마지막 단계를 거절해요. 덮어쓰지 않습니다(force 를 쓰지 않아요).
 * 마지막 단계가 거절되면 브랜치의 머리를 다시 읽어 까닭을 가립니다: 머리가 옮겨 갔으면 다른 커밋이 끼어든 것, 그대로면 브랜치 보호 같은 규칙이 막은 것이에요.
 *
 * @returns 새 커밋 번호.
 */
export async function commitFiles(commit: NewCommit): Promise<string> {
  const head: string | null = await fetchBranchHead(commit.branch);
  if (head === null) {
    throw new BranchGoneError();
  }
  if (head !== commit.base) {
    throw new BranchMovedError();
  }
  const parent: { tree: { sha: string } } = await api.get(`/git/commits/${encodeURIComponent(head)}`);
  const entries: { path: string; mode: string; type: string; sha: string }[] = [];
  // 한꺼번에 보내지 않는다. GitHub 은 쓰는 요청을 동시에 여러 개 보내면 막을 수 있다
  for (const file of commit.files) {
    const blob: { sha: string } = await api.post("/git/blobs", { content: file.text, encoding: "utf-8" });
    entries.push({ path: file.path, mode: file.mode, type: "blob", sha: blob.sha });
  }
  const tree: { sha: string } = await api.post("/git/trees", { base_tree: parent.tree.sha, tree: entries });
  const created: { sha: string } = await api.post("/git/commits", { message: commit.message, tree: tree.sha, parents: [head] });
  try {
    await api.patch(refPath("refs", commit.branch), { sha: created.sha, force: false });
  } catch (error) {
    // ponytail: 거절의 응답 코드(403, 409, 422)로 까닭을 가리지 않는다. 보호 규칙의 종류마다 코드가 달라서, 머리가 옮겨 갔는지를 직접 본다.
    // 여기까지 왔으면 토큰은 이 저장소에 쓸 수 있다(파일 내용과 커밋을 이미 만들었다). 그래서 403 도 권한이 아니라 규칙이 막은 것으로 본다
    if (error instanceof ApiError && [403, 409, 422].includes(error.status)) {
      throw await fetchBranchHead(commit.branch) === head ? new BranchRefusedError(error.reason) : new BranchMovedError();
    }
    throw error;
  }
  return created.sha;
}
