import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY, issuePath } from "@/config/dashboard";
import { ApiError } from "@/api/common/api-error";
import { EVAL_BRANCH, evalWorkflowOf } from "@/api/eval";
import { hasClaudeLabel } from "@/api/issue";
import { CaseDrawer } from "@/features/eval/components/case-drawer";
import { CaseMatrix, RegressionHotspots } from "@/features/eval/components/case-matrix";
import { KpiCards } from "@/features/eval/components/kpi-cards";
import { RateBars } from "@/features/eval/components/rate-bars";
import { RubricRadar } from "@/features/eval/components/rubric-radar";
import { TrendChart } from "@/features/eval/components/trend-chart";
import { useCreateFixIssue } from "@/features/eval/hooks/use-create-fix-issue";
import { useGetEvalHistory } from "@/features/eval/hooks/use-get-eval-history";
import { useGetEvalPulls } from "@/features/eval/hooks/use-get-eval-pulls";
import { useGetEvalResult } from "@/features/eval/hooks/use-get-eval-result";
import { useGetEvalSkills } from "@/features/eval/hooks/use-get-eval-skills";
import { useRunEval } from "@/features/eval/hooks/use-run-eval";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import {
  type CaseDiff,
  Criterion,
  type EvalPoint,
  type EvalSource,
  EvalSourceKind,
  type EvalSummary,
  type MatrixColumn,
  MetricUnit,
  type RateRow,
} from "@/features/eval/types/eval";
import {
  CRITERIA,
  columnsOf,
  criterionScoreOf,
  diffCases,
  gateRates,
  isSameCondition,
  judgeRates,
  kpisOf,
  previousPointOf,
  regressionCount,
  trendPoints,
} from "@/features/eval/utils/compare";
import { CRITERION_LABELS, changeText, criterionLabelOf, percentText, scoreOf } from "@/features/eval/utils/eval";
import { resultPathOf, sourceLabelOf, sourceOf, sourceParamOf } from "@/features/eval/utils/source";
import type { Issue } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { clockText, dayText } from "@/utils/time";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/eval.module.css";

const LATEST: EvalSource = { kind: EvalSourceKind.LATEST };

/** 점수 추이 표입니다. 추이 차트의 값을 글로도 읽게 합니다. */
function conditionOf(point: EvalPoint): string {
  return `${point.model} · 채점 ${point.judgeModel} · ${point.runs}회`;
}

// 바뀐 만큼의 부호. 색과 +/- 글자로 함께 알린다
function signOf(now: number | null, before: number | null): number {
  if (now === null || before === null) {
    return 0;
  }
  return Math.sign(Math.round((now - before) * 100));
}

function HistoryTable({ history }: { history: readonly EvalPoint[] }): JSX.Element {
  const newestFirst: EvalPoint[] = [...history].reverse();
  // 모든 회차의 조건이 같으면 같은 글자가 줄마다 되풀이되어 표 위에 한 번만 적는다
  const conditions: Set<string> = new Set(newestFirst.map(conditionOf));
  const sameCondition: string | null = conditions.size === 1 ? [...conditions][0] : null;
  return (
    <>
      {sameCondition === null ? null : <p className={styles.note}>모든 회차의 조건: {sameCondition}</p>}
      <div className={tableStyles.scroll}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              <th>커밋</th>
              <th>때</th>
              {CRITERIA.map((criterion: Criterion) => <th key={criterion} className={styles.num}>{CRITERION_LABELS[criterion]}</th>)}
              <th className={styles.num}>전체</th>
              {sameCondition === null ? <th>조건</th> : null}
              <th className={styles.num}>비용</th>
            </tr>
          </thead>
          <tbody>
            {newestFirst.map((point: EvalPoint, index: number) => {
              const before: EvalPoint | undefined = newestFirst[index + 1];
              return (
                <tr key={point.sha}>
                  <td><a href={`https://github.com/${REPOSITORY}/commit/${point.sha}`}><code>{point.sha.slice(0, 7)}</code></a></td>
                  <td>{dayText(point.at)} {clockText(point.at)}</td>
                  {CRITERIA.map((criterion: Criterion) => {
                    const now: number | null = scoreOf(point.criteria, criterion);
                    const was: number | null = before ? scoreOf(before.criteria, criterion) : null;
                    return (
                      <td key={criterion} className={styles.num}>
                        {percentText(now)}
                        <span className={styles.change} data-sign={signOf(now, was)}>{before ? changeText(now, was) : ""}</span>
                      </td>
                    );
                  })}
                  <td className={styles.num}><strong>{percentText(point.overall)}</strong></td>
                  {sameCondition === null ? <td>{conditionOf(point)}</td> : null}
                  <td className={styles.num}>${point.costUsd.toFixed(2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FixButton({ skill }: { skill: string }): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const createFix: UseMutationResult<Issue, Error, string> = useCreateFixIssue();
  const navigate: ReturnType<typeof useNavigate> = useNavigate();
  function confirm(): void {
    createFix.mutate(skill, {
      onSuccess: (issue: Issue): void => {
        if (hasClaudeLabel(issue)) {
          void navigate(issuePath(issue.number, "overview"));
        }
      },
    });
  }
  return (
    <>
      <button type="button" data-variant="primary" onClick={(): void => setIsAsking(true)}>실패 로그로 Skill 고치기</button>
      {isAsking
        ? (
          <ConfirmDialog
            title={`${skill} 스킬을 고치는 이슈를 만들까요?`}
            confirmLabel="이슈 만들기"
            isPending={createFix.isPending || createFix.isSuccess}
            onConfirm={confirm}
            onClose={(): void => setIsAsking(false)}
          >
            <p>
              기본 브랜치 마지막 결과의 실패 로그를 붙여 claude 라벨 이슈를 만들어요. Claude 는 스킬 파일만 고치고 사례는 건드리지 않아요.
              PR 이 열리면 claude-eval 이 같은 조건으로 다시 채점해 전후를 견줘요.
            </p>
            {createFix.isError
              ? (
                <p role="alert">
                  {createFix.error instanceof ApiError
                    ? "이슈를 만들지 못했어요. 토큰 권한을 확인해 주세요."
                    : "기록 브랜치에 실패 로그가 없어 이슈를 만들지 않았어요."}
                </p>
              )
              : null}
            {createFix.isSuccess && !hasClaudeLabel(createFix.data)
              ? <p role="alert">#{createFix.data.number} 를 만들었지만 토큰에 쓰기 권한이 없어 claude 라벨이 빠졌어요. Claude 가 맡지 않아요.</p>
              : null}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}

function RunEvalButton(): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const runEval: UseMutationResult<void, Error, string> = useRunEval();
  const workflow: string = evalWorkflowOf(useGetSettings().data?.values ?? {});
  function confirm(): void {
    runEval.mutate(workflow, { onSuccess: (): void => setIsAsking(false) });
  }
  return (
    <>
      {runEval.isSuccess
        ? (
          <span className={styles.note}>
            Eval 을 띄웠어요. 몇 분 뒤 결과가 쌓이면 새로 고쳐 주세요.{" "}
            <a href={`https://github.com/${REPOSITORY}/actions/workflows/${workflow}`}>실행 보기</a>
          </span>
        )
        : null}
      <button type="button" onClick={(): void => setIsAsking(true)}>Eval 돌리기</button>
      {isAsking
        ? (
          <ConfirmDialog
            title="기본 브랜치에서 Eval 을 돌릴까요?"
            confirmLabel="Eval 돌리기"
            isPending={runEval.isPending}
            onConfirm={confirm}
            onClose={(): void => setIsAsking(false)}
          >
            <p>
              기본 브랜치에서 평가 사례(<code>.claude/evals/&lt;스킬&gt;</code>)가 있는 스킬만 설정 › 이슈 자동화의 「스킬 Eval」 값으로 채점하고 결과를 기록 브랜치에 쌓아요.
              사례가 하나도 없으면 실행은 아무것도 채점하지 않고 끝나요.
              사례 수 × 반복 횟수만큼 Claude 를 불러 비용이 들어요. 코드 리뷰 사례 5개를 1번씩 돌리면 약 $0.6 이었어요.
            </p>
            {runEval.isError
              ? <p role="alert">Eval 을 띄우지 못했어요. 작업 저장소에 {workflow} 가 있는지, 토큰에 Actions 쓰기 권한이 있는지 확인해 주세요.</p>
              : null}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}

interface CompareProps {
  readonly skill: string;
  readonly candidate: EvalSummary;
  readonly candidateSource: EvalSource;
  readonly baseline: EvalSummary | null;
  readonly baselineSource: EvalSource | null;
  readonly history: readonly EvalPoint[];
}

function Compare({ skill, candidate, candidateSource, baseline, baselineSource, history }: CompareProps): JSX.Element {
  const [openCase, setOpenCase] = useState<string | null>(null);
  // 조건이 다르거나 한쪽이 막음(일부만 돎)이면 차이가 스킬 탓인지 알 수 없어, 칸의 회귀를 세지 않는다
  const isBlocked: boolean = candidate.partial || baseline?.partial === true;
  const comparable: EvalSummary | null = baseline !== null && !isBlocked && isSameCondition(candidate, baseline) ? baseline : null;
  const columns: MatrixColumn[] = columnsOf(candidate, comparable);
  const diffs: CaseDiff[] = diffCases(candidate, comparable, columns);
  const regressions: number = regressionCount(diffs);
  const needsReview: boolean = regressions > 0 || candidate.partial;
  const candidateLabel: string = sourceLabelOf(candidateSource, candidate.sha);
  const baselineLabel: string = baseline === null || baselineSource === null ? "-" : sourceLabelOf(baselineSource, baseline.sha);
  const axes: RateRow[] = CRITERIA
    .map((criterion: Criterion) => ({
      name: criterion,
      now: criterionScoreOf(candidate, criterion),
      before: comparable === null ? null : criterionScoreOf(comparable, criterion),
    }))
    .filter((row: RateRow) => row.now !== null || row.before !== null);
  const opened: CaseDiff | undefined = diffs.find((diff: CaseDiff) => diff.evalCase.name === openCase);
  const sources: string[] = [
    resultPathOf(skill, candidateSource),
    ...(baselineSource === null ? [] : [resultPathOf(skill, baselineSource)]),
    `results/${skill}/history.json`,
    `results/${skill}/pr/`,
  ];
  return (
    <>
      <section className={styles.summary}>
        <div className={styles.summaryLine}>
          <div className={styles.summaryMain}>
            <h3>
              <code>{skill}</code>
              <span className={styles.route}>
                기준 <code>{baselineLabel}</code> → 후보 <code>{candidateLabel}</code>
              </span>
            </h3>
            <div className={styles.summaryMeta}>
              <StatusBadge tone={needsReview ? StatusTone.FAILED : StatusTone.DONE} label={needsReview ? `검토 필요 · 회귀 ${regressions}` : "통과"} />
              <span className={styles.condition}>{candidate.model} · 채점 {candidate.judgeModel} · 사례당 {candidate.runs}회</span>
            </div>
          </div>
          {candidateSource.kind === EvalSourceKind.LATEST && candidate.cases.some((evalCase) => evalCase.failures.length > 0) ? <span className={styles.fix}><FixButton skill={skill} /></span> : null}
        </div>
        {candidate.partial ? <p className={styles.warn}><strong>주의</strong>비용 한도나 인증 문제로 일부만 돈 결과예요.</p> : null}
        {baseline === null ? <p className={styles.note}>견줄 기준 결과가 없어 후보만 보여 줘요.</p> : null}
        {baseline !== null && isBlocked
          ? <p className={styles.warn}><strong>주의</strong>견줄 수 없어요. {baseline.partial ? "기준" : "후보"} 결과가 막음이라 일부 사례만 돌았어요.</p>
          : null}
        {baseline !== null && !isBlocked && comparable === null
          ? (
            <p className={styles.warn}>
              <strong>주의</strong>조건이 달라 견주지 않았어요. 기준은 {baseline.model} · 채점 {baseline.judgeModel} · {baseline.runs}회예요.
            </p>
          )
          : null}
      </section>

      <KpiCards kpis={kpisOf(candidate, comparable, history)} margin={candidate.margin} />

      <div className={styles.pair}>
        <section className={styles.panel}>
          <h3>기준별 점수</h3>
          <p className={styles.note}>결함 탐지, 오탐 없음, 근거 정확성을 100점 만점으로 매겼어요. 높을수록 좋아요.</p>
          <RubricRadar axes={axes} hasBaseline={comparable !== null} />
        </section>
        <section className={styles.panel}>
          <h3>채점기별 통과율</h3>
          <p className={styles.note}>채점기는 답이 꼭 지켜야 할 것 하나를 통과·실패로 가려요.</p>
          <RateBars rows={gateRates(candidate, comparable, columns)} labelOf={(name: string): string => name} unit={MetricUnit.PERCENT} isCodeName />
        </section>
      </div>

      <section className={styles.panel}>
        <h3>사례 × 기준</h3>
        <p className={styles.note}>줄마다 평가 사례 하나예요. 사례를 누르면 기준 결과와 후보의 답, 채점 근거를 나란히 볼 수 있어요.</p>
        <CaseMatrix diffs={diffs} columns={columns} onOpen={setOpenCase} />
        <RegressionHotspots diffs={diffs} />
      </section>

      <div className={styles.pair}>
        <section className={styles.panel}>
          <h3>채점 일관성</h3>
          <p className={styles.note}>채점 모델이 같은 답을 세 번 판정해 셋이 같았던 비율이에요. 낮으면 채점 기준 글이 모호한 거예요.</p>
          <RateBars rows={judgeRates(candidate, comparable)} labelOf={criterionLabelOf} unit={MetricUnit.PERCENT} />
        </section>
        <section className={styles.panel}>
          <h3>회차별 추이</h3>
          <p className={styles.note}>기본 브랜치에 들어간 커밋마다 매긴 점수예요.</p>
          <TrendChart points={trendPoints(history, candidate)} />
        </section>
      </div>

      <section className={styles.panel}>
        <h3>회차별 점수 표</h3>
        <HistoryTable history={history} />
      </section>

      <footer className={styles.sources}>
        <h3>출처</h3>
        <p><code>{EVAL_BRANCH}</code> 브랜치의 파일</p>
        <ul>
          {sources.map((path: string) => <li key={path}><code>{path}</code></li>)}
        </ul>
      </footer>

      {opened === undefined
        ? null
        : <CaseDrawer diff={opened} baselineLabel={baselineLabel} candidateLabel={candidateLabel} onClose={(): void => setOpenCase(null)} />}
    </>
  );
}

// 후보가 기본 브랜치 최신이면 그 앞의 막음이 아닌 기록과, PR 이면 기본 브랜치 최신과 견준다
function defaultBaselineOf(candidate: EvalSource, history: readonly EvalPoint[]): EvalSource | null {
  if (candidate.kind !== EvalSourceKind.LATEST) {
    return LATEST;
  }
  const previous: EvalPoint | undefined = previousPointOf(history);
  return previous === undefined ? null : { kind: EvalSourceKind.COMMIT, sha: previous.sha };
}

function SourcePicker(
  { label, value, options, onChange }: { label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (value: string) => void },
): JSX.Element {
  return (
    <label className={styles.picker}>
      <span>{label}</span>
      <select value={value} onChange={(event): void => onChange(event.target.value)}>
        {options.map((option: { value: string; label: string }) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

function SkillEval({ skill }: { skill: string }): JSX.Element {
  const [searchParams, setSearchParams] = useSearchParams();
  const historyQuery: UseQueryResult<readonly EvalPoint[], Error> = useGetEvalHistory(skill);
  const pullsQuery: UseQueryResult<readonly number[], Error> = useGetEvalPulls(skill);
  const history: readonly EvalPoint[] = historyQuery.data ?? [];
  const candidateSource: EvalSource = sourceOf(searchParams.get("candidate")) ?? LATEST;
  const baselineParam: string | null = searchParams.get("baseline");
  const baselineSource: EvalSource | null = baselineParam === "none" ? null : sourceOf(baselineParam) ?? defaultBaselineOf(candidateSource, history);
  const candidateQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, candidateSource);
  const baselineQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalResult(skill, baselineSource);

  function choose(key: "candidate" | "baseline", value: string): void {
    const next: URLSearchParams = new URLSearchParams(searchParams);
    next.set(key, value);
    if (key === "candidate") {
      next.delete("baseline");
    }
    setSearchParams(next);
  }

  if (historyQuery.isPending || pullsQuery.isPending || candidateQuery.isPending || (baselineSource !== null && baselineQuery.isPending)) {
    return <QueryLoading />;
  }
  const error: Error | null = historyQuery.error ?? pullsQuery.error ?? candidateQuery.error ?? baselineQuery.error;
  if (error !== null) {
    return <QueryErrorNotice error={error} />;
  }
  const candidate: EvalSummary | null = candidateQuery.data ?? null;
  const commits: { value: string; label: string }[] = [...history].reverse().map((point: EvalPoint) => ({
    value: point.sha,
    label: `${point.sha.slice(0, 7)} · ${dayText(point.at)}`,
  }));
  return (
    <>
      <div className={styles.pickers}>
        <SourcePicker
          label="후보"
          value={sourceParamOf(candidateSource)}
          options={[
            { value: sourceParamOf(LATEST), label: "기본 브랜치 최신" },
            ...(pullsQuery.data ?? []).map((number: number) => ({ value: `pr-${number}`, label: `PR #${number}` })),
          ]}
          onChange={(value: string): void => choose("candidate", value)}
        />
        <SourcePicker
          label="기준"
          value={baselineSource === null ? "none" : sourceParamOf(baselineSource)}
          options={[
            { value: "none", label: "견주지 않음" },
            { value: sourceParamOf(LATEST), label: "기본 브랜치 최신" },
            ...commits,
          ]}
          onChange={(value: string): void => choose("baseline", value)}
        />
      </div>
      {candidate === null
        ? <p className={styles.empty}>이 후보의 결과가 없어요. 위에서 다른 후보를 고르거나, 「Eval 돌리기」로 기본 브랜치 결과를 새로 쌓아 보세요.</p>
        : (
          <Compare
            key={`${sourceParamOf(candidateSource)}:${baselineSource === null ? "none" : sourceParamOf(baselineSource)}`}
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

export function EvalRoute(): JSX.Element {
  const skillsQuery: UseQueryResult<readonly string[], Error> = useGetEvalSkills();
  const [searchParams, setSearchParams] = useSearchParams();
  if (skillsQuery.isPending) {
    return <QueryLoading />;
  }
  if (skillsQuery.isError) {
    return <QueryErrorNotice error={skillsQuery.error} />;
  }
  const skills: readonly string[] = skillsQuery.data;
  const asked: string | null = searchParams.get("skill");
  // 주소창의 값으로 경로를 만들므로 기록 브랜치에 있는 스킬만 받는다
  const skill: string | undefined = asked !== null && skills.includes(asked) ? asked : skills[0];
  return (
    <section className={styles.page}>
      <PageHeader
        title="Eval"
        description="스킬을 평가 사례로 채점한 결과를 기준과 후보로 나란히 견줘요. PR 에서 점수가 떨어지면 claude-eval 체크가 병합을 막아요."
      >
        {skills.length > 1
          ? (
            <select aria-label="스킬" value={skill} onChange={(event): void => setSearchParams({ skill: event.target.value })}>
              {skills.map((name: string) => <option key={name} value={name}>{name}</option>)}
            </select>
          )
          : null}
        <RunEvalButton />
      </PageHeader>
      {skill === undefined
        ? (
          <p className={styles.empty}>
            아직 결과가 없어요. 작업 저장소에 <code>.claude/evals/&lt;스킬&gt;</code> 사례와 <code>.github/workflows/claude-eval.yml</code> 을 두면
            기본 브랜치에 스킬 변경이 들어갈 때마다 결과가 쌓여요. 「Eval 돌리기」로 지금 바로 채워도 돼요.
          </p>
        )
        : <SkillEval key={skill} skill={skill} />}
    </section>
  );
}
