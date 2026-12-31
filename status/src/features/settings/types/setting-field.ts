import type { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingOption } from "@/features/settings/types/setting-option";
import type { ReactNode } from "react";

export interface SettingField {
  name: string;
  label: string;
  kind: FieldKind;
  help?: ReactNode;
  placeholder?: string;
  engineDefaultText?: string;
  unit?: string;
  options?: SettingOption[];
  disabled?: boolean;
  checkedValue?: string;
  uncheckedValue?: string;
  foldTitle?: string;
  check?: (value: string) => string | null;
}
