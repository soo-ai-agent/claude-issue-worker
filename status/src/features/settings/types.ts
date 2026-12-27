import type { ReactNode } from "react";

export enum FieldKind {
  TEXT = "text",
  NUMBER = "number",
  SELECT = "select",
  CHECKBOX = "checkbox",
}

// 설정 칸 하나의 생김새. name 은 .github/claude.yml 에 적는 이름이다
export interface SettingField {
  name: string;
  label: string;
  kind: FieldKind;
  help?: ReactNode;
  placeholder?: string;
  // 비워 두었을 때 엔진이 쓰는 값. 화면에 알려 주기만 한다
  defaultValue?: string;
  unit?: string;
  // 고르는 칸의 보기. [저장하는 값, 보이는 글]
  options?: [string, string][];
  disabled?: boolean;
  // 체크 상자를 켰을 때와 껐을 때 저장하는 값
  checkedValue?: string;
  uncheckedValue?: string;
  // 있으면 칸을 접어 두고 이 글을 눌러 펼친다
  foldTitle?: string;
  // 값이 틀렸으면 고칠 말을, 맞으면 null 을 돌려준다
  check?: (value: string) => string | null;
}
