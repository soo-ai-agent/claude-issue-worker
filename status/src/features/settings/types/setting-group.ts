import type { SettingField } from "@/features/settings/types/setting-field";

export interface SettingGroup {
  readonly title: string;
  readonly description?: string;
  readonly fields: readonly SettingField[];
}
