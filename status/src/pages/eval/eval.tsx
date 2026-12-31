import type { ChangeEvent, JSX } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import { getAutomationSettingsPath, SETTINGS_SYSTEM_PATH } from "@/config/paths";
import { evalSkillsOptions } from "@/features/eval/api/eval";
import styles from "@/features/eval/components/eval-board.module.css";
import { RunEvalButton } from "@/features/eval/components/run-eval-button";
import { SkillEval } from "@/features/eval/components/skill-eval";

export function EvalRoute(): JSX.Element {
  const skillsQuery: UseQueryResult<string[], Error> = useQuery(evalSkillsOptions());
  const [searchParams, setSearchParams] = useSearchParams();

  if (skillsQuery.isPending) {
    return <QueryLoading />;
  }
  if (skillsQuery.isLoadingError) {
    return <QueryErrorNotice error={skillsQuery.error} />;
  }

  const skills: string[] = skillsQuery.data;
  const askedSkill: string | null = searchParams.get("skill");
  // 주소창의 값이 파일 경로가 되므로 목록에 있는 스킬만 받는다
  const skill: string | undefined = skills.find((name: string): boolean => name === askedSkill) ?? skills.at(0);

  return (
    <section className={styles.page}>
      <PageHeader title="Eval" description="스킬을 채점한 결과예요. PR 에서 점수가 떨어지면 병합이 막혀요.">
        {skills.length > 1 ? (
          <select aria-label="스킬" value={skill} onChange={(event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>): void => setSearchParams({ skill: event.target.value })}>
            {skills.map(
              (name: string): JSX.Element => (
                <option key={name} value={name}>
                  {name}
                </option>
              ),
            )}
          </select>
        ) : (
          <></>
        )}
        <Link className="button" to={getAutomationSettingsPath("eval")}>
          채점 설정
        </Link>
        <RunEvalButton />
      </PageHeader>
      {skill === undefined ? <NoEval /> : <SkillEval key={skill} skill={skill} />}
    </section>
  );
}

function NoEval(): JSX.Element {
  return (
    <EmptyState
      title="아직 Eval 결과가 없어요."
      description={
        <>
          평가 사례(<code>.claude/evals/&lt;스킬&gt;</code>)가 있으면 「Eval 돌리기」로 채울 수 있어요. Eval 을 돌리는 파일을 저장소에 넣었는지는 설치 점검에서 볼 수 있어요.
        </>
      }
      action={
        <>
          <Link className="button" to={SETTINGS_SYSTEM_PATH}>
            설치 점검 보기
          </Link>
          <a className="button" href={`${ENGINE_REPOSITORY_URL}/tree/main/template/.claude/evals/code-reviewer`} target="_blank" rel="noreferrer">
            사례 본보기 보기(새 탭)
          </a>
        </>
      }
    />
  );
}
