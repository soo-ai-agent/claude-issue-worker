import type { ReactNode } from "react";

export enum FieldKind {
  TEXT = "text",
  TEXTAREA = "textarea",
  NUMBER = "number",
  SELECT = "select",
  CHECKBOX = "checkbox",
}

export interface SettingOption {
  value: string;
  label: string;
}

interface FieldBase {
  name: string;
  label: string;
  help: ReactNode;
  placeholder?: string;
  engineDefaultText?: string;
  unit?: string;
  foldTitle?: string;
  check?: (value: string) => string;
}

interface InputField extends FieldBase {
  kind: FieldKind.TEXT | FieldKind.TEXTAREA | FieldKind.NUMBER;
}

interface SelectField extends FieldBase {
  kind: FieldKind.SELECT;
  options: SettingOption[];
  isDisabled?: boolean;
}

interface CheckboxField extends FieldBase {
  kind: FieldKind.CHECKBOX;
  checkedValue: string;
  uncheckedValue: string;
}

export type SettingField = InputField | SelectField | CheckboxField;
