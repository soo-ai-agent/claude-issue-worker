import type { UseQueryResult } from "@tanstack/react-query";

import { useGetSettings } from "@/features/tests/hooks/use-get-settings";
import type { SettingsFile } from "@/lib/github/settings";

export type SavedMeaningView =
  // 설정 파일을 아직 읽지 못했다. 아무것도 그리지 않는다
  | { readonly status: "hidden" }
  | { readonly status: "shown"; readonly values: Readonly<Record<string, string>> };

/** 설정 파일에 저장된 값입니다. 칸에서 고치는 중인 값이 아니에요. */
export function useSavedMeaning(): SavedMeaningView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  if (!settingsQuery.isSuccess) {
    return { status: "hidden" };
  }
  return { status: "shown", values: settingsQuery.data.values };
}
