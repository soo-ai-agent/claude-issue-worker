import { agentsOptions } from "@/lib/github/setup";
import { useQuery } from "@tanstack/react-query";

export type AgentSettingsView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; agents: string[] };

export function useAgentSettings(): AgentSettingsView {
  const agentsQuery = useQuery(agentsOptions());
  if (agentsQuery.isPending) {
    return { status: "pending" };
  }
  if (agentsQuery.isLoadingError) {
    return { status: "error", error: agentsQuery.error };
  }
  return { status: "success", agents: agentsQuery.data };
}
