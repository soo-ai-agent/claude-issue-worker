import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { settingsQueryKeys } from "@/api/settings";
import { type Bundle, importBundle, setupQueryKeys } from "@/api/setup";

/** 구성 묶음을 저장소에 올립니다. 결과는 실제로 커밋한 파일 경로입니다. 끝나면 설정과 MCP 를 다시 읽습니다. */
export function useImportBundle(): UseMutationResult<readonly string[], Error, Bundle> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  return useMutation({
    mutationFn: importBundle,
    onSettled: async (): Promise<void> => {
      await queryClient.invalidateQueries({ queryKey: settingsQueryKeys.file });
      await queryClient.invalidateQueries({ queryKey: setupQueryKeys.mcp });
      await queryClient.invalidateQueries({ queryKey: setupQueryKeys.install });
    },
  });
}
