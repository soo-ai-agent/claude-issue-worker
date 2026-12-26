import type { UseQueryResult } from "@tanstack/react-query";

import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import type { SettingsFile } from "@/lib/github/settings";

export type SettingsFormView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  | { readonly status: "success"; readonly values: Readonly<Record<string, string>> };

export function useSettingsForm(): SettingsFormView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  if (settingsQuery.isPending) {
    return { status: "pending" };
  }
  if (settingsQuery.isLoadingError) {
    return { status: "error", error: settingsQuery.error };
  }
  return { status: "success", values: settingsQuery.data.values };
}
