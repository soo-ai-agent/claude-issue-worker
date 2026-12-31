import { useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSettings, settingsFileOptions } from "@/lib/github/settings";

export function useChangeSettings() {
  const queryClient = useQueryClient();

  function reloadSettings() {
    return queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
  }

  return useMutation({ mutationFn: saveSettings, onSettled: reloadSettings });
}
