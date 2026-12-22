import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, type ReactNode, useId, useState } from "react";

import type { SettingsFile } from "@/api/settings";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";
import styles from "@styles/features/settings/components/settings-form.module.css";

/** 「빠른 설정」이 폼에서 받는 것입니다. */
export interface QuickSetupForm {
  // 설정 파일에 저장된 값
  readonly saved: Readonly<Record<string, string>>;
  // 지금 칸에 보이는 값(저장된 값에 고친 것을 덮은 것)
  readonly current: Readonly<Record<string, string>>;
  // 칸들을 채운다. 저장은 사람이 누른다
  readonly fill: (values: Readonly<Record<string, string>>) => void;
  readonly isSaving: boolean;
  readonly isSaveFailed: boolean;
  // 이 화면에서 저장을 마친 적이 있는지
  readonly isSaved: boolean;
}

interface SettingsFormProps {
  readonly title: string;
  // 카드 제목 아래 한두 문장. 이 묶음이 무엇을 정하는지 적는다
  readonly description?: ReactNode;
  // 칸들 위에 둘 안내. 고를 것이 없을 때 까닭을 알리는 데 쓴다
  readonly notice?: ReactNode;
  readonly fields: readonly SettingField[];
  // 칸들 위에 둘 「빠른 설정」. 폼 안에 그려서 그 안의 submit 버튼이 폼의 저장을 그대로 탄다
  readonly quickSetup?: (form: QuickSetupForm) => ReactNode;
}

// 기본값이 있는 칸은 「기본 값」을 흐리게 보여 줘 적힌 값처럼 보이지 않게 한다. 「예: …」는 기본값이 없는 칸에만 쓴다
function placeholderOf(field: SettingField): string | undefined {
  return field.placeholder ?? (field.defaultValue === undefined ? undefined : `기본 ${field.defaultValue}`);
}

function FieldInput(props: {
  field: SettingField;
  id: string;
  value: string;
  describedBy: string | undefined;
  onChange: (value: string) => void;
}): JSX.Element {
  const { field, id, value, describedBy, onChange } = props;
  if (field.kind === FieldKind.CHECKBOX) {
    return (
      <input
        type="checkbox"
        id={id}
        aria-describedby={describedBy}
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
      <select
        className={styles.select}
        id={id}
        aria-describedby={describedBy}
        disabled={field.disabled}
        value={value}
        onChange={(event): void => onChange(event.target.value)}
      >
        {isKnown ? null : <option value={value}>{value} (파일에 적힌 값)</option>}
        {options.map(([optionValue, text]: readonly [string, string]) => (
          <option key={optionValue} value={optionValue}>{text}</option>
        ))}
      </select>
    );
  }
  if (field.kind === FieldKind.MULTILINE) {
    return (
      <textarea
        rows={3}
        id={id}
        aria-describedby={describedBy}
        placeholder={placeholderOf(field)}
        value={value}
        onChange={(event): void => onChange(event.target.value)}
      />
    );
  }
  if (field.kind === FieldKind.NUMBER) {
    // 숫자만 적으니 칸을 짧게 두고 단위를 뒤에 붙인다. 빈 칸에는 기본값을 흐리게 보여 준다
    return (
      <span className={styles.numberRow}>
        <input
          className={styles.short}
          inputMode="decimal"
          id={id}
          aria-describedby={describedBy}
          placeholder={placeholderOf(field)}
          value={value}
          onChange={(event): void => onChange(event.target.value)}
        />
        {field.unit === undefined ? null : <span className={styles.unit}>{field.unit}</span>}
      </span>
    );
  }
  return (
    <input
      id={id}
      aria-describedby={describedBy}
      placeholder={placeholderOf(field)}
      value={value}
      onChange={(event): void => onChange(event.target.value)}
    />
  );
}

/** 칸 아래 도움말, 기본값, 고칠 말입니다. 입력 칸이 aria-describedby 로 이어 읽어요. */
function FieldNotes({ field, id, problem }: { field: SettingField; id: string; problem: string | undefined }): JSX.Element | null {
  const hasDefault: boolean = field.defaultValue !== undefined;
  if (field.help === undefined && !hasDefault && problem === undefined) {
    return null;
  }
  return (
    <span id={id} className={styles.notes}>
      {field.help === undefined ? null : <span className={styles.help}>{field.help}</span>}
      {hasDefault
        ? (
          <span className={styles.default}>
            기본값 <strong>{field.defaultValue}{field.unit ?? ""}</strong>
            {field.kind === FieldKind.CHECKBOX ? null : " · 비워 두면 이 값으로 돌아요"}
          </span>
        )
        : null}
      {problem === undefined ? null : <span className={styles.problem} role="alert">{problem}</span>}
    </span>
  );
}

/** 설정 파일의 몇 항목을 고치는 구획(Section 카드)입니다. 바뀐 항목만 한 커밋으로 올립니다. */
export function SettingsForm({ title, description, notice, fields, quickSetup }: SettingsFormProps): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  return (
    <Section title={title} description={description}>
      {settingsQuery.isPending ? <QueryLoading /> : null}
      {settingsQuery.isLoadingError ? <QueryErrorNotice error={settingsQuery.error} /> : null}
      {settingsQuery.isSuccess
        ? <LoadedSettingsForm title={title} notice={notice} fields={fields} quickSetup={quickSetup} values={settingsQuery.data.values} />
        : null}
    </Section>
  );
}

function LoadedSettingsForm(
  { title, notice, fields, quickSetup, values }: Omit<SettingsFormProps, "description"> & { values: Readonly<Record<string, string>> },
): JSX.Element {
  const formId: string = useId();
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
    if (!hasChanges || hasProblems || save.isPending) {
      return;
    }
    save.mutate(changes, { onSuccess: (): void => setEdited({}) });
  }

  return (
    <form className={styles.form} onSubmit={submit} aria-label={title}>
      {notice}
      {quickSetup?.({
        saved: values,
        current: { ...values, ...edited },
        fill: (filled: Readonly<Record<string, string>>): void => setEdited({ ...edited, ...filled }),
        isSaving: save.isPending,
        isSaveFailed: save.isError,
        isSaved: save.isSuccess,
      })}
      {fields.map((field: SettingField) => {
        const inputId: string = `${formId}-${field.name}`;
        const notesId: string = `${inputId}-notes`;
        const hasNotes: boolean = field.help !== undefined || field.defaultValue !== undefined || problems[field.name] !== undefined;
        const isCheckbox: boolean = field.kind === FieldKind.CHECKBOX;
        const input: JSX.Element = (
          <FieldInput
            field={field}
            id={inputId}
            value={edited[field.name] ?? values[field.name] ?? ""}
            describedBy={hasNotes ? notesId : undefined}
            onChange={(value: string): void => setEdited({ ...edited, [field.name]: value })}
          />
        );
        // 저장된 값이나 고친 것이 있으면 펼친다. 지금 값만 보면 쓰다가 다 지우는 순간 접혀 버린다
        const isOpen: boolean = (values[field.name] ?? "") !== "" || field.name in edited;
        const row: JSX.Element = (
          <div key={field.name} className={isCheckbox ? styles.checkRow : styles.row}>
            <div className={styles.labelRow}>
              <label className={styles.label} htmlFor={isCheckbox ? undefined : inputId}>
                {/* 켜고 끄는 칸은 상자를 글 앞에 둬 이름과 바로 이어 읽히게 한다 */}
                {isCheckbox ? input : null}
                {field.label}
              </label>
              <code className={styles.name} title="설정 파일 .github/claude.yml 에 적히는 이름이에요">{field.name}</code>
            </div>
            {isCheckbox ? null : <div className={styles.control}>{input}</div>}
            <FieldNotes field={field} id={notesId} problem={problems[field.name]} />
          </div>
        );
        return field.fold === undefined
          ? row
          : <details key={field.name} className={styles.fold} open={isOpen}><summary>{field.fold}</summary>{row}</details>;
      })}
      <div className={styles.actions}>
        <span className={save.isSuccess && !hasChanges ? `${styles.status} ${styles.statusOk}` : styles.status} role="status">
          {save.isSuccess && !hasChanges ? ".github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요." : null}
          {!save.isSuccess && !hasChanges ? "바뀐 것이 없어요." : null}
          {hasChanges ? `바뀐 항목 ${Object.keys(changes).length}개 · 저장해야 적용돼요` : null}
        </span>
        <button type="button" disabled={!hasChanges} onClick={(): void => setEdited({})}>되돌리기</button>
        <button type="submit" data-variant="primary" disabled={!hasChanges || hasProblems || save.isPending}>저장</button>
      </div>
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
    </form>
  );
}
