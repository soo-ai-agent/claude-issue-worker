import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, useEffect, useId, useMemo, useRef, useState } from "react";

import { QueryLoading } from "@/components/query/query-loading";
import type { QuickSetupForm } from "@/features/settings/components/settings-form";
import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import {
  adviseSetup, isSameSetting, type RepoSurvey, type SetupAdvice, type SetupOption, TESTER_SETTING_ROWS, type TesterValues,
} from "@/features/tests/utils/tester-setup";
import styles from "@styles/features/tests/components/quick-setup.module.css";

type SettingRow = readonly [keyof TesterValues, string, boolean];

// 맞는 파일을 몇 개까지 이름으로 보여 줄지
const SHOWN_MATCHES: number = 3;

function hintOf(option: SetupOption, name: keyof TesterValues): string {
  if (name === "CLAUDE_TEST_COMMAND") {
    return option.commandHint;
  }
  if (name === "CLAUDE_TEST_PATHS") {
    return "테스터는 여기에 맞는 파일만 새로 쓰거나 고쳐요";
  }
  return "테스트가 찍은 화면 사진을 이 폴더에서 모아요";
}

// 보기가 채우는 칸만 견준다. 화면 테스트가 아닌 보기는 캡처 폴더를 건드리지 않는다
function isSame(option: SetupOption, values: Readonly<Record<string, string>>): boolean {
  return TESTER_SETTING_ROWS.every(([name]: SettingRow) => (
    option.values[name] === undefined || isSameSetting(name, option.values[name], values[name] ?? "")
  ));
}

/** 저장소를 살펴보고 테스터 설정 값을 추천합니다. 「이대로 채우기」를 누르면 아래 칸들이 채워져요. */
export function QuickSetup({ form }: { readonly form: QuickSetupForm }): JSX.Element {
  const titleId: string = useId();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  // 읽지 못해도 보기는 고를 수 있게 둔다
  const advice: SetupAdvice = useMemo(() => adviseSetup(surveyQuery.data ?? null), [surveyQuery.data]);
  const options: readonly SetupOption[] = advice.options;
  // 추천이 있으면 지금 값과 같은 것, 없으면 첫째를 먼저 고른다. 알아내지 못했으면 사람이 고른다
  const preset: SetupOption | undefined = advice.project === null
    ? undefined
    : options.find((option: SetupOption) => isSame(option, form.saved)) ?? options[0];
  const picked: SetupOption | undefined = options.find((option: SetupOption) => option.id === pickedId) ?? preset;
  const isDone: boolean = picked !== undefined && isSame(picked, form.saved);
  const isFilled: boolean = picked !== undefined && !isDone && isSame(picked, form.current);
  // 꼭 적을 칸이 이미 차 있으면 테스터는 돌고 있다. 바꾸라고 떠밀지 않는다
  const isWorking: boolean = TESTER_SETTING_ROWS.every(([name, , isRequired]: SettingRow) => !isRequired || (form.saved[name] ?? "") !== "");

  useEffect(() => {
    // 저장이 끝나면 저장 버튼이 사라져 포커스가 갈 곳을 잃는다. 결과 문장으로 옮긴다
    if (form.isSaved && isDone && document.activeElement === document.body) {
      statusRef.current?.focus();
    }
  }, [form.isSaved, isDone]);

  if (surveyQuery.isPending) {
    return (
      <section className={`${styles.quick} ${styles.loading}`} aria-labelledby={titleId}>
        <h4 id={titleId} className={styles.title}>빠른 설정</h4>
        <QueryLoading label="어떤 프로젝트인지 저장소를 살펴보는 중이에요…" />
      </section>
    );
  }

  let status: string = isWorking
    ? "지금 설정으로도 테스터가 돌아요. 추천 값으로 바꾸고 싶을 때만 눌러요."
    : "누르면 아래 칸이 채워져요. 그다음 「채운 값 저장」을 눌러요.";
  if (isFilled) {
    status = "아직 저장하지 않았어요. 「채운 값 저장」을 눌러야 적용돼요.";
    if (form.isSaveFailed) {
      status = "저장하지 못했어요. 잠시 뒤 다시 눌러 주세요. 까닭은 이 화면 맨 아래 알림에 있어요.";
    }
    if (form.isSaving) {
      status = "저장하는 중이에요…";
    }
  }
  if (isDone) {
    status = "이미 추천대로 설정돼 있어요. 더 할 일이 없어요.";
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
            {surveyQuery.isError
              ? "저장소를 읽지 못했어요. 잠시 뒤 새로 고쳐 주세요. 급하면 아래에서 직접 골라도 돼요."
              : "어떤 프로젝트인지 알아내지 못했어요. 아래에서 이 저장소와 가장 가까운 것을 골라 주세요."}
          </p>
        )}
      {advice.notes.map((note: string) => <p key={note} className={styles.note}>{note}</p>)}
      {options.length > 1
        ? (
          <fieldset className={styles.choices}>
            <legend>어떤 테스트로 확인할까요?</legend>
            {options.map((option: SetupOption) => (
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
            {TESTER_SETTING_ROWS.map(([name, label]: SettingRow) => {
              const next: string | undefined = picked.values[name];
              const now: string = form.saved[name] ?? "";
              if (next === undefined) {
                return null;
              }
              return (
                <div key={name}>
                  <dt>{label}</dt>
                  <dd>
                    <code>{next}</code>
                    <span className={styles.hint}>{hintOf(picked, name)}</span>
                    {name === "CLAUDE_TEST_PATHS"
                      ? (
                        <span className={styles.hint}>
                          {advice.matched.length === 0 ? "지금은 여기에 맞는 파일이 없어요" : `지금 여기에 맞는 파일 ${advice.matched.length}개: `}
                          <span className="data">{advice.matched.slice(0, SHOWN_MATCHES).join(", ")}</span>
                          {advice.matched.length > SHOWN_MATCHES ? " …" : null}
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
          // 이 상자는 설정 폼 안에 있어서, 이 버튼이 폼의 저장을 그대로 탄다. 저장 중에 disabled 로 끄면 포커스를 잃으므로
          // aria-disabled 로만 알린다(거듭 누른 것은 폼이 버린다)
          ? <button key="save" type="submit" data-variant="primary" aria-disabled={form.isSaving} autoFocus>채운 값 저장</button>
          : null}
        {picked !== undefined && !isDone && !isFilled
          ? (
            <button
              key="fill"
              type="button"
              data-variant={isWorking ? undefined : "primary"}
              onClick={(): void => form.fill(Object.fromEntries(
                // 뜻이 같은 값은 그대로 둔다
                Object.entries(picked.values).filter(([name, value]: [string, string]) => !isSameSetting(name as keyof TesterValues, value, form.saved[name] ?? "")),
              ))}
            >
              이대로 채우기
            </button>
          )
          : null}
        {/* 바뀌는 한 문장만 낭독기에 알린다. 값 목록까지 감싸면 명령 글자를 매번 다시 읽는다 */}
        <p ref={statusRef} tabIndex={-1} aria-live="polite" className={isDone ? styles.same : isFilled ? styles.unsaved : undefined}>{status}</p>
      </div>
    </section>
  );
}
