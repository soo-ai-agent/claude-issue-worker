import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardQueryKeys } from "@/api/board";
import { InputError } from "@/api/common/api-error";
import { COMMIT_MUTATION_KEY, commitFiles, commitQueryKeys, type CommitFileInput } from "@/api/commit";
import { fetchFileBytes } from "@/api/contents";
import { issueQueryKeys } from "@/api/issue";
import { decodeSource, type Draft, editBlockOfMode, type FileSource, toFileText } from "@/features/editor/utils/drafts";
import type { TreeEntry } from "@/features/workspace/types/workspace";

export interface CommitRequest {
  // 내 수정이 기준으로 삼은 커밋. 화면이 지금 보여 주는 커밋이에요
  readonly base: string;
  readonly message: string;
  readonly drafts: Readonly<Record<string, Draft>>;
  // 기준 커밋의 파일 목록. 파일 모드를 여기서 읽어요
  readonly entries: readonly TreeEntry[];
}

/**
 * 고친 파일들을 커밋 하나로 화면이 보여 주는 브랜치에 올립니다. 이슈의 작업 브랜치(claude/issue-N)이거나 기본 브랜치예요.
 * 성공하면 새 커밋 번호를 돌려주고 브랜치의 머리(와 이슈가 있으면 이슈)를 다시 읽어요.
 *
 * @param branch - 올릴 브랜치.
 * @param issueNumber - 그 브랜치가 이슈의 작업 브랜치면 이슈 번호. 기본 브랜치면 null.
 */
export function useCommitFiles(branch: string, issueNumber: number | null): UseMutationResult<string, Error, CommitRequest> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();

  async function commit(request: CommitRequest): Promise<string> {
    const files: CommitFileInput[] = [];
    for (const [path, draft] of Object.entries(request.drafts)) {
      // 원본의 줄 끝(\r\n)을 지키려고 원본을 읽는다. 고칠 때 이미 읽어 둔 것이면 다시 받지 않는다
      const original: FileSource = await queryClient.fetchQuery({
        queryKey: commitQueryKeys.source(request.base, path),
        queryFn: async (): Promise<FileSource> => decodeSource(await fetchFileBytes(path, request.base)),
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
        ...(issueNumber === null ? [] : [queryClient.invalidateQueries({ queryKey: issueQueryKeys.detail(issueNumber) })]),
        queryClient.invalidateQueries({ queryKey: boardQueryKeys.board }),
      ]);
    },
  });
}
