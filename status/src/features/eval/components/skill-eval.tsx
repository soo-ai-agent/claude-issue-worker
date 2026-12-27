// 스킬 하나의 채점 결과. 후보(지금 볼 결과)와 기준(견줄 앞 결과)을 골라 견준다
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { evalHistoryOptions, evalPullsOptions, evalResultOptions } from "@/features/eval/api/eval";
import { EvalCompare } from "@/features/eval/components/eval-compare";
import { findPreviousPoint } from "@/features/eval/utils/history";
import { getSourceParam, readSource } from "@/features/eval/utils/source";
import { getDayText } from "@/utils/time";
import styles from "./eval-board.module.css";
import { type EvalPoint, type EvalSource, EvalSourceKind } from "@/features/eval/types";

const LATEST_SOURCE: EvalSource = { kind: EvalSourceKind.LATEST };
// 주소에 「baseline=none」이 있으면 견주지 않는다
const NO_BASELINE = "none";

export function SkillEval({ skill }: { skill: string }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const historyQuery = useQuery(evalHistoryOptions(skill));
  const pullsQuery = useQuery(evalPullsOptions(skill));

  const history = historyQuery.data ?? [];
  const candidateSource = readSource(searchParams.get("candidate")) ?? LATEST_SOURCE;
  const baselineSource = pickBaseline(searchParams.get("baseline"), candidateSource, history);
  const candidateQuery = useQuery(evalResultOptions(skill, candidateSource));
  const baselineQuery = useQuery(evalResultOptions(skill, baselineSource));

  function changeCandidate(param: string) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("candidate", param);
    // 후보가 바뀌면 그 후보에 맞는 기준을 다시 고른다
    nextParams.delete("baseline");
    setSearchParams(nextParams);
  }

  function changeBaseline(param: string) {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("baseline", param);
    setSearchParams(nextParams);
  }

  // 기준이 없으면 기준은 받지 않으므로 기다리지 않는다
  const isBaselinePending = baselineSource !== null && baselineQuery.isPending;
  if (
    historyQuery.isPending ||
    pullsQuery.isPending ||
    candidateQuery.isPending ||
    isBaselinePending
  ) {
    return <QueryLoading />;
  }
  const error =
    historyQuery.error ?? pullsQuery.error ?? candidateQuery.error ?? baselineQuery.error;
  if (error !== null) {
    return <QueryErrorNotice error={error} />;
  }

  const candidate = candidateQuery.data ?? null;
  const candidateParam = getSourceParam(candidateSource);
  const baselineParam = baselineSource === null ? NO_BASELINE : getSourceParam(baselineSource);

  return (
    <>
      <div className={styles.pickers}>
        <SourcePicker
          label="후보"
          value={candidateParam}
          options={makeCandidateOptions(pullsQuery.data ?? [])}
          onChange={changeCandidate}
        />
        <SourcePicker
          label="기준"
          value={baselineParam}
          options={makeBaselineOptions(history)}
          onChange={changeBaseline}
        />
      </div>
      <p className={styles.pickerHint}>
        <strong>후보</strong>는 지금 볼 결과, <strong>기준</strong>은 견줄 앞 결과예요.
      </p>
      {candidate === null ? (
        <EmptyState
          title="이 후보의 결과가 없어요."
          description="다른 후보를 고르거나 「Eval 돌리기」를 눌러 보세요."
        />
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

// 고른 기준이 없으면, PR 은 기본 브랜치의 최신 결과와 견주고 최신 결과는 바로 앞 결과와 견준다
function pickBaseline(
  param: string | null,
  candidateSource: EvalSource,
  history: EvalPoint[],
): EvalSource | null {
  if (param === NO_BASELINE) {
    return null;
  }
  const askedSource = readSource(param);
  if (askedSource !== null) {
    return askedSource;
  }
  if (candidateSource.kind !== EvalSourceKind.LATEST) {
    return LATEST_SOURCE;
  }
  const previous = findPreviousPoint(history);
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

function makeCandidateOptions(pulls: number[]): SourceOption[] {
  const pullOptions = pulls.map((number) => ({ value: `pr-${number}`, label: `PR #${number}` }));
  return [LATEST_OPTION, ...pullOptions];
}

function makeBaselineOptions(history: EvalPoint[]): SourceOption[] {
  const newestFirst = history.toReversed();
  const commitOptions = newestFirst.map((point) => ({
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

function SourcePicker({ label, value, options, onChange }: SourcePickerProps) {
  return (
    <label className={styles.picker}>
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
