import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSettings, settingsQueryKeys } from "@/api/settings";

/** 설정 파일의 값을 커밋으로 바꿉니다. 끝나면 설정 파일을 다시 읽습니다. */
export function useChangeSettings(): UseMutationResult<void, Error, Readonly<Record<string, string>>> {
  const queryClient: ReturnType<typeof useQueryClient> = useQueryClient();
  return useMutation({
    mutationFn: saveSettings,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: settingsQueryKeys.file }),
  });
}
