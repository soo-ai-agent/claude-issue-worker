// 설정 칸 묶음과 「저장」 버튼. 한 화면에 묶음이 여럿이어도 폼과 「저장」은 하나다.
// 설정 화면과 E2E 테스트 설정 화면이 함께 쓴다
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent, type ReactNode, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { LeaveConfirm } from "@/components/ui/leave-confirm";
import { Section } from "@/components/ui/section";
import { SettingFieldRow } from "@/features/settings/components/setting-field-row";
import type { SettingField } from "@/features/settings/types";
import { getChangedSettings } from "@/features/settings/utils/setting-changes";
import { makeSettingRows } from "@/features/settings/utils/setting-row";
import { QuickSetup } from "@/features/tests/components/quick-setup";
import { saveSettings, settingsFileOptions } from "@/lib/github/settings";
import styles from "./settings-form.module.css";

// 제목 아래에 칸을 모은 묶음 하나
interface SettingGroup {
  title: string;
  description?: ReactNode;
  notice?: ReactNode;
  fields: SettingField[];
}

interface SettingsFormProps extends SettingGroup {
  hasQuickSetup?: boolean;
}

// 묶음이 하나인 화면의 폼
export function SettingsForm({
  title,
  description,
  notice,
  fields,
  hasQuickSetup = false,
}: SettingsFormProps) {
  const group = { title, description, notice, fields };
  return <SettingsGroupsForm groups={[group]} hasQuickSetup={hasQuickSetup} />;
}

interface SettingsGroupsFormProps {
  groups: SettingGroup[];
  hasQuickSetup?: boolean;
}

// 묶음이 여럿인 화면의 폼. 묶음마다 폼을 따로 두면 한 묶음만 저장되고 나머지는 남는다
export function SettingsGroupsForm({ groups, hasQuickSetup = false }: SettingsGroupsFormProps) {
  const settingsQuery = useQuery(settingsFileOptions());
  if (settingsQuery.isPending) {
    return <QueryLoading />;
  }
  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  return (
    <SettingsFields
      groups={groups}
      hasQuickSetup={hasQuickSetup}
      savedValues={settingsQuery.data.values}
    />
  );
}

interface SettingsFieldsProps {
  groups: SettingGroup[];
  hasQuickSetup: boolean;
  savedValues: Record<string, string>;
}

function SettingsFields({ groups, hasQuickSetup, savedValues }: SettingsFieldsProps) {
  const queryClient = useQueryClient();
  // 사람이 고친 칸의 값. 고치지 않은 칸은 들어 있지 않다
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const save = useMutation({
    mutationFn: saveSettings,
    onSettled: () => queryClient.invalidateQueries({ queryKey: settingsFileOptions().queryKey }),
  });

  const changedValues = getChangedSettings(editedValues, savedValues);
  const changedCount = Object.keys(changedValues).length;
  const fields = groups.flatMap((group) => group.fields);
  const rows = makeSettingRows(fields, editedValues, savedValues, changedValues);
  const hasProblem = rows.some((row) => row.problem !== null);
  const canSave = changedCount > 0 && !hasProblem && !save.isPending;
  const formLabel = groups.map((group) => group.title).join(", ");
  // 묶음이 하나면 저장 줄을 그 카드 안에, 여럿이면 카드들 아래에 둔다
  const isOneGroup = groups.length === 1;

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

  const saveRow = (
    <>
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
    </>
  );

  return (
    <form onSubmit={submit} aria-label={formLabel}>
      {groups.map((group, index) => {
        const groupRows = rows.filter((row) => group.fields.includes(row.field));
        return (
          <Section key={group.title} title={group.title} description={group.description}>
            <div className={styles.fields}>
              {group.notice}
              {index === 0 && hasQuickSetup && (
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
              {groupRows.map((row) => (
                <SettingFieldRow key={row.field.name} row={row} onChange={changeValue} />
              ))}
              {isOneGroup && saveRow}
            </div>
          </Section>
        );
      })}
      {!isOneGroup && <div className={styles.footer}>{saveRow}</div>}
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
