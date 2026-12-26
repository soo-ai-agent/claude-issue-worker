import type { VersionKind } from "@/features/skills/types/version-kind";

/** 버전 보기 하나입니다. value 는 설정에 적는 값이고, 기본 브랜치는 빈 글자입니다. */
export interface VersionChoice {
  readonly kind: VersionKind;
  readonly value: string;
  // 화면에 보일 이름. 커밋은 앞 7자리
  readonly name: string;
}
