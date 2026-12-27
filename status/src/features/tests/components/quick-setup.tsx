import { useEffect, useId, useRef, useState } from "react";

import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { QuickSetupChoices } from "@/features/tests/components/quick-setup-choices";
import { QuickSetupValues } from "@/features/tests/components/quick-setup-values";
import { useQuickSetup } from "@/features/tests/hooks/use-quick-setup";
import {
  findDefaultOption,
  getChangedValues,
  isSameOption,
  makeSetupStatusText,
} from "@/features/tests/utils/quick-setup";
import { type SetupAdvice, makeSetupAdvice } from "@/features/tests/utils/tester-setup";
import { isTesterWorking } from "@/features/tests/utils/tester-status";
import type { QuickSetupForm } from "@/types/quick-setup-form";
import styles from "./quick-setup.module.css";

function makeProjectNote(advice: SetupAdvice, isReadFailed: boolean) {
  if (advice.project === null) {
    return (
      <p className={styles.lead}>
        {isReadFailed
          ? "저장소를 읽지 못했어요. 잠시 뒤 새로 고쳐 주세요. 급하면 아래에서 직접 골라도 돼요."
          : "어떤 프로젝트인지 알아내지 못했어요. 아래에서 이 저장소와 가장 가까운 것을 골라 주세요."}
      </p>
    );
  }
  return (
    <p className={styles.lead}>
      이 저장소는 <strong>{advice.project} 프로젝트</strong>로 보여요.{" "}
      {advice.evidence.length > 0 ? (
        <span className={styles.evidence}>
          찾은 파일: <span className="data">{advice.evidence.join(", ")}</span>
        </span>
      ) : null}
    </p>
  );
}

function getStatusClass(isDone: boolean, isFilled: boolean): string | undefined {
  if (isDone) {
    return styles.same;
  }
  return isFilled ? styles.unsaved : undefined;
}

export function QuickSetup({ form }: { form: QuickSetupForm }) {
  const titleId = useId();
  const setup = useQuickSetup();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const advice = setup.status === "pending" ? makeSetupAdvice(null) : setup.advice;
  const picked =
    advice.options.find((option) => option.id === pickedId) ??
    findDefaultOption(advice, form.savedValues);
  const isDone = picked !== undefined && isSameOption(picked, form.savedValues);
  const isFilled = picked !== undefined && !isDone && isSameOption(picked, form.currentValues);

  // 저장 버튼이 사라지면 포커스가 갈 곳을 잃어 결과 문장으로 옮긴다
  useEffect(() => {
    if (form.isSaved && isDone && document.activeElement === document.body) {
      statusRef.current?.focus();
    }
  }, [form.isSaved, isDone]);

  function fill() {
    if (picked !== undefined) {
      form.fillFields(getChangedValues(picked, form.savedValues));
    }
  }

  if (setup.status === "pending") {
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
      {makeProjectNote(advice, setup.isReadFailed)}
      {advice.notes.map((note) => (
        <p key={note} className={styles.note}>
          {note}
        </p>
      ))}
      {advice.options.length > 1 ? (
        <QuickSetupChoices
          groupName={titleId}
          advice={advice}
          pickedId={picked?.id}
          onPick={setPickedId}
        />
      ) : null}
      {picked !== undefined && !isDone ? (
        <QuickSetupValues
          option={picked}
          matchedFiles={advice.matchedFiles}
          savedValues={form.savedValues}
        />
      ) : null}
      {picked?.caution !== undefined && !isDone ? (
        <p className={styles.caution}>{picked.caution}</p>
      ) : null}
      <div className={styles.actions}>
        {isFilled ? (
          <Button
            key="save"
            type="submit"
            data-variant="primary"
            aria-disabled={form.isSaving}
            autoFocus
          >
            채운 값 저장
          </Button>
        ) : null}
        {picked !== undefined && !isDone && !isFilled ? (
          <Button
            key="fill"
            data-variant={isTesterWorking(form.savedValues) ? undefined : "primary"}
            onClick={fill}
          >
            이대로 채우기
          </Button>
        ) : null}
        <p
          ref={statusRef}
          tabIndex={-1}
          aria-live="polite"
          className={getStatusClass(isDone, isFilled)}
        >
          {makeSetupStatusText(picked, form)}
        </p>
      </div>
    </section>
  );
}
