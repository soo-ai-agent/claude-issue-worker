// 「빠른 설정」. 저장소에 맞는 테스트 설정을 추천하고, 누르면 아래 칸을 채운 뒤 저장까지 잇는다
import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";

import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { QuickSetupValues } from "@/features/tests/components/quick-setup-values";
import type { SetupOption } from "@/features/tests/utils/setup-options";
import {
  isSameSetting,
  isTesterWorking,
  TESTER_SETTINGS,
} from "@/features/tests/utils/tester-settings";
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

export function QuickSetup({ form }: { form: QuickSetupForm }) {
  const titleId = useId();
  const surveyQuery = useQuery(repoSurveyOptions());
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
      <Advice
        advice={makeSetupAdvice(surveyQuery.data ?? null)}
        isReadFailed={surveyQuery.isError}
        form={form}
        groupName={titleId}
      />
    </section>
  );
}

interface AdviceProps {
  advice: SetupAdvice;
  isReadFailed: boolean;
  form: QuickSetupForm;
  // 라디오 버튼을 한 묶음으로 잇는 이름
  groupName: string;
}

function Advice({ advice, isReadFailed, form, groupName }: AdviceProps) {
  const statusRef = useRef<HTMLParagraphElement>(null);
  const [pickedId, setPickedId] = useState<string>();
  const picked =
    advice.options.find((option) => option.id === pickedId) ??
    findDefaultOption(advice, form.savedValues);

  // 고른 추천을 저장까지 마쳤다 → 채우기만 하고 저장하지 않았다 → 아직 채우지 않았다
  const isDone = picked !== undefined && isSameOption(picked, form.savedValues);
  const isFilled = picked !== undefined && !isDone && isSameOption(picked, form.currentValues);
  const canFill = picked !== undefined && !isDone && !isFilled;

  // 저장 버튼이 사라지면 포커스가 갈 곳을 잃어 결과 문장으로 옮긴다
  useEffect(() => {
    if (form.isSaved && isDone && document.activeElement === document.body) {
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
      {advice.notes.map((note) => (
        <p key={note} className={styles.note}>
          {note}
        </p>
      ))}
      {advice.options.length > 1 && (
        <Choices groupName={groupName} advice={advice} pickedId={picked?.id} onPick={setPickedId} />
      )}
      {picked !== undefined && !isDone && (
        <>
          <QuickSetupValues
            option={picked}
            matchedFiles={advice.matchedFiles}
            savedValues={form.savedValues}
          />
          {picked.caution !== undefined && <p className={styles.caution}>{picked.caution}</p>}
        </>
      )}
      <div className={styles.actions}>
        {isFilled && (
          <Button
            key="save"
            type="submit"
            data-variant="primary"
            aria-disabled={form.isSaving}
            autoFocus
          >
            채운 값 저장
          </Button>
        )}
        {canFill && (
          <Button
            key="fill"
            data-variant={isTesterWorking(form.savedValues) ? undefined : "primary"}
            onClick={() => form.fillFields(getChangedValues(picked, form.savedValues))}
          >
            이대로 채우기
          </Button>
        )}
        <p ref={statusRef} tabIndex={-1} aria-live="polite" className={getStatusClass()}>
          {getStatusText()}
        </p>
      </div>
    </>
  );
}

function ProjectNote({ advice, isReadFailed }: { advice: SetupAdvice; isReadFailed: boolean }) {
  if (advice.project !== null) {
    return (
      <p className={styles.lead}>
        이 저장소는 <strong>{advice.project} 프로젝트</strong>로 보여요.{" "}
        {advice.evidence.length > 0 && (
          <span className={styles.evidence}>
            찾은 파일: <span className="data">{advice.evidence.join(", ")}</span>
          </span>
        )}
      </p>
    );
  }
  return (
    <p className={styles.lead}>
      {isReadFailed
        ? "저장소를 읽지 못했어요. 잠시 뒤 새로 고쳐 주세요. 급하면 아래에서 직접 골라도 돼요."
        : "어떤 프로젝트인지 알아내지 못했어요. 아래에서 이 저장소와 가장 가까운 것을 골라 주세요."}
    </p>
  );
}

interface ChoicesProps {
  groupName: string;
  advice: SetupAdvice;
  pickedId: string | undefined;
  onPick: (id: string) => void;
}

function Choices({ groupName, advice, pickedId, onPick }: ChoicesProps) {
  return (
    <fieldset className={styles.choices}>
      <legend>어떤 테스트로 확인할까요?</legend>
      {advice.options.map((option) => (
        <label key={option.id}>
          <input
            type="radio"
            name={groupName}
            checked={option.id === pickedId}
            onChange={() => onPick(option.id)}
          />
          {option.label}
        </label>
      ))}
      {advice.project === null && (
        <p className={styles.note}>
          잘 모르겠으면 이 저장소를 만든 사람에게 무엇으로 만들었는지 물어보세요.
        </p>
      )}
    </fieldset>
  );
}

// 사람이 고르기 전에 골라 둘 추천. 어떤 프로젝트인지 모르면 골라 두지 않는다
function findDefaultOption(
  advice: SetupAdvice,
  savedValues: Record<string, string>,
): SetupOption | undefined {
  if (advice.project === null) {
    return undefined;
  }
  const savedOption = advice.options.find((option) => isSameOption(option, savedValues));
  return savedOption ?? advice.options[0];
}

function isSameOption(option: SetupOption, values: Record<string, string>): boolean {
  return Object.keys(getChangedValues(option, values)).length === 0;
}

// 추천 값 가운데 values 에 적힌 것과 다른 것만 남긴다
function getChangedValues(
  option: SetupOption,
  values: Record<string, string>,
): Record<string, string> {
  const changedValues: Record<string, string> = {};
  for (const { name } of TESTER_SETTINGS) {
    const next = option.values[name];
    if (next !== undefined && !isSameSetting(name, next, values[name] ?? "")) {
      changedValues[name] = next;
    }
  }
  return changedValues;
}
