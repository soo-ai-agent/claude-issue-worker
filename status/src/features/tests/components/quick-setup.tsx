import type { RepoSurvey } from "@/types/shared";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type JSX, type RefObject } from "react";

import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { QuickSetupValues } from "@/features/tests/components/quick-setup-values";
import type { SetupOption } from "@/features/tests/utils/setup-options";
import { isSameSetting, isTesterWorking, TESTER_SETTINGS } from "@/features/tests/utils/tester-settings";
import { makeSetupAdvice, type SetupAdvice } from "@/features/tests/utils/tester-setup";
import { repoSurveyOptions } from "@/lib/github/tests";
import styles from "./quick-setup.module.css";

interface QuickSetupForm {
  savedValues: Record<string, string>;
  currentValues: Record<string, string>;
  fillFields: (values: Record<string, string>) => void;
  isSaving: boolean;
  isSaveFailed: boolean;
  isSaved: boolean;
}

export function QuickSetup({ form }: { form: QuickSetupForm }): JSX.Element {
  const titleId: string = useId();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useQuery(repoSurveyOptions());
  if (surveyQuery.isPending) {
    return (
      <section className={`${styles.quick} ${styles.loading}`} aria-labelledby={titleId}>
        <h4 id={titleId} className={styles.title}>
          빠른 설정
        </h4>
        <QueryLoading label="어떤 프로젝트인지 저장소를 살펴보는 중이에요…" />
      </section>
    );
  }
  return (
    <section className={styles.quick} aria-labelledby={titleId}>
      <h4 id={titleId} className={styles.title}>
        빠른 설정
      </h4>
      <Advice advice={makeSetupAdvice(surveyQuery.data ?? null)} isReadFailed={surveyQuery.isError} form={form} groupName={titleId} />
    </section>
  );
}

interface AdviceProps {
  advice: SetupAdvice;
  isReadFailed: boolean;
  form: QuickSetupForm;
  groupName: string;
}

function Advice({ advice, isReadFailed, form, groupName }: AdviceProps): JSX.Element {
  const statusRef: RefObject<HTMLParagraphElement | null> = useRef<HTMLParagraphElement>(null);
  const isSaveFocusedRef: RefObject<boolean> = useRef<boolean>(false);
  const [pickedId, setPickedId] = useState<string>("");
  const picked: SetupOption | undefined = advice.options.find((option: SetupOption): boolean => option.id === pickedId) ?? findDefaultOption(advice, form.savedValues);

  const isDone: boolean = picked !== undefined && isSameOption(picked, form.savedValues);
  const isFilled: boolean = picked !== undefined && !isDone && isSameOption(picked, form.currentValues);
  const canFill: boolean = picked !== undefined && !isDone && !isFilled;

  // 포커스를 쥔 채 사라진 버튼은 blur 를 내지 않아, 표시가 남아 있으면 포커스가 갈 곳을 잃은 것이다
  useEffect((): void => {
    if (form.isSaved && isDone && isSaveFocusedRef.current) {
      isSaveFocusedRef.current = false;
      statusRef.current?.focus();
    }
  }, [form.isSaved, isDone]);

  function getStatusText(): string {
    if (picked === undefined) {
      return "";
    }
    if (isDone) {
      return "이미 추천대로 설정돼 있어요.";
    }
    if (canFill && isTesterWorking(form.savedValues)) {
      return "지금 설정으로도 테스터가 돌아요. 추천 값으로 바꾸고 싶을 때만 눌러요.";
    }
    if (canFill) {
      return "채운 다음 저장해야 적용돼요.";
    }
    if (form.isSaving) {
      return "저장하는 중이에요…";
    }
    if (form.isSaveFailed) {
      return "저장하지 못했어요. 까닭은 아래 알림에 있어요.";
    }
    return "아직 저장하지 않았어요. 「채운 값 저장」을 눌러야 적용돼요.";
  }

  function getStatusClass(): string | undefined {
    if (isDone) {
      return styles.same;
    }
    return isFilled ? styles.unsaved : undefined;
  }

  return (
    <>
      <ProjectNote advice={advice} isReadFailed={isReadFailed} />
      {advice.notes.map(
        (note: string): JSX.Element => (
          <p key={note} className={styles.note}>
            {note}
          </p>
        ),
      )}
      {advice.options.length > 1 ? <Choices groupName={groupName} advice={advice} pickedId={picked?.id ?? ""} onPick={setPickedId} /> : <></>}
      {picked !== undefined && !isDone ? (
        <>
          <QuickSetupValues option={picked} matchedFiles={advice.matchedFiles} savedValues={form.savedValues} />
          {picked.caution !== "" ? <p className={styles.caution}>{picked.caution}</p> : <></>}
        </>
      ) : (
        <></>
      )}
      <div className={styles.actions}>
        {isFilled ? (
          <Button
            key="save"
            type="submit"
            data-variant="primary"
            aria-disabled={form.isSaving}
            autoFocus
            onFocus={(): void => {
              isSaveFocusedRef.current = true;
            }}
            onBlur={(): void => {
              isSaveFocusedRef.current = false;
            }}
          >
            채운 값 저장
          </Button>
        ) : (
          <></>
        )}
        {canFill && picked !== undefined ? (
          <Button key="fill" data-variant={isTesterWorking(form.savedValues) ? undefined : "primary"} onClick={(): void => form.fillFields(getChangedValues(picked, form.savedValues))}>
            이대로 채우기
          </Button>
        ) : (
          <></>
        )}
        <p ref={statusRef} tabIndex={-1} aria-live="polite" className={getStatusClass()}>
          {getStatusText()}
        </p>
      </div>
    </>
  );
}

function ProjectNote({ advice, isReadFailed }: { advice: SetupAdvice; isReadFailed: boolean }): JSX.Element {
  if (advice.project !== "") {
    return (
      <p className={styles.lead}>
        이 저장소는 <strong>{advice.project} 프로젝트</strong>로 보여요.{" "}
        {advice.evidence.length > 0 ? (
          <span className={styles.evidence}>
            찾은 파일: <span className="data">{advice.evidence.join(", ")}</span>
          </span>
        ) : (
          <></>
        )}
      </p>
    );
  }
  return (
    <p className={styles.lead}>
      {isReadFailed ? "저장소를 읽지 못했어요. 잠시 뒤 새로 고쳐 주세요. 급하면 아래에서 직접 골라도 돼요." : "어떤 프로젝트인지 알아내지 못했어요. 아래에서 이 저장소와 가장 가까운 것을 골라 주세요."}
    </p>
  );
}

interface ChoicesProps {
  groupName: string;
  advice: SetupAdvice;
  pickedId: string;
  onPick: (id: string) => void;
}

function Choices({ groupName, advice, pickedId, onPick }: ChoicesProps): JSX.Element {
  return (
    <fieldset className={styles.choices}>
      <legend>어떤 테스트로 확인할까요?</legend>
      {advice.options.map(
        (option: SetupOption): JSX.Element => (
          <label key={option.id}>
            <input type="radio" name={groupName} checked={option.id === pickedId} onChange={(): void => onPick(option.id)} />
            {option.label}
          </label>
        ),
      )}
      {advice.project === "" ? <p className={styles.note}>잘 모르겠으면 이 저장소를 만든 사람에게 무엇으로 만들었는지 물어보세요.</p> : <></>}
    </fieldset>
  );
}

function findDefaultOption(advice: SetupAdvice, savedValues: Record<string, string>): SetupOption | undefined {
  if (advice.project === "") {
    return undefined;
  }
  const savedOption: SetupOption | undefined = advice.options.find((option: SetupOption): boolean => isSameOption(option, savedValues));
  return savedOption ?? advice.options[0];
}

function isSameOption(option: SetupOption, values: Record<string, string>): boolean {
  return Object.keys(getChangedValues(option, values)).length === 0;
}

function getChangedValues(option: SetupOption, values: Record<string, string>): Record<string, string> {
  const changedValues: Record<string, string> = {};
  for (const { name } of TESTER_SETTINGS) {
    const next: string = option.values[name];
    if (next !== "" && !isSameSetting(name, next, values[name] ?? "")) {
      changedValues[name] = next;
    }
  }
  return changedValues;
}
