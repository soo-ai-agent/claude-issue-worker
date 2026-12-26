import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSettings, settingsFileOptions } from "@/lib/github/settings";

/** 설정 파일의 값을 커밋으로 바꿉니다. 끝나면 설정 파일을 다시 읽습니다. 설정 화면과 같은 요청이에요. */
export function useChangeSettings(): UseMutationResult<void, Error, Readonly<Record<string, string>>> {
  const queryClient: QueryClient = useQueryClient();

  // 실패해도 다시 읽는다. 저장하는 사이 누가 고친 값을 보여 주기 위해서다
  function reloadSettings(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
  }

  return useMutation({ mutationFn: saveSettings, onSettled: reloadSettings });
}
