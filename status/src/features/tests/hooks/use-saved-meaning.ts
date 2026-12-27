import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
export type SavedMeaningView =
  | { status: "hidden" }
  | { status: "shown"; values: Record<string, string> };

export function useSavedMeaning(): SavedMeaningView {
  const settingsQuery = useGetSettings();
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  return { status: "shown", values: settingsQuery.data.values };
}
