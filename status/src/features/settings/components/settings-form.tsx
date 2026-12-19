import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";

import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";
import styles from "@styles/features/settings/components/settings-form.module.css";

interface SettingsFormProps {
  readonly title: string;
  readonly fields: readonly SettingField[];
}

function FieldInput(props: {
  field: SettingField;
  value: string;
  onChange: (value: string) => void;
}): JSX.Element {
  const { field, value, onChange } = props;
  if (field.kind === FieldKind.CHECKBOX) {
    return (
      <input
        type="checkbox"
        checked={value === (field.checkedValue ?? "")}
        onChange={(event): void => onChange(event.target.checked ? field.checkedValue ?? "" : field.uncheckedValue ?? "")}
      />
    );
  }
  if (field.kind === FieldKind.SELECT) {
    const options: readonly (readonly [string, string])[] = field.options ?? [];
    // 목록에 없는 값이 적혀 있으면 첫 항목으로 보이지 않게 그 값을 그대로 보여 준다
    const isKnown: boolean = options.some(([optionValue]: readonly [string, string]) => optionValue === value);
    return (
      <select className={styles.select} value={value} onChange={(event): void => onChange(event.target.value)}>
        {isKnown ? null : <option value={value}>{value} (파일에 적힌 값)</option>}
        {options.map(([optionValue, text]: readonly [string, string]) => (
          <option key={optionValue} value={optionValue}>{text}</option>
        ))}
      </select>
    );
  }
  if (field.kind === FieldKind.MULTILINE) {
    return <textarea rows={3} placeholder={field.placeholder} value={value} onChange={(event): void => onChange(event.target.value)} />;
  }
  // 예시가 숫자인 칸은 숫자만 적으니 칸을 짧게 둔다
  const isShort: boolean = /^\d+(\.\d+)?$/.test(field.placeholder ?? "");
  return (
    <input
      className={isShort ? styles.short : undefined}
      placeholder={field.placeholder}
      value={value}
      onChange={(event): void => onChange(event.target.value)}
    />
  );
}

/** 설정 파일의 몇 항목을 고치는 카드입니다. 바뀐 항목만 한 커밋으로 올립니다. */
export function SettingsForm({ title, fields }: SettingsFormProps): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  if (settingsQuery.isPending) {
    return <QueryLoading />;
  }
  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  return <LoadedSettingsForm title={title} fields={fields} values={settingsQuery.data.values} />;
}

function LoadedSettingsForm(
  { title, fields, values }: SettingsFormProps & { values: Readonly<Record<string, string>> },
): JSX.Element {
  const [edited, setEdited] = useState<Record<string, string>>({});
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const changes: Record<string, string> = Object.fromEntries(
    Object.entries(edited).filter(([name, value]: [string, string]) => value !== (values[name] ?? "")),
  );
  const hasChanges: boolean = Object.keys(changes).length > 0;
  const problems: Record<string, string> = Object.fromEntries(fields.flatMap((field: SettingField) => {
    const problem: string | null | undefined = field.name in changes ? field.check?.(changes[field.name]) : null;
    return problem === null || problem === undefined ? [] : [[field.name, problem]];
  }));
  const hasProblems: boolean = Object.keys(problems).length > 0;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (hasProblems) {
      return;
    }
    save.mutate(changes, { onSuccess: (): void => setEdited({}) });
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3 className={styles.title}>{title}</h3>
      {fields.map((field: SettingField) => (
        <label key={field.name} className={field.kind === FieldKind.CHECKBOX ? styles.checkRow : styles.row}>
          <span className={styles.label}>
            {field.label}
            <code className={styles.name}>{field.name}</code>
          </span>
          <FieldInput
            field={field}
            value={edited[field.name] ?? values[field.name] ?? ""}
            onChange={(value: string): void => setEdited({ ...edited, [field.name]: value })}
          />
          {field.help === undefined ? null : <span className={styles.help}>{field.help}</span>}
          {problems[field.name] === undefined ? null : <span className={styles.help} role="alert">{problems[field.name]}</span>}
        </label>
      ))}
      <div className={styles.actions}>
        <span className={save.isSuccess && !hasChanges ? `${styles.status} ${styles.statusOk}` : styles.status} role="status">
          {save.isSuccess && !hasChanges ? ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요." : null}
          {!save.isSuccess && !hasChanges ? "바뀐 것이 없어요." : null}
          {hasChanges ? `바뀐 항목 ${Object.keys(changes).length}개` : null}
        </span>
        <button type="button" disabled={!hasChanges} onClick={(): void => setEdited({})}>되돌리기</button>
        <button type="submit" data-variant="primary" disabled={!hasChanges || hasProblems || save.isPending}>저장</button>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
    </form>
  );
}
