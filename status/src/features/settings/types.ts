import type { ReactNode } from "react";

export enum FieldKind {
  TEXT = "text",
  NUMBER = "number",
  SELECT = "select",
  CHECKBOX = "checkbox",
}

export interface SettingOption {
  value: string;
  label: string;
}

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
