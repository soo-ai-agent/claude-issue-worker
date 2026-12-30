import type { ReactNode } from "react";

export enum FieldKind {
  TEXT = "text",
  NUMBER = "number",
  SELECT = "select",
  CHECKBOX = "checkbox",
}

export interface SettingField {
  name: string;
  label: string;
  kind: FieldKind;
  help?: ReactNode;
  placeholder?: string;
  // 엔진이 쓰는 기본값을 보여 주기만 한다. 여기를 바꿔도 엔진은 그대로다
  defaultValue?: string;
  unit?: string;
  // [저장하는 값, 보이는 글]
  options?: [string, string][];
  disabled?: boolean;
  checkedValue?: string;
  uncheckedValue?: string;
  foldTitle?: string;
  check?: (value: string) => string | null;
}
