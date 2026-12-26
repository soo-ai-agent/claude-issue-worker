/** 대상 화면의 주소입니다. inApp 이면 대시보드 안의 주소, 아니면 GitHub 주소예요. */
export interface TargetHref {
  readonly inApp: boolean;
  readonly to: string;
}
