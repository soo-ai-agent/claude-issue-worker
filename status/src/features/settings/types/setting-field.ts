import type { ReactNode } from "react";

export enum FieldKind {
  TEXT = "text",
  // 숫자만 적는 짧은 칸. 값은 설정 파일에 글자로 적는다
  NUMBER = "number",
  MULTILINE = "multiline",
  SELECT = "select",
  CHECKBOX = "checkbox",
}

/** 설정 파일의 한 항목을 화면의 입력 칸 하나로 그리는 방법입니다. 빈 값은 「적지 않음(엔진 기본값)」입니다. */
export interface SettingField {
  readonly name: string;
  readonly label: string;
  readonly kind: FieldKind;
  // 실제 데이터(브랜치 이름 같은)는 data 색으로 감쌀 수 있게 글 대신 ReactNode 로 받는다
  readonly help?: ReactNode;
  readonly placeholder?: string;
  // 비워 두면 엔진이 쓰는 값. 입력 칸 아래에 「비워 두면 …」으로 보여 준다
  readonly defaultValue?: string;
  // NUMBER 칸 뒤에 붙일 단위(회, 줄, 개 같은 말)
  readonly unit?: string;
  // SELECT 의 [값, 보일 글자]
  readonly options?: readonly (readonly [string, string])[];
  // 고를 것이 없어 지금은 바꿀 수 없는 칸. 까닭은 help 나 구획 안내에 적는다
  readonly disabled?: boolean;
  // CHECKBOX 가 켜졌을 때와 꺼졌을 때 적을 값
  readonly checkedValue?: string;
  readonly uncheckedValue?: string;
  // 적으면 이 글을 단 접는 줄 안에 칸을 넣는다. 저장된 값이나 고친 것이 있으면 펼쳐 둔다
  readonly fold?: string;
  // 잘못된 값이면 고칠 말을, 맞으면 null 을 돌려준다. 잘못된 값이 있으면 저장하지 않는다
  readonly check?: (value: string) => string | null;
}

/** 설정 카드 하나입니다. 제목과 한두 문장 설명, 그 아래 칸들을 한 번에 저장합니다. */
export interface SettingGroup {
  readonly title: string;
  readonly description?: string;
  readonly fields: readonly SettingField[];
}
