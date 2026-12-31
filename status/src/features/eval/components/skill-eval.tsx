import type { ChangeEvent, JSX } from "react";
import { type QueryObserverLoadingErrorResult, type UseQueryResult } from "@tanstack/react-query";
import { useSearchParams } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { EvalCompare } from "@/features/eval/components/eval-compare";
import { findPreviousPoint } from "@/features/eval/utils/history";
import { getSourceParam, readSource } from "@/features/eval/utils/source";
import { getDayText } from "@/utils/time";
import styles from "./eval-board.module.css";
import type { EvalPoint } from "@/features/eval/types/eval-point";
import type { EvalSource } from "@/features/eval/types/eval-source";
import { EvalSourceKind } from "@/features/eval/types/eval-source-kind";
import type { EvalSummary } from "@/features/eval/types/eval-summary";
import { useGetEvalResult } from "@/features/eval/hooks/use-get-eval-result";
import { useGetEvalPulls } from "@/features/eval/hooks/use-get-eval-pulls";
import { useGetEvalHistory } from "@/features/eval/hooks/use-get-eval-history";

const LATEST_SOURCE: EvalSource = { kind: EvalSourceKind.LATEST };
const NO_BASELINE: string = "none";

export function SkillEval({ skill }: { skill: string }): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const historyQuery: UseQueryResult<EvalPoint[], Error> = useGetEvalHistory(skill);
  const pullsQuery: UseQueryResult<number[], Error> = useGetEvalPulls(skill);

  const history: EvalPoint[] = historyQuery.data ?? [];
  const candidateSource: EvalSource = readSource(searchParams.get("candidate")) ?? LATEST_SOURCE;
  const baselineSource: EvalSource | null = pickBaseline(searchParams.get("baseline"), candidateSource, history);
  const candidateQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, candidateSource);
  const baselineQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, baselineSource);

  function changeCandidate(param: string): void {
    const nextParams: URLSearchParams = new URLSearchParams(searchParams);
    nextParams.set("candidate", param);
    nextParams.delete("baseline");
    setSearchParams(nextParams);
  }

  function changeBaseline(param: string): void {
    const nextParams: URLSearchParams = new URLSearchParams(searchParams);
    nextParams.set("baseline", param);
    setSearchParams(nextParams);
  }

  const isBaselinePending: boolean = baselineSource !== null && baselineQuery.isPending;
  if (historyQuery.isPending || pullsQuery.isPending || candidateQuery.isPending || isBaselinePending) {
    return <QueryLoading />;
  }
  const queries = [historyQuery, pullsQuery, candidateQuery, baselineQuery];
  const failedQuery: QueryObserverLoadingErrorResult<EvalSummary | null, Error> | undefined = queries.find(
    (query): query is QueryObserverLoadingErrorResult<EvalSummary | null, Error> => query.isLoadingError,
  );
  if (failedQuery !== undefined) {
    return <QueryErrorNotice error={failedQuery.error} />;
  }

  const candidate: EvalSummary | null = candidateQuery.data ?? null;
  const candidateParam: string = getSourceParam(candidateSource);
  const baselineParam: string = baselineSource === null ? NO_BASELINE : getSourceParam(baselineSource);

  return (
    <>
      <div className={styles.pickers}>
        <SourcePicker label="후보" value={candidateParam} options={makeCandidateOptions(pullsQuery.data ?? [])} onChange={changeCandidate} />
        <SourcePicker label="기준" value={baselineParam} options={makeBaselineOptions(history)} onChange={changeBaseline} />
      </div>
      <p className={styles.pickerHint}>
        <strong>후보</strong>는 지금 볼 결과, <strong>기준</strong>은 견줄 앞 결과예요.
      </p>
      {candidate === null ? (
        <EmptyState title="이 후보의 결과가 없어요." description="다른 후보를 고르거나 「Eval 돌리기」를 눌러 보세요." />
      ) : (
        <EvalCompare
          key={`${candidateParam}:${baselineParam}`}
          skill={skill}
          candidate={candidate}
          candidateSource={candidateSource}
          baseline={baselineQuery.data ?? null}
          baselineSource={baselineSource}
          history={history}
        />
      )}
    </>
  );
}

function pickBaseline(param: string | null, candidateSource: EvalSource, history: readonly EvalPoint[]): EvalSource | null {
  if (param === NO_BASELINE) {
    return null;
  }
  const askedSource: EvalSource | null = readSource(param);
  if (askedSource !== null) {
    return askedSource;
  }
  if (candidateSource.kind !== EvalSourceKind.LATEST) {
    return LATEST_SOURCE;
  }
  const previous: EvalPoint | undefined = findPreviousPoint(history);
  return previous === undefined ? null : { kind: EvalSourceKind.COMMIT, sha: previous.sha };
}

interface SourceOption {
  value: string;
  label: string;
}

const LATEST_OPTION: SourceOption = {
  value: getSourceParam(LATEST_SOURCE),
  label: "기본 브랜치 최신",
};

function makeCandidateOptions(pulls: readonly number[]): SourceOption[] {
  const pullOptions = pulls.map((number: number) => ({ value: `pr-${number}`, label: `PR #${number}` }));
  return [LATEST_OPTION, ...pullOptions];
}

function makeBaselineOptions(history: readonly EvalPoint[]): SourceOption[] {
  const newestFirst: EvalPoint[] = history.toReversed();
  const commitOptions = newestFirst.map((point: EvalPoint) => ({
    value: point.sha,
    label: `${point.sha.slice(0, 7)} · ${getDayText(point.at)}`,
  }));
  return [{ value: NO_BASELINE, label: "견주지 않음" }, LATEST_OPTION, ...commitOptions];
}

interface SourcePickerProps {
  label: string;
  value: string;
  options: SourceOption[];
  onChange: (value: string) => void;
}

function SourcePicker({ label, value, options, onChange }: SourcePickerProps): JSX.Element {
  return (
    <label className={styles.picker}>
      <span>{label}</span>
      <select value={value} onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => onChange(event.target.value)}>
        {options.map(
          (option: SourceOption): JSX.Element => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ),
        )}
      </select>
    </label>
  );
}
