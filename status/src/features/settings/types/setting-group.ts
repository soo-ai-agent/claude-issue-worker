import type { SettingField } from "@/features/settings/types/setting-field";

/** 설정 카드 하나입니다. 제목과 한두 문장 설명, 그 아래 칸들을 한 번에 저장합니다. */
export interface SettingGroup {
  readonly title: string;
  readonly description?: string;
  readonly fields: readonly SettingField[];
}
