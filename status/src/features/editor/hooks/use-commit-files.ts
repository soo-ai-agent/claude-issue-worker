import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { boardOptions } from "@/lib/github/board";
import { InputError } from "@/lib/api-error";
import { branchHeadOptions, COMMIT_MUTATION_KEY, commitFiles, type CommitFileInput } from "@/features/editor/api/commit";
import { fileSourceOptions } from "@/features/editor/api/file-source";
import { issueDetailOptions } from "@/lib/github/issue";
import { type Draft, findEditBlockByMode, type FileSource, makeFileText } from "@/features/editor/utils/drafts";
import type { TreeEntry } from "@/types/tree-entry";

export interface CommitRequest {
  readonly baseSha: string;
  readonly message: string;
  readonly drafts: Readonly<Record<string, Draft>>;
  readonly entries: readonly TreeEntry[];
}

export function useCommitFiles(branch: string, issueNumber: number | null): UseMutationResult<string, Error, CommitRequest> {
  const queryClient: QueryClient = useQueryClient();

  async function commit(request: CommitRequest): Promise<string> {
    const files: CommitFileInput[] = [];
    for (const [path, draft] of Object.entries(request.drafts)) {
      const original: FileSource = await queryClient.fetchQuery({ ...fileSourceOptions(request.baseSha, path), staleTime: Infinity });
      const mode: string | undefined = request.entries.find((entry: TreeEntry): boolean => entry.path === path)?.mode;
      // 브라우저에 남은 옛 수정이 파일을 망가뜨리지 않게 올리기 전에 다시 본다
      const editBlock: string | null = findEditBlockByMode(mode) ?? original.editBlock;
      if (mode === undefined || editBlock !== null) {
        throw new InputError(`${path} 는 여기서 고쳐 올릴 수 없는 파일이에요. ${editBlock ?? "파일 목록에 없어요."} 이 파일의 수정을 되돌린 뒤 다시 올려 주세요.`);
      }
      files.push({ path: path, text: makeFileText(draft.text, original.text), mode: mode });
    }
    return commitFiles({ branch: branch, baseSha: request.baseSha, message: request.message, files: files });
  }

  return useMutation({
    mutationKey: COMMIT_MUTATION_KEY,
    mutationFn: commit,
    onSettled: async (): Promise<void> => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: branchHeadOptions(branch, true).queryKey }),
        ...(issueNumber === null ? [] : [queryClient.invalidateQueries({ queryKey: issueDetailOptions(issueNumber).queryKey })]),
        queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }),
      ]);
    },
  });
}
