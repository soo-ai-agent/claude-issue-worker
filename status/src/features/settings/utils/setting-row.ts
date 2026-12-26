import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

// 설정 이름마다의 값
type SettingValues = Readonly<Record<string, string>>;

/** 설정 폼의 칸 하나가 지금 보여 줄 것입니다. */
export interface SettingRow {
  readonly field: SettingField;
  // 지금 칸에 보이는 값(고친 값이 있으면 그것)
  readonly value: string;
  // 칸 아래에 기본값을 적을지
  readonly hasDefaultNote: boolean;
  // 고칠 말. 없으면 null
  readonly problem: string | null;
  // 접는 칸을 펼쳐 둘지
  readonly isOpen: boolean;
}

// 빈 칸은 흐린 글(placeholder)이 기본값을 보여 주니 칸 아래에 다시 적지 않는다. 값이 저장돼 있거나 켜고 끄는 칸일 때만 적는다.
// 적는 중인 값이 아니라 저장된 값으로 정해, 글자를 적는 동안 줄이 생겼다 사라져 아래 칸이 밀리지 않게 한다
function hasDefaultNote(field: SettingField, saved: string): boolean {
  if (field.defaultValue === undefined) {
    return false;
  }
  return field.kind === FieldKind.CHECKBOX || field.placeholder !== undefined || saved !== "";
}

/**
 * 폼의 칸마다 보여 줄 값과 도움말, 고칠 말을 정합니다.
 *
 * @param edited - 아직 저장하지 않은 고친 값.
 * @param saved - 설정 파일에 저장된 값.
 * @param changes - 고친 값 가운데 저장된 값과 다른 것. 바뀐 칸만 검사합니다.
 */
export function settingRowsOf(fields: readonly SettingField[], edited: SettingValues, saved: SettingValues, changes: SettingValues): SettingRow[] {
  return fields.map((field: SettingField): SettingRow => {
    const savedValue: string = saved[field.name] ?? "";
    return {
      field: field,
      value: edited[field.name] ?? savedValue,
      hasDefaultNote: hasDefaultNote(field, savedValue),
      problem: field.name in changes ? field.check?.(changes[field.name]) ?? null : null,
      // 저장된 값이나 고친 것이 있으면 펼친다. 지금 값만 보면 쓰다가 다 지우는 순간 접혀 버린다
      isOpen: savedValue !== "" || field.name in edited,
    };
  });
}

/** 빈 칸에 흐리게 보여 줄 글입니다. 기본값이 있는 칸은 「기본 값」으로 적어 적힌 값처럼 보이지 않게 합니다. 「예: …」는 기본값이 없는 칸에만 써요. */
export function placeholderOf(field: SettingField): string | undefined {
  return field.placeholder ?? (field.defaultValue === undefined ? undefined : `기본 ${field.defaultValue}`);
}
