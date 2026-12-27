export interface QuickSetupForm {
  savedValues: Record<string, string>;
  currentValues: Record<string, string>;
  fillFields: (values: Record<string, string>) => void;
  isSaving: boolean;
  isSaveFailed: boolean;
  isSaved: boolean;
}
