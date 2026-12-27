import { settingsFileOptions } from "@/lib/github/settings";
import { useQuery } from "@tanstack/react-query";
export type SavedMeaningView =
  { status: "hidden" } | { status: "shown"; values: Record<string, string> };

export function useSavedMeaning(): SavedMeaningView {
  const settingsQuery = useQuery(settingsFileOptions());
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  return { status: "shown", values: settingsQuery.data.values };
}
