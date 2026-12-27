import { useGetAgents } from "@/features/settings/hooks/use-get-agents";

export type AgentSettingsView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly agents: readonly string[] };

export function useAgentSettings(): AgentSettingsView {
  const agentsQuery = useGetAgents();
  if (agentsQuery.isPending) {
    return { status: "pending" };
  }
  if (agentsQuery.isLoadingError) {
    return { status: "error", error: agentsQuery.error };
  }
  return { status: "success", agents: agentsQuery.data };
}
