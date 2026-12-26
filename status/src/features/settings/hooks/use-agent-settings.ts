import type { UseQueryResult } from "@tanstack/react-query";

import { useGetAgents } from "@/features/settings/hooks/use-get-agents";

export type AgentSettingsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // .claude/agents 에 든 역할의 이름
  | { readonly status: "success"; readonly agents: readonly string[] };

/** 서브 에이전트로 고를 수 있는 역할 이름을 읽습니다. */
export function useAgentSettings(): AgentSettingsView {
  const agentsQuery: UseQueryResult<readonly string[], Error> = useGetAgents();
  // 아직 받는 중이다
  if (agentsQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (agentsQuery.isLoadingError) {
    return { status: "error", error: agentsQuery.error };
  }
  return { status: "success", agents: agentsQuery.data };
}
