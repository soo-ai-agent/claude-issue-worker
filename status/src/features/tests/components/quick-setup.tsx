import { type JSX, type RefObject, useEffect, useId, useRef, useState } from "react";

import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { type QuickSetupView, useQuickSetup } from "@/features/tests/hooks/use-quick-setup";
import { getChangedValues, isSameOption, getSettingHint } from "@/features/tests/utils/quick-setup";
import { type SetupAdvice, type SetupOption, TESTER_SETTING_ROWS, type TesterValues, makeSetupAdvice, isSameSetting } from "@/features/tests/utils/tester-setup";
import { isTesterWorking } from "@/features/tests/utils/tester-status";
import type { QuickSetupForm } from "@/types/quick-setup-form";
import styles from "./quick-setup.module.css";

type SettingRow = readonly [keyof TesterValues, string, boolean];

const SHOWN_MATCHES: number = 3;

export function QuickSetup({ form }: { readonly form: QuickSetupForm }): JSX.Element {
  const titleId: string = useId();
  const setup: QuickSetupView = useQuickSetup();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const statusRef: RefObject<HTMLParagraphElement | null> = useRef<HTMLParagraphElement>(null);
  const advice: SetupAdvice = setup.status === "pending" ? makeSetupAdvice(null) : setup.advice;
  const options: readonly SetupOption[] = advice.options;
  const preset: SetupOption | undefined = advice.project === null
    ? undefined
    : options.find((option: SetupOption): boolean => isSameOption(option, form.savedValues)) ?? options[0];
  const picked: SetupOption | undefined = options.find((option: SetupOption): boolean => option.id === pickedId) ?? preset;
  const isDone: boolean = picked !== undefined && isSameOption(picked, form.savedValues);
  const isFilled: boolean = picked !== undefined && !isDone && isSameOption(picked, form.currentValues);
  const isWorking: boolean = isTesterWorking(form.savedValues);

  // 저장 버튼이 사라지면 포커스가 갈 곳을 잃어 결과 문장으로 옮긴다
  useEffect((): void => {
    if (form.isSaved && isDone && document.activeElement === document.body) {
      statusRef.current?.focus();
    }
  }, [form.isSaved, isDone]);

  function fill(): void {
    if (picked !== undefined) {
      form.fillFields(getChangedValues(picked, form.savedValues));
    }
  }

  if (setup.status === "pending") {
    return (
      <section className={`${styles.quick} ${styles.loading}`} aria-labelledby={titleId}>
        <h4 id={titleId} className={styles.title}>빠른 설정</h4>
        <QueryLoading label="어떤 프로젝트인지 저장소를 살펴보는 중이에요…" />
      </section>
    );
  }

  let status: string = isWorking
    ? "지금 설정으로도 테스터가 돌아요. 추천 값으로 바꾸고 싶을 때만 눌러요."
    : "채운 다음 저장해야 적용돼요.";
  if (isFilled) {
    status = "아직 저장하지 않았어요. 「채운 값 저장」을 눌러야 적용돼요.";
    if (form.isSaveFailed) {
      status = "저장하지 못했어요. 까닭은 아래 알림에 있어요.";
    }
    if (form.isSaving) {
      status = "저장하는 중이에요…";
    }
  }
  if (isDone) {
    status = "이미 추천대로 설정돼 있어요.";
  }
  if (picked === undefined) {
    status = "";
  }

  return (
    <section className={styles.quick} aria-labelledby={titleId}>
      <h4 id={titleId} className={styles.title}>빠른 설정</h4>
      {advice.project !== null
        ? (
          <p className={styles.lead}>
            이 저장소는 <strong>{advice.project} 프로젝트</strong>로 보여요.{" "}
            {advice.evidence.length > 0
              ? <span className={styles.evidence}>찾은 파일: <span className="data">{advice.evidence.join(", ")}</span></span>
              : null}
          </p>
        )
        : (
          <p className={styles.lead}>
            {setup.isReadFailed
              ? "저장소를 읽지 못했어요. 잠시 뒤 새로 고쳐 주세요. 급하면 아래에서 직접 골라도 돼요."
              : "어떤 프로젝트인지 알아내지 못했어요. 아래에서 이 저장소와 가장 가까운 것을 골라 주세요."}
          </p>
        )}
      {advice.notes.map((note: string): JSX.Element => <p key={note} className={styles.note}>{note}</p>)}
      {options.length > 1
        ? (
          <fieldset className={styles.choices}>
            <legend>어떤 테스트로 확인할까요?</legend>
            {options.map((option: SetupOption): JSX.Element => (
              <label key={option.id}>
                <input
                  type="radio"
                  name={titleId}
                  checked={picked?.id === option.id}
                  onChange={(): void => setPickedId(option.id)}
                />
                {option.label}
              </label>
            ))}
            {advice.project === null
              ? <p className={styles.note}>잘 모르겠으면 이 저장소를 만든 사람에게 무엇으로 만들었는지 물어보세요.</p>
              : null}
          </fieldset>
        )
        : null}
      {picked !== undefined && !isDone
        ? (
          <dl className={styles.values}>
            {TESTER_SETTING_ROWS.map(([name, label]: SettingRow): JSX.Element | null => {
              const next: string | undefined = picked.values[name];
              const now: string = form.savedValues[name] ?? "";
              if (next === undefined) {
                return null;
              }
              return (
                <div key={name}>
                  <dt>{label}</dt>
                  <dd>
                    <code>{next}</code>
                    <span className={styles.hint}>{getSettingHint(picked, name)}</span>
                    {name === "CLAUDE_TEST_PATHS"
                      ? (
                        <span className={styles.hint}>
                          {advice.matchedFiles.length === 0 ? "지금은 여기에 맞는 파일이 없어요" : `지금 여기에 맞는 파일 ${advice.matchedFiles.length}개: `}
                          <span className="data">{advice.matchedFiles.slice(0, SHOWN_MATCHES).join(", ")}</span>
                          {advice.matchedFiles.length > SHOWN_MATCHES ? " …" : null}
                        </span>
                      )
                      : null}
                    {now !== "" && !isSameSetting(name, next, now)
                      ? <span className={styles.change}>지금 값 <code className="data">{now}</code> 에서 바뀌어요</span>
                      : null}
                    {now !== "" && isSameSetting(name, next, now) ? <span className={styles.hint}>지금 값과 같아요</span> : null}
                  </dd>
                </div>
              );
            })}
          </dl>
        )
        : null}
      {picked?.caution !== undefined && !isDone ? <p className={styles.caution}>{picked.caution}</p> : null}
      <div className={styles.actions}>
        {isFilled
          ? <Button key="save" type="submit" data-variant="primary" aria-disabled={form.isSaving} autoFocus>채운 값 저장</Button>
          : null}
        {picked !== undefined && !isDone && !isFilled
          ? (
            <Button key="fill" data-variant={isWorking ? undefined : "primary"} onClick={fill}>
              이대로 채우기
            </Button>
          )
          : null}
        <p ref={statusRef} tabIndex={-1} aria-live="polite" className={isDone ? styles.same : isFilled ? styles.unsaved : undefined}>{status}</p>
      </div>
    </section>
  );
}
