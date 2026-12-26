import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";

import { useChangeMcpServers } from "@/features/settings/hooks/use-change-mcp-servers";
import { useGetMcpServers } from "@/features/settings/hooks/use-get-mcp-servers";
import { checkMcpServerName, type McpServerRow, mcpServerRowsOf, withMcpServer, withoutMcpServer } from "@/features/settings/utils/mcp-server";
import type { McpServers } from "@/lib/github/setup";

export interface McpSettingsData {
  readonly status: "success";
  readonly rows: readonly McpServerRow[];
  // 더하거나 빼는 중. 끝날 때까지 다른 변경을 막는다
  readonly isSaving: boolean;
  readonly saveError: Error | null;
  // 서버를 더한다. 이름이 잘못됐으면 저장하지 않고 고칠 말을 돌려준다. onAdded 는 더한 뒤에 부른다
  readonly add: (name: string, where: string, onAdded: () => void) => string | null;
  // 서버를 뺀다. onSettled 는 성공하든 실패하든 끝나면 부른다
  readonly remove: (name: string, onSettled: () => void) => void;
}

export type McpSettingsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | McpSettingsData;

/** 등록된 MCP 서버 목록과, 서버를 더하고 빼는 일입니다. */
export function useMcpSettings(): McpSettingsView {
  const serversQuery: UseQueryResult<McpServers, Error> = useGetMcpServers();
  const save: UseMutationResult<void, Error, McpServers> = useChangeMcpServers();

  // 아직 받는 중이다
  if (serversQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (serversQuery.isLoadingError) {
    return { status: "error", error: serversQuery.error };
  }

  const add: McpSettingsData["add"] = (name: string, where: string, onAdded: () => void): string | null => {
    const problem: string | null = checkMcpServerName(name, serversQuery.data);
    if (problem === null) {
      save.mutate(withMcpServer(serversQuery.data, name, where), { onSuccess: onAdded });
    }
    return problem;
  };

  const remove: McpSettingsData["remove"] = (name: string, onSettled: () => void): void => {
    save.mutate(withoutMcpServer(serversQuery.data, name), { onSettled: onSettled });
  };

  return {
    status: "success",
    rows: mcpServerRowsOf(serversQuery.data),
    isSaving: save.isPending,
    saveError: save.error,
    add: add,
    remove: remove,
  };
}
