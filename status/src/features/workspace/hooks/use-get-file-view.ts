import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { fetchTextFile, type TextFile } from "@/api/contents";
import { fetchFileView, workspaceQueryKeys } from "@/api/workspace";
import { isMarkdownPath } from "@/features/workspace/utils/file-tree";

// 마크다운은 원문을 받아 대시보드의 MarkdownView 로 그린다. 다른 화면의 마크다운과 모양을 맞추고 머리말을 따로 보여 주려고다
async function fetchFileText(branch: string, path: string): Promise<string> {
  if (!isMarkdownPath(path)) {
    return fetchFileView(branch, path);
  }
  const file: TextFile | null = await fetchTextFile(path, branch);
  return file?.text ?? "";
}

/** 고른 파일의 원문입니다. 고른 파일이 없으면 읽지 않습니다. */
export function useGetFileView(branch: string, path: string | null): UseQueryResult<string, Error> {
  return useQuery({
    queryKey: workspaceQueryKeys.file(branch, path ?? ""),
    queryFn: (): Promise<string> => fetchFileText(branch, path ?? ""),
    enabled: path !== null,
  });
}
