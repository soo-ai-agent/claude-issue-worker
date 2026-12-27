// 고친 파일들을 커밋 하나로 올린다
import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  branchHeadOptions,
  COMMIT_MUTATION_KEY,
  type CommitFileInput,
  commitFiles,
} from "@/features/editor/api/commit";
import { fileSourceOptions } from "@/features/editor/api/file-source";
import { type Draft, findEditBlock, makeFileText } from "@/features/editor/utils/drafts";
import { InputError } from "@/lib/api-error";
import { boardOptions } from "@/lib/github/board";
import { issueDetailOptions } from "@/lib/github/issue";
import type { TreeEntry } from "@/types/shared";

interface CommitRequest {
  baseSha: string;
  message: string;
  drafts: Record<string, Draft>;
  entries: TreeEntry[];
}

export function useCommitFiles(branch: string, issueNumber: number | null) {
  const queryClient = useQueryClient();

  // 원본을 읽어, 줄 끝을 나타내는 방식을 원본과 같게 되돌린다
  async function makeCommitFile(path: string, draft: Draft, request: CommitRequest) {
    const original = await queryClient.fetchQuery({
      ...fileSourceOptions(request.baseSha, path),
      staleTime: Infinity,
    });
    const mode = request.entries.find((entry) => entry.path === path)?.mode;
    // 브라우저에 남은 옛 수정이 파일을 망가뜨리지 않게 올리기 전에 다시 본다
    const editBlock = findEditBlock(mode, original);
    if (mode === undefined || editBlock !== null) {
      throw new InputError(
        `${path} 는 여기서 고쳐 올릴 수 없는 파일이에요. ${editBlock ?? "파일 목록에 없어요."} 이 파일의 수정을 되돌린 뒤 다시 올려 주세요.`,
      );
    }
    return { path, text: makeFileText(draft.text, original.text), mode };
  }

  async function commit(request: CommitRequest) {
    const files: CommitFileInput[] = [];
    for (const [path, draft] of Object.entries(request.drafts)) {
      files.push(await makeCommitFile(path, draft, request));
    }
    return commitFiles({ branch, baseSha: request.baseSha, message: request.message, files });
  }

  // 올리지 못했을 때도 그 사이 바뀐 것이 있을 수 있어 다시 읽는다
  async function reload() {
    const reloads = [
      queryClient.invalidateQueries({ queryKey: branchHeadOptions(branch, true).queryKey }),
      queryClient.invalidateQueries({ queryKey: boardOptions().queryKey }),
    ];
    if (issueNumber !== null) {
      const { queryKey } = issueDetailOptions(issueNumber);
      reloads.push(queryClient.invalidateQueries({ queryKey }));
    }
    await Promise.all(reloads);
  }

  return useMutation({ mutationKey: COMMIT_MUTATION_KEY, mutationFn: commit, onSettled: reload });
}
