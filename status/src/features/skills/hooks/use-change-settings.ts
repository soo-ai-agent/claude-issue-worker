import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { saveSettings, settingsFileOptions } from "@/lib/github/settings";

export function useChangeSettings(): UseMutationResult<void, Error, Readonly<Record<string, string>>> {
  const queryClient: QueryClient = useQueryClient();

  function reloadSettings(): Promise<void> {
    return queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
  }

  return useMutation({ mutationFn: saveSettings, onSettled: reloadSettings });
}
