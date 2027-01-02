import { FieldKind, type SettingField } from "@/features/settings/types";

export type SettingValues = Record<string, string>;

export interface SettingRow {
  field: SettingField;
  value: string;
  hasDefaultNote: boolean;
  problem: string;
  isOpen: boolean;
}

export function getChangedSettings(edited: SettingValues, saved: SettingValues): SettingValues {
  const changes: SettingValues = {};
  for (const [name, value] of Object.entries(edited)) {
    const savedValue: string = saved[name] ?? "";
    if (value !== savedValue) {
      changes[name] = value;
    }
  }
  return changes;
}

export function makeSettingRows(fields: readonly SettingField[], edited: SettingValues, saved: SettingValues, changes: SettingValues): SettingRow[] {
  return fields.map((field: SettingField): SettingRow => {
    const savedValue: string = saved[field.name] ?? "";
    const isEdited: boolean = field.name in edited;
    const isChanged: boolean = field.name in changes;
    return {
      field,
      value: isEdited ? edited[field.name] : savedValue,
      hasDefaultNote: hasDefaultNote(field, savedValue),
      problem: isChanged && field.check !== undefined ? field.check(changes[field.name]) : "",
      isOpen: savedValue !== "" || isEdited,
    };
  });
}

function hasDefaultNote(field: SettingField, savedValue: string): boolean {
  if (field.engineDefaultText === undefined) {
    return false;
  }
  return field.kind === FieldKind.CHECKBOX || field.placeholder !== undefined || savedValue !== "";
}

export function getPlaceholder(field: SettingField): string {
  if (field.placeholder !== undefined) {
    return field.placeholder;
  }
  return field.engineDefaultText === undefined ? "" : `기본 ${field.engineDefaultText}`;
}
