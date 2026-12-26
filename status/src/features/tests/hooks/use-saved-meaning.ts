import type { UseQueryResult } from "@tanstack/react-query";

import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import type { SettingsFile } from "@/lib/github/settings";

export type SavedMeaningView =
  | { readonly status: "hidden" }
  | { readonly status: "shown"; readonly values: Readonly<Record<string, string>> };

export function useSavedMeaning(): SavedMeaningView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  return { status: "shown", values: settingsQuery.data.values };
}
