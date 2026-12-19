import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { REPOSITORY, issuePath } from "@/config/dashboard";
import { useCreateFixIssue } from "@/features/eval/hooks/use-create-fix-issue";
import { useGetEvalHistory } from "@/features/eval/hooks/use-get-eval-history";
import { useGetEvalLatest } from "@/features/eval/hooks/use-get-eval-latest";
import { useGetEvalSkills } from "@/features/eval/hooks/use-get-eval-skills";
import { Criterion, type EvalCase, type EvalFailure, type EvalPoint, type EvalSummary } from "@/features/eval/types/eval";
import { CRITERION_LABELS, changeText, percentText, scoreOf } from "@/features/eval/utils/eval";
import type { Issue } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import { clockText, dayText } from "@/utils/time";
import tableStyles from "@styles/components/ui/data-table.module.css";
import styles from "@styles/app/routes/eval.module.css";

const CRITERIA: readonly Criterion[] = [Criterion.DETECT, Criterion.FALSE_POSITIVE, Criterion.EVIDENCE];

function ScoreCards({ latest, previous }: { latest: EvalPoint; previous: EvalPoint | undefined }): JSX.Element {
  const cards: { label: string; now: number | null; before: number | null | undefined }[] = [
    ...CRITERIA.map((criterion: Criterion) => ({
      label: CRITERION_LABELS[criterion],
      now: scoreOf(latest.criteria, criterion),
      before: previous === undefined ? undefined : scoreOf(previous.criteria, criterion),
    })),
    { label: "전체", now: latest.overall, before: previous?.overall },
  ];
  return (
    <ul className={styles.cards}>
      {cards.map((card) => (
        <li key={card.label} className={styles.card}>
          <span className={styles.cardLabel}>{card.label}</span>
          <span className={styles.cardValue}>{percentText(card.now)}</span>
          <span className={styles.cardChange} data-sign={Math.sign((card.now ?? 0) - (card.before ?? card.now ?? 0))}>
            {changeText(card.now, card.before) || "첫 결과"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function HistoryTable({ history }: { history: readonly EvalPoint[] }): JSX.Element {
  const newestFirst: EvalPoint[] = [...history].reverse();
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th>커밋</th>
            <th>때</th>
            {CRITERIA.map((criterion: Criterion) => <th key={criterion}>{CRITERION_LABELS[criterion]}</th>)}
            <th>전체</th>
            <th>조건</th>
            <th>비용</th>
          </tr>
        </thead>
        <tbody>
          {newestFirst.map((point: EvalPoint, index: number) => {
            const before: EvalPoint | undefined = newestFirst[index + 1];
            return (
              <tr key={point.sha}>
                <td><a href={`https://github.com/${REPOSITORY}/commit/${point.sha}`}><code>{point.sha.slice(0, 7)}</code></a></td>
                <td>{dayText(point.at)} {clockText(point.at)}</td>
                {CRITERIA.map((criterion: Criterion) => (
                  <td key={criterion}>
                    {percentText(scoreOf(point.criteria, criterion))}
                    <span className={styles.change}>{before ? changeText(scoreOf(point.criteria, criterion), scoreOf(before.criteria, criterion)) : ""}</span>
                  </td>
                ))}
                <td><strong>{percentText(point.overall)}</strong></td>
                <td>{point.model} · 채점 {point.judgeModel} · {point.runs}회</td>
                <td>${point.costUsd.toFixed(2)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function CaseItem({ evalCase }: { evalCase: EvalCase }): JSX.Element {
  const isPassed: boolean = evalCase.failures.length === 0;
  return (
    <li className={styles.case}>
      <div className={styles.caseHead}>
        <code>{evalCase.name}</code>
        <StatusBadge tone={isPassed ? StatusTone.DONE : StatusTone.FAILED} label={percentText(evalCase.score)} />
      </div>
      {isPassed
        ? null
        : (
          <ul className={styles.failures}>
            {evalCase.failures.map((failure: EvalFailure, index: number) => (
              <li key={index}>
                <p><strong>{failure.run}회차 · {failure.grader}</strong> — {failure.explanation}</p>
                {failure.rubric === "" ? null : <p className={styles.rubric}>채점 기준: {failure.rubric}</p>}
                {failure.output === ""
                  ? null
                  : (
                    <details>
                      <summary>스킬의 답 보기</summary>
                      <pre>{failure.output}</pre>
                    </details>
                  )}
              </li>
            ))}
          </ul>
        )}
    </li>
  );
}

function FixButton({ skill }: { skill: string }): JSX.Element {
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const createFix: UseMutationResult<Issue, Error, string> = useCreateFixIssue();
  const navigate: ReturnType<typeof useNavigate> = useNavigate();
  function confirm(): void {
    createFix.mutate(skill, { onSuccess: (issue: Issue): void => void navigate(issuePath(issue.number, "overview")) });
  }
  return (
    <>
      <button type="button" data-variant="primary" onClick={(): void => setIsAsking(true)}>실패 로그로 Skill 고치기</button>
      {isAsking
        ? (
          <ConfirmDialog
            title={`${skill} 스킬을 고치는 이슈를 만들까요?`}
            confirmLabel="이슈 만들기"
            isPending={createFix.isPending}
            onConfirm={confirm}
            onClose={(): void => setIsAsking(false)}
          >
            <p>
              마지막 결과의 실패 로그를 붙여 claude 라벨 이슈를 만들어요. Claude 는 스킬 파일만 고치고 사례는 건드리지 않아요.
              PR 이 열리면 claude-eval 이 같은 조건으로 다시 채점해 전후를 견줘요.
            </p>
            {createFix.isError ? <p role="alert">이슈를 만들지 못했어요. 토큰 권한을 확인해 주세요.</p> : null}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}

function SkillEval({ skill }: { skill: string }): JSX.Element {
  const historyQuery: UseQueryResult<readonly EvalPoint[], Error> = useGetEvalHistory(skill);
  const latestQuery: UseQueryResult<EvalSummary | null, Error> = useGetEvalLatest(skill);
  if (historyQuery.isPending || latestQuery.isPending) {
    return <QueryLoading />;
  }
  if (historyQuery.isError) {
    return <QueryErrorNotice error={historyQuery.error} />;
  }
  if (latestQuery.isError) {
    return <QueryErrorNotice error={latestQuery.error} />;
  }
  const history: readonly EvalPoint[] = historyQuery.data;
  const latest: EvalSummary | null = latestQuery.data;
  if (latest === null) {
    return <p className={styles.empty}>아직 결과가 없어요.</p>;
  }
  const hasFailures: boolean = latest.cases.some((evalCase: EvalCase) => evalCase.failures.length > 0);
  return (
    <>
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <h3>마지막 결과 <span className={styles.meta}><code>{latest.sha.slice(0, 7)}</code> · {latest.model} · 채점 {latest.judgeModel} · {latest.runs}회</span></h3>
          {hasFailures ? <FixButton skill={skill} /> : null}
        </div>
        {latest.partial ? <p className={styles.warn}>비용 한도나 인증 문제로 일부만 돈 결과예요.</p> : null}
        <ScoreCards latest={latest} previous={history.length > 1 ? history[history.length - 2] : undefined} />
      </section>
      <section className={styles.section}>
        <h3>사례</h3>
        <ul className={styles.cases}>
          {latest.cases.map((evalCase: EvalCase) => <CaseItem key={evalCase.name} evalCase={evalCase} />)}
        </ul>
      </section>
      <section className={styles.section}>
        <h3>점수 추이</h3>
        <HistoryTable history={history} />
      </section>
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
  const skill: string | undefined = searchParams.get("skill") ?? skills[0];
  return (
    <section>
      <PageHeader
        title="Eval"
        description="스킬을 평가 사례로 채점한 기록이에요. 기본 브랜치에 들어간 변경마다 쌓이고, PR 에서 점수가 떨어지면 claude-eval 체크가 병합을 막아요."
      >
        {skills.length > 1
          ? (
            <select aria-label="스킬" value={skill} onChange={(event): void => setSearchParams({ skill: event.target.value })}>
              {skills.map((name: string) => <option key={name} value={name}>{name}</option>)}
            </select>
          )
          : null}
      </PageHeader>
      {skill === undefined
        ? (
          <p className={styles.empty}>
            아직 결과가 없어요. 작업 저장소에 <code>.claude/evals/&lt;스킬&gt;</code> 사례와 <code>.github/workflows/claude-eval.yml</code> 을 두면
            기본 브랜치에 스킬 변경이 들어갈 때마다 결과가 쌓여요.
          </p>
        )
        : <SkillEval key={skill} skill={skill} />}
    </section>
  );
}
