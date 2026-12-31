import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";

import { branchHeadOptions, COMMIT_MUTATION_KEY, type CommitFileInput, commitFiles } from "@/features/editor/api/commit";
import { fileSourceOptions } from "@/features/editor/api/file-source";
import { type Draft, findEditBlock, makeFileText, type FileSource } from "@/features/editor/utils/drafts";
import { InputError } from "@/lib/api-error";
import { boardOptions } from "@/lib/github/board";
import { issueDetailOptions } from "@/lib/github/issue";
import type { TreeEntry } from "@/types/tree-entry";

export interface CommitRequest {
  baseSha: string;
  message: string;
  drafts: Record<string, Draft>;
  entries: TreeEntry[];
}

export function useCommitFiles(
  branch: string,
  issueNumber: number | null,
  onCommitted: (sha: string, uploaded: Record<string, Draft>) => void,
): UseMutationResult<string, Error, CommitRequest, unknown> {
  const queryClient: QueryClient = useQueryClient();

  async function makeCommitFile(path: string, draft: Draft, request: CommitRequest) {
    const mode: string | undefined = request.entries.find((entry: TreeEntry): boolean => entry.path === path)?.mode;
    if (mode === undefined) {
      throw makeBlockedError(path, "파일 목록에 없어요.");
    }
    const original: FileSource = await queryClient.fetchQuery({
      ...fileSourceOptions(request.baseSha, path),
      staleTime: Infinity,
    });
    // 브라우저에 남은 옛 수정이 파일을 망가뜨리지 않게 올리기 전에 다시 본다
    const editBlock: string | null = findEditBlock(mode, original);
    if (editBlock !== null) {
      throw makeBlockedError(path, editBlock);
    }
    return { path, text: makeFileText(draft.text, original.text), mode };
  }

  async function commit(request: CommitRequest): Promise<string> {
    const files: CommitFileInput[] = [];
    for (const [path, draft] of Object.entries(request.drafts)) {
      files.push(await makeCommitFile(path, draft, request));
    }
    return commitFiles({ branch, baseSha: request.baseSha, message: request.message, files });
  }

  async function reload(): Promise<void> {
    const reloads: Promise<void>[] = [queryClient.invalidateQueries({ queryKey: branchHeadOptions(branch, true).queryKey }), queryClient.invalidateQueries({ queryKey: boardOptions().queryKey })];
    if (issueNumber !== null) {
      const { queryKey } = issueDetailOptions(issueNumber);
      reloads.push(queryClient.invalidateQueries({ queryKey }));
    }
    await Promise.all(reloads);
  }

  return useMutation({
    mutationKey: COMMIT_MUTATION_KEY,
    mutationFn: commit,
    // mutate 에 넘긴 onSuccess 는 reload 가 끝난 뒤에야 불리고, 화면을 떠나면 불리지 않는다
    onSuccess: (sha: string, request: CommitRequest): void => onCommitted(sha, request.drafts),
    onSettled: reload,
  });
}

function makeBlockedError(path: string, reason: string): InputError {
  return new InputError(`${path} 는 여기서 고쳐 올릴 수 없는 파일이에요. ${reason} 이 파일의 수정을 되돌린 뒤 다시 올려 주세요.`);
}
