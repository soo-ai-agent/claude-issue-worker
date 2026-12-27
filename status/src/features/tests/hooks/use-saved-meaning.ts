import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
export type SavedMeaningView =
  | { readonly status: "hidden" }
  | { readonly status: "shown"; readonly values: Readonly<Record<string, string>> };

export function useSavedMeaning(): SavedMeaningView {
  const settingsQuery = useGetSettings();
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  return { status: "shown", values: settingsQuery.data.values };
}
