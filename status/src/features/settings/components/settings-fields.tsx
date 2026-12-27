import type { FormEvent, ReactNode } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { SettingFieldRow } from "@/features/settings/components/setting-field-row";
import { useSettingsFields } from "@/features/settings/hooks/use-settings-fields";
import type { SettingField } from "@/features/settings/types/setting-field";
import type { QuickSetupForm } from "@/types/quick-setup-form";
import styles from "./settings-form.module.css";

function makeStatusText(changedCount: number, isSaved: boolean): string {
  if (changedCount > 0) {
    return `바뀐 항목 ${changedCount}개 · 저장해야 적용돼요`;
  }
  return isSaved
    ? ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요."
    : "바뀐 것이 없어요.";
}

interface SettingsFieldsProps {
  title: string;
  notice?: ReactNode;
  fields: SettingField[];
  quickSetup?: (form: QuickSetupForm) => ReactNode;
  values: Record<string, string>;
}

export function SettingsFields({ title, notice, fields, quickSetup, values }: SettingsFieldsProps) {
  const form = useSettingsFields(fields, values);
  const hasChanges = form.changedCount > 0;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    form.submit();
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-label={title}>
      {notice}
      {quickSetup?.(form.quickSetupForm)}
      {form.rows.map((row) => (
        <SettingFieldRow key={row.field.name} row={row} onChange={form.change} />
      ))}
      <div className={styles.actions}>
        <span className={styles.status} data-saved={form.isSaved && !hasChanges} role="status">
          {makeStatusText(form.changedCount, form.isSaved)}
        </span>
        <Button disabled={!hasChanges} onClick={form.reset}>
          되돌리기
        </Button>
        <Button type="submit" data-variant="primary" disabled={!form.canSave}>
          저장
        </Button>
      </div>
      {form.saveError === null ? null : <QueryErrorNotice error={form.saveError} />}
    </form>
  );
}
