import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

type SettingValues = Record<string, string>;

export interface SettingRow {
  field: SettingField;
  value: string;
  hasDefaultNote: boolean;
  problem: string | null;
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
  return fields.map((field: SettingField) => {
    const savedValue: string = saved[field.name] ?? "";
    const isEdited: boolean = field.name in edited;
    const isChanged: boolean = field.name in changes;
    return {
      field,
      value: isEdited ? edited[field.name] : savedValue,
      hasDefaultNote: hasDefaultNote(field, savedValue),
      problem: isChanged ? findProblem(field, changes[field.name]) : null,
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

function findProblem(field: SettingField, value: string): string | null {
  return field.check === undefined ? null : field.check(value);
}

export function getPlaceholder(field: SettingField): string | undefined {
  if (field.placeholder !== undefined) {
    return field.placeholder;
  }
  if (field.engineDefaultText !== undefined) {
    return `기본 ${field.engineDefaultText}`;
  }
  return undefined;
}
