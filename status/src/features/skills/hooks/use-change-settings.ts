import { useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSettings, settingsFileOptions } from "@/lib/github/settings";

// 설정 파일(.github/claude.yml)의 값을 바꾸고 다시 읽는다
export function useChangeSettings() {
  const queryClient = useQueryClient();

  function reloadSettings() {
    return queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
  }

  return useMutation({ mutationFn: saveSettings, onSettled: reloadSettings });
}
