import { type UseMutationResult, useMutation, useQueryClient } from "@tanstack/react-query";

import { settingsFileOptions } from "@/lib/github/settings";
import {
  type Bundle,
  importBundle,
  installCheckOptions,
  mcpServersOptions,
} from "@/lib/github/setup";

export function useImportBundle(): UseMutationResult<string[], Error, Bundle> {
  const queryClient = useQueryClient();

  async function reloadImported() {
    await queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: mcpServersOptions().queryKey });
    await queryClient.invalidateQueries({ queryKey: installCheckOptions().queryKey });
  }

  return useMutation({ mutationFn: importBundle, onSettled: reloadImported });
}
