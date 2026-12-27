import { FieldKind, type SettingField } from "@/features/settings/types";

type SettingValues = Record<string, string>;

// 설정 칸 하나를 그리는 데 필요한 것
export interface SettingRow {
  field: SettingField;
  value: string;
  hasDefaultNote: boolean;
  problem: string | null;
  isOpen: boolean;
}

export function makeSettingRows(
  fields: SettingField[],
  edited: SettingValues,
  saved: SettingValues,
  changes: SettingValues,
): SettingRow[] {
  return fields.map((field) => {
    const savedValue = saved[field.name] ?? "";
    const isEdited = field.name in edited;
    const isChanged = field.name in changes;
    return {
      field,
      value: isEdited ? edited[field.name] : savedValue,
      hasDefaultNote: hasDefaultNote(field, savedValue),
      problem: isChanged ? findProblem(field, changes[field.name]) : null,
      isOpen: savedValue !== "" || isEdited,
    };
  });
}

// 비어 있는 칸은 기본값이 칸 안의 흐린 글로 보인다. 그렇지 않은 칸에만 기본값을 따로 적는다
function hasDefaultNote(field: SettingField, savedValue: string): boolean {
  if (field.defaultValue === undefined) {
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
  if (field.defaultValue !== undefined) {
    return `기본 ${field.defaultValue}`;
  }
  return undefined;
}
