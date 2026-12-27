import { mcpServersOptions } from "@/lib/github/setup";
import { useQuery } from "@tanstack/react-query";
import { useChangeMcpServers } from "@/features/settings/hooks/use-change-mcp-servers";
import {
  checkMcpServerName,
  type McpServerRow,
  makeMcpServerRows,
  addMcpServer,
  removeMcpServer,
} from "@/features/settings/utils/mcp-server";

export interface McpSettingsData {
  status: "success";
  rows: McpServerRow[];
  isSaving: boolean;
  saveError: Error | null;
  add: (name: string, where: string, onAdded: () => void) => string | null;
  remove: (name: string, onSettled: () => void) => void;
}

export type McpSettingsView =
  { status: "pending" } | { status: "error"; error: Error } | McpSettingsData;

export function useMcpSettings(): McpSettingsView {
  const serversQuery = useQuery(mcpServersOptions());
  const save = useChangeMcpServers();

  if (serversQuery.isPending) {
    return { status: "pending" };
  }
  if (serversQuery.isLoadingError) {
    return { status: "error", error: serversQuery.error };
  }

  const add: McpSettingsData["add"] = (
    name: string,
    where: string,
    onAdded: () => void,
  ): string | null => {
    const problem = checkMcpServerName(name, serversQuery.data);
    if (problem === null) {
      save.mutate(addMcpServer(serversQuery.data, name, where), { onSuccess: onAdded });
    }
    return problem;
  };

  const remove: McpSettingsData["remove"] = (name: string, onSettled: () => void) => {
    save.mutate(removeMcpServer(serversQuery.data, name), { onSettled });
  };

  return {
    status: "success",
    rows: makeMcpServerRows(serversQuery.data),
    isSaving: save.isPending,
    saveError: save.error,
    add,
    remove,
  };
}
