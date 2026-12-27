import { useGetAgents } from "@/features/settings/hooks/use-get-agents";

export type AgentSettingsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; agents: string[] };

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
