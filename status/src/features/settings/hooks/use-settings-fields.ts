import { useState } from "react";

import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import type { SettingField } from "@/features/settings/types/setting-field";
import { getChangedSettings } from "@/features/settings/utils/setting-changes";
import { type SettingRow, makeSettingRows } from "@/features/settings/utils/setting-row";
import type { QuickSetupForm } from "@/types/quick-setup-form";

export interface SettingsFieldsView {
  readonly rows: readonly SettingRow[];
  readonly changedCount: number;
  readonly change: (name: string, value: string) => void;
  readonly reset: () => void;
  readonly canSave: boolean;
  readonly submit: () => void;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
  readonly quickSetupForm: QuickSetupForm;
}

export function useSettingsFields(fields: readonly SettingField[], values: Readonly<Record<string, string>>): SettingsFieldsView {
  const [edited, setEdited] = useState<Record<string, string>>({});
  const save = useChangeSettings();
  const changes = getChangedSettings(edited, values);
  const rows = makeSettingRows(fields, edited, values, changes);
  const changedCount = Object.keys(changes).length;
  const canSave = changedCount > 0 && !save.isPending && rows.every((row) => row.problem === null);

  function change(name: string, value: string) {
    setEdited({ ...edited, [name]: value });
  }

  function fill(filled: Readonly<Record<string, string>>) {
    setEdited({ ...edited, ...filled });
  }

  function reset() {
    setEdited({});
  }

  function submit() {
    // 저장 버튼이 막혀 있어도 입력 칸에서 Enter 를 누르면 폼이 제출된다
    if (canSave) {
      save.mutate(changes, { onSuccess: reset });
    }
  }

  return {
    rows: rows,
    changedCount: changedCount,
    change: change,
    reset: reset,
    canSave: canSave,
    submit: submit,
    isSaved: save.isSuccess,
    saveError: save.error,
    quickSetupForm: {
      savedValues: values,
      currentValues: { ...values, ...edited },
      fillFields: fill,
      isSaving: save.isPending,
      isSaveFailed: save.isError,
      isSaved: save.isSuccess,
    },
  };
}
