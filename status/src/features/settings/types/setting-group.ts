import type { SettingField } from "@/features/settings/types/setting-field";

export interface SettingGroup {
  title: string;
  description?: string;
  fields: SettingField[];
}
