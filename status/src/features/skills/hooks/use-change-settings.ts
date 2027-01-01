import { useMutation, useQueryClient, type QueryClient, type UseMutationResult } from "@tanstack/react-query";

import { saveSettings, settingsFileOptions } from "@/lib/github/settings";

export function useChangeSettings(): UseMutationResult<void, Error, Record<string, string>, unknown> {
  const queryClient: QueryClient = useQueryClient();

  function reloadSettings(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
  }

  return useMutation({ mutationFn: saveSettings, onSettled: reloadSettings });
}
