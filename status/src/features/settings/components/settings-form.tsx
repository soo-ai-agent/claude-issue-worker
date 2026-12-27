// 설정 칸 묶음 하나와 「저장」 버튼. 설정 화면과 E2E 테스트 설정 화면이 함께 쓴다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { SettingFieldRow } from "@/features/settings/components/setting-field-row";
import type { SettingField } from "@/features/settings/types";
import { getChangedSettings } from "@/features/settings/utils/setting-changes";
import { makeSettingRows } from "@/features/settings/utils/setting-row";
import { QuickSetup } from "@/features/tests/components/quick-setup";
import { saveSettings, settingsFileOptions } from "@/lib/github/settings";
import styles from "./settings-form.module.css";

interface SettingsFormProps {
  title: string;
  description?: ReactNode;
  notice?: ReactNode;
  fields: SettingField[];
  hasQuickSetup?: boolean;
}

export function SettingsForm({
  title,
  description,
  notice,
  fields,
  hasQuickSetup = false,
}: SettingsFormProps) {
  const settingsQuery = useQuery(settingsFileOptions());
  return (
    <Section title={title} description={description}>
      {settingsQuery.isPending && <QueryLoading />}
      {settingsQuery.isLoadingError && <QueryErrorNotice error={settingsQuery.error} />}
      {settingsQuery.data !== undefined && (
        <SettingsFields
          title={title}
          notice={notice}
          fields={fields}
          hasQuickSetup={hasQuickSetup}
          savedValues={settingsQuery.data.values}
        />
      )}
    </Section>
  );
}

interface SettingsFieldsProps {
  title: string;
  notice: ReactNode;
  fields: SettingField[];
  hasQuickSetup: boolean;
  savedValues: Record<string, string>;
}

function SettingsFields({
  title,
  notice,
  fields,
  hasQuickSetup,
  savedValues,
}: SettingsFieldsProps) {
  const queryClient = useQueryClient();
  // 사람이 고친 칸의 값. 고치지 않은 칸은 들어 있지 않다
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: saveSettings,
    onSettled: () => queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey }),
  });

  const changedValues = getChangedSettings(editedValues, savedValues);
  const changedCount = Object.keys(changedValues).length;
  const rows = makeSettingRows(fields, editedValues, savedValues, changedValues);
  const hasProblem = rows.some((row) => row.problem !== null);
  const canSave = changedCount > 0 && !hasProblem && !save.isPending;

  function changeValue(name: string, value: string) {
    setEditedValues({ ...editedValues, [name]: value });
  }

  function reset() {
    setEditedValues({});
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // 저장 버튼이 막혀 있어도 입력 칸에서 Enter 를 누르면 폼이 제출된다
    if (canSave) {
      save.mutate(changedValues, { onSuccess: reset });
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-label={title}>
      {notice}
      {hasQuickSetup && (
        <QuickSetup
          form={{
            savedValues,
            currentValues: { ...savedValues, ...editedValues },
            fillFields: (values) => setEditedValues({ ...editedValues, ...values }),
            isSaving: save.isPending,
            isSaveFailed: save.isError,
            isSaved: save.isSuccess,
          }}
        />
      )}
      {rows.map((row) => (
        <SettingFieldRow key={row.field.name} row={row} onChange={changeValue} />
      ))}
      <div className={styles.actions}>
        <span
          className={styles.status}
          data-saved={save.isSuccess && changedCount === 0}
          role="status"
        >
          {makeStatusText(changedCount, save.isSuccess)}
        </span>
        <Button disabled={changedCount === 0} onClick={reset}>
          되돌리기
        </Button>
        <Button type="submit" data-variant="primary" disabled={!canSave}>
          저장
        </Button>
      </div>
      {save.isError && <QueryErrorNotice error={save.error} />}
    </form>
  );
}

function makeStatusText(changedCount: number, isSaved: boolean): string {
  if (changedCount > 0) {
    return `바뀐 항목 ${changedCount}개 · 저장해야 적용돼요`;
  }
  if (isSaved) {
    return ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요.";
  }
  return "바뀐 것이 없어요.";
}
