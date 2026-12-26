import type { UseQueryResult } from "@tanstack/react-query";

import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import type { SettingsFile } from "@/lib/github/settings";

export type SettingsFormView =
  | { readonly status: "pending" }
  | { readonly status: "error"; readonly error: Error }
  // 설정 파일에 저장된 값
  | { readonly status: "success"; readonly values: Readonly<Record<string, string>> };

/** 폼이 처음 보여 줄, 설정 파일에 저장된 값입니다. */
export function useSettingsForm(): SettingsFormView {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  // 아직 받는 중이다
  if (settingsQuery.isPending) {
    return { status: "pending" };
  }
  // 한 번도 받지 못하고 실패했다
  if (settingsQuery.isLoadingError) {
    return { status: "error", error: settingsQuery.error };
  }
  return { status: "success", values: settingsQuery.data.values };
}
