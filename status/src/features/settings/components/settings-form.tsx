import { useMutation, useQueryClient, type QueryClient, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { LeaveConfirm } from "@/components/ui/leave-confirm";
import { Section } from "@/components/ui/section";
import { SettingFieldRow } from "@/features/settings/components/setting-field-row";
import type { SettingField } from "@/features/settings/types/setting-field";
import { getChangedSettings, makeSettingRows, type SettingRow } from "@/features/settings/utils/setting-row";
import { QuickSetup } from "@/features/tests/components/quick-setup";
import { saveSettings, settingsFileOptions, type SettingsFile } from "@/lib/github/settings";
import styles from "./settings-form.module.css";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";

export interface SettingGroup {
  title: string;
  description?: ReactNode;
  notice?: ReactNode;
  fields: SettingField[];
}

interface SettingsFormProps extends SettingGroup {
  hasQuickSetup?: boolean;
}

export function SettingsForm({ title, description, notice, fields, hasQuickSetup = false }: SettingsFormProps): JSX.Element {
  const group = { title, description, notice, fields };
  return <SettingsGroupsForm groups={[group]} hasQuickSetup={hasQuickSetup} />;
}

interface SettingsGroupsFormProps {
  groups: SettingGroup[];
  hasQuickSetup?: boolean;
}

// 묶음마다 폼을 따로 두면 한 묶음만 저장되고 나머지는 남는다
export function SettingsGroupsForm({ groups, hasQuickSetup = false }: SettingsGroupsFormProps): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  if (settingsQuery.isPending) {
    return <QueryLoading />;
  }
  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  return <SettingsFields groups={groups} hasQuickSetup={hasQuickSetup} savedValues={settingsQuery.data.values} />;
}

interface SettingsFieldsProps {
  groups: SettingGroup[];
  hasQuickSetup: boolean;
  savedValues: Record<string, string>;
}

function SettingsFields({ groups, hasQuickSetup, savedValues }: SettingsFieldsProps): JSX.Element {
  const queryClient: QueryClient = useQueryClient();
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const save: UseMutationResult<void, Error, Record<string, string>> = useMutation({
    mutationFn: saveSettings,
    onSettled: (): Promise<void> => queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey }),
  });

  const changedValues = getChangedSettings(editedValues, savedValues);
  const changedCount: number = Object.keys(changedValues).length;
  const fields: SettingField[] = groups.flatMap((group: SettingGroup): SettingField[] => group.fields);
  const rows: SettingRow[] = makeSettingRows(fields, editedValues, savedValues, changedValues);
  const hasProblem: boolean = rows.some((row: SettingRow): boolean => row.problem !== null);
  const canSave: boolean = changedCount > 0 && !hasProblem && !save.isPending;
  const formLabel: string = groups.map((group: SettingGroup): string => group.title).join(", ");
  const isOneGroup: boolean = groups.length === 1;

  function changeValue(name: string, value: string): void {
    setEditedValues({ ...editedValues, [name]: value });
  }

  function reset(): void {
    setEditedValues({});
  }

  // 저장하는 사이에 고친 값은 남긴다
  function clearSavedValues(): void {
    const newSavedValues = { ...savedValues, ...changedValues };
    setEditedValues((now: Record<string, string>) => getChangedSettings(now, newSavedValues));
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (canSave) {
      save.mutate(changedValues, { onSuccess: clearSavedValues });
    }
  }

  const saveRow: JSX.Element = (
    <>
      <div className={styles.actions}>
        <span className={styles.status} data-saved={save.isSuccess && changedCount === 0} role="status">
          {makeStatusText(changedCount, save.isSuccess)}
        </span>
        <Button disabled={changedCount === 0} onClick={reset}>
          되돌리기
        </Button>
        <Button type="submit" data-variant="primary" disabled={!canSave}>
          저장
        </Button>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : <></>}
    </>
  );

  return (
    <form onSubmit={submit} aria-label={formLabel}>
      {groups.map((group: SettingGroup, index: number): JSX.Element => {
        const groupRows: SettingRow[] = rows.filter((row: SettingRow): boolean => group.fields.includes(row.field));
        return (
          <Section key={group.title} title={group.title} description={group.description}>
            <div className={styles.fields}>
              {group.notice}
              {index === 0 && hasQuickSetup ? (
                <QuickSetup
                  form={{
                    savedValues,
                    currentValues: { ...savedValues, ...editedValues },
                    fillFields: (values: Record<string, string>): void => setEditedValues({ ...editedValues, ...values }),
                    isSaving: save.isPending,
                    isSaveFailed: save.isError,
                    isSaved: save.isSuccess,
                  }}
                />
              ) : (
                <></>
              )}
              {groupRows.map(
                (row: SettingRow): JSX.Element => (
                  <SettingFieldRow key={row.field.name} row={row} onChange={changeValue} />
                ),
              )}
              {isOneGroup && saveRow}
            </div>
          </Section>
        );
      })}
      {!isOneGroup ? <div className={styles.footer}>{saveRow}</div> : <></>}
      <LeaveConfirm unsavedCount={changedCount} />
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
