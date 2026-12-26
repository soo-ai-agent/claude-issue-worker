import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { useChangeMcpServers } from "@/features/settings/hooks/use-change-mcp-servers";
import { useGetMcpServers } from "@/features/settings/hooks/use-get-mcp-servers";
import { checkMcpServerName, type McpServerRow, makeMcpServerRows, addMcpServer, removeMcpServer } from "@/features/settings/utils/mcp-server";
import type { McpServers } from "@/lib/github/setup";

export interface McpSettingsData {
  readonly status: "success";
  readonly rows: readonly McpServerRow[];
  readonly isSaving: boolean;
  readonly saveError: Error | null;
  readonly add: (name: string, where: string, onAdded: () => void) => string | null;
  readonly remove: (name: string, onSettled: () => void) => void;
}

export type McpSettingsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | McpSettingsData;

export function useMcpSettings(): McpSettingsView {
  const serversQuery: UseQueryResult<McpServers, Error> = useGetMcpServers();
  const save: UseMutationResult<void, Error, McpServers> = useChangeMcpServers();

  if (serversQuery.isPending) {
    return { status: "pending" };
  }
  if (serversQuery.isLoadingError) {
    return { status: "error", error: serversQuery.error };
  }

  const add: McpSettingsData["add"] = (name: string, where: string, onAdded: () => void): string | null => {
    const problem: string | null = checkMcpServerName(name, serversQuery.data);
    if (problem === null) {
      save.mutate(addMcpServer(serversQuery.data, name, where), { onSuccess: onAdded });
    }
    return problem;
  };

  const remove: McpSettingsData["remove"] = (name: string, onSettled: () => void): void => {
    save.mutate(removeMcpServer(serversQuery.data, name), { onSettled: onSettled });
  };

  return {
    status: "success",
    rows: makeMcpServerRows(serversQuery.data),
    isSaving: save.isPending,
    saveError: save.error,
    add: add,
    remove: remove,
  };
}
