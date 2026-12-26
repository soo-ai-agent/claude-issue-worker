import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { settingsFileOptions } from "@/lib/github/settings";
import { type Bundle, importBundle, installCheckOptions, mcpServersOptions } from "@/lib/github/setup";

/** 구성 묶음을 저장소에 올립니다. 결과는 실제로 커밋한 파일 경로입니다. 끝나면 설정과 MCP 를 다시 읽습니다. */
export function useImportBundle(): UseMutationResult<readonly string[], Error, Bundle> {
  const queryClient: QueryClient = useQueryClient();

  async function reloadImported(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: installCheckOptions().queryKey });
  }

  return useMutation({ mutationFn: importBundle, onSettled: reloadImported });
}
