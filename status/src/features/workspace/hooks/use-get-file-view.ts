import { type UseQueryResult, useQuery } from "@tanstack/react-query";

import { api } from "@/api/common/client";
import { contentsPath } from "@/api/contents";
import { fetchFileView, workspaceQueryKeys } from "@/api/workspace";
import { isMarkdownPath } from "@/features/workspace/utils/file-tree";

// 원문(raw)으로 받는다. JSON 으로 받으면 1MB 가 넘는 파일은 내용이 비어 와서 빈 파일로 잘못 보인다
const RAW_MEDIA_TYPE: string = "application/vnd.github.raw";

// 마크다운은 원문을 받아 대시보드의 MarkdownView 로 그린다. 다른 화면의 마크다운과 모양을 맞추고 머리말을 따로 보여 주려고다
function fetchFileText(branch: string, path: string): Promise<string> {
  return isMarkdownPath(path) ? api.getText(contentsPath(path, branch), RAW_MEDIA_TYPE) : fetchFileView(branch, path);
}

/**
 * 고른 파일의 원문입니다. 고른 파일이 없으면 읽지 않습니다.
 *
 * 브랜치에 파일이 없으면 빈 글자가 아니라 ApiError(404) 로 실패합니다. 빈 파일과 없는 파일을 화면에서 가르려고요.
 */
export function useGetFileView(branch: string, path: string | null): UseQueryResult<string, Error> {
  return useQuery({
    queryKey: workspaceQueryKeys.file(branch, path ?? ""),
    queryFn: (): Promise<string> => fetchFileText(branch, path ?? ""),
    enabled: path !== null,
  });
}
