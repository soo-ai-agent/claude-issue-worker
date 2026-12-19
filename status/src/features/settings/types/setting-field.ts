export enum FieldKind {
  TEXT = "text",
  MULTILINE = "multiline",
  SELECT = "select",
  CHECKBOX = "checkbox",
}

/** 설정 파일의 한 항목을 화면의 입력 칸 하나로 그리는 방법입니다. 빈 값은 「적지 않음(엔진 기본값)」입니다. */
export interface SettingField {
  readonly name: string;
  readonly label: string;
  readonly kind: FieldKind;
  readonly help?: string;
  readonly placeholder?: string;
  // SELECT 의 [값, 보일 글자]
  readonly options?: readonly (readonly [string, string])[];
  // CHECKBOX 가 켜졌을 때와 꺼졌을 때 적을 값
  readonly checkedValue?: string;
  readonly uncheckedValue?: string;
  // 잘못된 값이면 고칠 말을, 맞으면 null 을 돌려준다. 잘못된 값이 있으면 저장하지 않는다
  readonly check?: (value: string) => string | null;
}
