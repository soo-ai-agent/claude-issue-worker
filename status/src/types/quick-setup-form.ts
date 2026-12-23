/** 「빠른 설정」이 설정 폼에서 받는 것입니다. */
export interface QuickSetupForm {
  // 설정 파일에 저장된 값
  readonly saved: Readonly<Record<string, string>>;
  // 지금 칸에 보이는 값(저장된 값에 고친 것을 덮은 것)
  readonly current: Readonly<Record<string, string>>;
  // 칸들을 채운다. 저장은 사람이 누른다
  readonly fill: (values: Readonly<Record<string, string>>) => void;
  readonly isSaving: boolean;
  readonly isSaveFailed: boolean;
  // 이 화면에서 저장을 마친 적이 있는지
  readonly isSaved: boolean;
}
