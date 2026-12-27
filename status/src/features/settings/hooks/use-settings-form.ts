import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
export type SettingsFormView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; values: Record<string, string> };

export function useSettingsForm(): SettingsFormView {
  const settingsQuery = useGetSettings();
  if (settingsQuery.isPending) {
    return { status: "pending" };
  }
  if (settingsQuery.isLoadingError) {
    return { status: "error", error: settingsQuery.error };
  }
  return { status: "success", values: settingsQuery.data.values };
}
