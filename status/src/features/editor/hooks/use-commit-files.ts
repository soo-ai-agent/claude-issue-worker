import { type UseMutationResult, type UseQueryResult, useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { boardQueryKeys } from "@/api/board";
import { InputError } from "@/api/common/api-error";
import { api } from "@/api/common/client";
import { commitFiles, commitQueryKeys, type CommitFileInput, fetchBranchHead } from "@/api/commit";
import { contentsPath } from "@/api/contents";
import { issueQueryKeys } from "@/api/issue";
import { branchOfIssue, RELOAD_INTERVAL_MS } from "@/config/dashboard";
import { decodeSource, type Draft, editBlockOfMode, type FileSource, toFileText } from "@/features/editor/utils/drafts";
import type { TreeEntry } from "@/features/workspace/types/workspace";

// 바이트 그대로 받는다. 글로 받으면(response.text) 브라우저가 UTF-8 이 아닌 글자를 � 로 바꾸고 맨 앞의 BOM 을 떼서, 고쳐 올릴 때 파일이 망가진다
async function fetchFileSource(ref: string, path: string): Promise<FileSource> {
  const blob: Blob = await api.getBlob(contentsPath(path, ref), "application/vnd.github.raw");
  return decodeSource(new Uint8Array(await blob.arrayBuffer()));
}

/**
 * 「코드」 탭이 보여 주고 고치는 파일의 원문입니다. 고른 파일이 없으면 읽지 않아요.
 * 파일이 없으면 ApiError(404) 로 실패해요.
 */
export function useGetFileSource(ref: string, path: string | null): UseQueryResult<FileSource, Error> {
  return useQuery({
    queryKey: commitQueryKeys.source(ref, path ?? ""),
    queryFn: (): Promise<FileSource> => fetchFileSource(ref, path ?? ""),
    enabled: path !== null,
  });
}

/** 이슈의 작업 브랜치(claude/issue-N)의 머리 커밋입니다. 브랜치가 없으면 null 이에요. 닫힌 이슈에서는 읽지 않아요. */
export function useGetBranchHead(issueNumber: number, isEnabled: boolean): UseQueryResult<string | null, Error> {
  const branch: string = branchOfIssue(issueNumber);
  return useQuery({
    queryKey: commitQueryKeys.branchHead(branch),
    queryFn: (): Promise<string | null> => fetchBranchHead(branch),
    enabled: isEnabled,
    // 이슈 정보와 같은 주기로 다시 읽는다. 화면을 열어 둔 사이 일꾼이 커밋하면 이슈의 커밋만 바뀌고 이 값이 옛것에 머물러 올리기가 끝없이 막힌다
    refetchInterval: RELOAD_INTERVAL_MS,
  });
}

const COMMIT_MUTATION_KEY: readonly string[] = ["commit-files"];

/** 지금 커밋을 올리는 중인지입니다. 올리는 동안 편집 칸을 잠가, 그 사이 친 글이 커밋에도 수정에도 남지 않고 사라지는 일을 막아요. */
export function useIsCommitting(): boolean {
  return useIsMutating({ mutationKey: COMMIT_MUTATION_KEY }) > 0;
}

export interface CommitRequest {
  // 내 수정이 기준으로 삼은 커밋. 화면이 지금 보여 주는 커밋이에요
  readonly base: string;
  readonly message: string;
  readonly drafts: Readonly<Record<string, Draft>>;
  // 기준 커밋의 파일 목록. 파일 모드를 여기서 읽어요
  readonly entries: readonly TreeEntry[];
}

/**
 * 고친 파일들을 커밋 하나로 이슈의 작업 브랜치에 올립니다. 올릴 곳은 늘 claude/issue-N 이고, 기본 브랜치에는 올리지 않아요.
 * 성공하면 새 커밋 번호를 돌려주고 이슈를 다시 읽어요.
 */
export function useCommitFiles(issueNumber: number): UseMutationResult<string, Error, CommitRequest> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  const branch: string = branchOfIssue(issueNumber);

  async function commit(request: CommitRequest): Promise<string> {
    const files: CommitFileInput[] = [];
    for (const [path, draft] of Object.entries(request.drafts)) {
      // 원본의 줄 끝(\r\n)을 지키려고 원본을 읽는다. 고칠 때 이미 읽어 둔 것이면 다시 받지 않는다
      const original: FileSource = await queryClient.fetchQuery({
        queryKey: commitQueryKeys.source(request.base, path),
        queryFn: (): Promise<FileSource> => fetchFileSource(request.base, path),
        staleTime: Infinity,
      });
      const mode: string | undefined = request.entries.find((entry: TreeEntry) => entry.path === path)?.mode;
      // 편집 칸이 이미 막지만 한 번 더 본다. 브라우저 저장소에 남은 옛 수정이 망가뜨릴 파일을 올리지 않게
      const block: string | null = editBlockOfMode(mode) ?? original.editBlock;
      if (mode === undefined || block !== null) {
        throw new InputError(`${path} 는 여기서 고쳐 올릴 수 없는 파일이에요. ${block ?? "파일 목록에 없어요."} 이 파일의 수정을 되돌린 뒤 다시 올려 주세요.`);
      }
      files.push({ path: path, text: toFileText(draft.text, original.text), mode: mode });
    }
    return commitFiles({ branch: branch, base: request.base, message: request.message, files: files });
  }

  return useMutation({
    mutationKey: COMMIT_MUTATION_KEY,
    mutationFn: commit,
    // 실패해도 다시 읽는다. 「그 사이 코드가 바뀌었어요」면 새 코드를 받아 와야 한다
    onSettled: async (): Promise<void> => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: commitQueryKeys.branchHead(branch) }),
        queryClient.invalidateQueries({ queryKey: issueQueryKeys.detail(issueNumber) }),
        queryClient.invalidateQueries({ queryKey: boardQueryKeys.board }),
      ]);
    },
  });
}
