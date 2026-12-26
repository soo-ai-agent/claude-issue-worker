import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

type SettingValues = Readonly<Record<string, string>>;

export interface SettingRow {
  readonly field: SettingField;
  readonly value: string;
  readonly hasDefaultNote: boolean;
  readonly problem: string | null;
  readonly isOpen: boolean;
}

function hasDefaultNote(field: SettingField, saved: string): boolean {
  if (field.defaultValue === undefined) {
    return false;
  }
  return field.kind === FieldKind.CHECKBOX || field.placeholder !== undefined || saved !== "";
}

export function makeSettingRows(fields: readonly SettingField[], edited: SettingValues, saved: SettingValues, changes: SettingValues): SettingRow[] {
  return fields.map((field: SettingField): SettingRow => {
    const savedValue: string = saved[field.name] ?? "";
    return {
      field: field,
      value: edited[field.name] ?? savedValue,
      hasDefaultNote: hasDefaultNote(field, savedValue),
      problem: field.name in changes ? field.check?.(changes[field.name]) ?? null : null,
      isOpen: savedValue !== "" || field.name in edited,
    };
  });
}

export function getPlaceholder(field: SettingField): string | undefined {
  return field.placeholder ?? (field.defaultValue === undefined ? undefined : `기본 ${field.defaultValue}`);
}
