import type { ReactNode } from "react";

export enum FieldKind {
  TEXT = "text",
  NUMBER = "number",
  MULTILINE = "multiline",
  SELECT = "select",
  CHECKBOX = "checkbox",
}

export interface SettingField {
  name: string;
  label: string;
  kind: FieldKind;
  help?: ReactNode;
  placeholder?: string;
  defaultValue?: string;
  unit?: string;
  options?: [string, string][];
  disabled?: boolean;
  checkedValue?: string;
  uncheckedValue?: string;
  foldTitle?: string;
  check?: (value: string) => string | null;
}
