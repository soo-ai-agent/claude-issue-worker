import type { FieldKind } from "@/features/settings/types/field-kind";
import type { ReactNode } from "react";

export interface SettingField {
  readonly name: string;
  readonly label: string;
  readonly kind: FieldKind;
  readonly help?: ReactNode;
  readonly placeholder?: string;
  readonly defaultValue?: string;
  readonly unit?: string;
  readonly options?: readonly (readonly [string, string])[];
  readonly disabled?: boolean;
  readonly checkedValue?: string;
  readonly uncheckedValue?: string;
  readonly foldTitle?: string;
  readonly check?: (value: string) => string | null;
}
