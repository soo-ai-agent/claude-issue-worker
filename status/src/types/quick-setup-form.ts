export interface QuickSetupForm {
  readonly savedValues: Readonly<Record<string, string>>;
  readonly currentValues: Readonly<Record<string, string>>;
  readonly fillFields: (values: Readonly<Record<string, string>>) => void;
  readonly isSaving: boolean;
  readonly isSaveFailed: boolean;
  readonly isSaved: boolean;
}
