import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";

import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import type { SettingField } from "@/features/settings/types/setting-field";
import { changedSettings } from "@/features/settings/utils/setting-changes";
import { type SettingRow, settingRowsOf } from "@/features/settings/utils/setting-row";
import type { QuickSetupForm } from "@/types/quick-setup-form";

export interface SettingsFieldsView {
  readonly rows: readonly SettingRow[];
  // 저장된 값과 달라진 칸의 수
  readonly changedCount: number;
  readonly change: (name: string, value: string) => void;
  readonly reset: () => void;
  readonly canSave: boolean;
  readonly submit: () => void;
  readonly isSaved: boolean;
  readonly saveError: Error | null;
  // 「빠른 설정」에 넘길 것
  readonly quickSetupForm: QuickSetupForm;
}

/** 설정 칸들을 고치고, 바뀐 항목만 한 커밋으로 저장합니다. */
export function useSettingsFields(fields: readonly SettingField[], values: Readonly<Record<string, string>>): SettingsFieldsView {
  const [edited, setEdited] = useState<Record<string, string>>({});
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const changes: Record<string, string> = changedSettings(edited, values);
  const rows: SettingRow[] = settingRowsOf(fields, edited, values, changes);
  const changedCount: number = Object.keys(changes).length;
  const canSave: boolean = changedCount > 0 && !save.isPending && rows.every((row: SettingRow): boolean => row.problem === null);

  function change(name: string, value: string): void {
    setEdited({ ...edited, [name]: value });
  }

  function fill(filled: Readonly<Record<string, string>>): void {
    setEdited({ ...edited, ...filled });
  }

  function reset(): void {
    setEdited({});
  }

  function submit(): void {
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
      saved: values,
      current: { ...values, ...edited },
      fill: fill,
      isSaving: save.isPending,
      isSaveFailed: save.isError,
      isSaved: save.isSuccess,
    },
  };
}
