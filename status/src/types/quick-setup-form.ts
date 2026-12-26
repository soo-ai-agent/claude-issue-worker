export interface QuickSetupForm {
  readonly saved: Readonly<Record<string, string>>;
  readonly current: Readonly<Record<string, string>>;
  readonly fill: (values: Readonly<Record<string, string>>) => void;
  readonly isSaving: boolean;
  readonly isSaveFailed: boolean;
  readonly isSaved: boolean;
}
