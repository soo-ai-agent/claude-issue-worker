import type { FormEvent, JSX, ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { SettingFieldRow } from "@/features/settings/components/setting-field-row";
import { type SettingsFieldsView, useSettingsFields } from "@/features/settings/hooks/use-settings-fields";
import type { SettingField } from "@/features/settings/types/setting-field";
import type { SettingRow } from "@/features/settings/utils/setting-row";
import type { QuickSetupForm } from "@/types/quick-setup-form";
import styles from "./settings-form.module.css";

function statusText(changedCount: number, isSaved: boolean): string {
  if (changedCount > 0) {
    return `바뀐 항목 ${changedCount}개 · 저장해야 적용돼요`;
  }
  return isSaved ? ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요." : "바뀐 것이 없어요.";
}

interface SettingsFieldsProps {
  // 폼의 이름. 화면 낭독기가 읽는다
  readonly title: string;
  readonly notice?: ReactNode;
  readonly fields: readonly SettingField[];
  readonly quickSetup?: (form: QuickSetupForm) => ReactNode;
  // 설정 파일에 저장된 값
  readonly values: Readonly<Record<string, string>>;
}

/** 설정 칸들과 저장 줄입니다. 바뀐 항목만 한 커밋으로 올립니다. */
export function SettingsFields({ title, notice, fields, quickSetup, values }: SettingsFieldsProps): JSX.Element {
  const form: SettingsFieldsView = useSettingsFields(fields, values);
  const hasChanges: boolean = form.changedCount > 0;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    form.submit();
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-label={title}>
      {notice}
      {quickSetup?.(form.quickSetupForm)}
      {form.rows.map((row: SettingRow): JSX.Element => <SettingFieldRow key={row.field.name} row={row} onChange={form.change} />)}
      <div className={styles.actions}>
        <span className={styles.status} data-saved={form.isSaved && !hasChanges} role="status">{statusText(form.changedCount, form.isSaved)}</span>
        <Button disabled={!hasChanges} onClick={form.reset}>되돌리기</Button>
        <Button type="submit" data-variant="primary" disabled={!form.canSave}>저장</Button>
      </div>
      {form.saveError === null ? null : <QueryErrorNotice error={form.saveError} />}
    </form>
  );
}
