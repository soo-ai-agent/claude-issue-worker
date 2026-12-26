import { type QueryClient, type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { settingsFileOptions } from "@/lib/github/settings";
import { type Bundle, importBundle, installCheckOptions, mcpServersOptions } from "@/lib/github/setup";

export function useImportBundle(): UseMutationResult<readonly string[], Error, Bundle> {
  const queryClient: QueryClient = useQueryClient();

  async function reloadImported(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: installCheckOptions().queryKey });
  }

  return useMutation({ mutationFn: importBundle, onSettled: reloadImported });
}
