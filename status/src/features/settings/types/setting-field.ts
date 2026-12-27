import type { FieldKind } from "@/features/settings/types/field-kind";
import type { ReactNode } from "react";

export interface SettingField {
  name: string;
  label: string;
  kind: FieldKind;
  help?: ReactNode;
  placeholder?: string;
  defaultValue?: string;
  unit?: string;
  options?: ([string, string])[];
  disabled?: boolean;
  checkedValue?: string;
  uncheckedValue?: string;
  foldTitle?: string;
  check?: (value: string) => string | null;
}
