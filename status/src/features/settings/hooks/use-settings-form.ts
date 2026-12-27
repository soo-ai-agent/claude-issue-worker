import { settingsFileOptions } from "@/lib/github/settings";
import { useQuery } from "@tanstack/react-query";
export type SettingsFormView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; values: Record<string, string> };

export function useSettingsForm(): SettingsFormView {
  const settingsQuery = useQuery(settingsFileOptions());
  if (settingsQuery.isPending) {
    return { status: "pending" };
  }
  if (settingsQuery.isLoadingError) {
    return { status: "error", error: settingsQuery.error };
  }
  return { status: "success", values: settingsQuery.data.values };
}
