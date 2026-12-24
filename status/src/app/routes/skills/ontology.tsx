import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useMemo, useState } from "react";
import { type NavigateFunction, useNavigate, useOutletContext } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { skillPath } from "@/config/dashboard";
import { SkillsGate } from "@/features/settings/components/skills-gate";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";
import { OntologyGraph } from "@/features/skills/components/ontology-graph";
import { useGetOntology } from "@/features/skills/hooks/use-get-ontology";
import {
  MatchReason, type Ontology, type Recommendation, type SkillNode, type Term, type TermMatch,
} from "@/features/skills/types/ontology";
import type { Repository } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/app/routes/skills/ontology.module.css";

// 근거 파일·의존성과 거쳐 온 용어는 데이터라 데이터 색으로 감싼다
function reasonOf(match: TermMatch, labelOf: ReadonlyMap<string, string>): JSX.Element | string {
  switch (match.reason) {
    case MatchReason.ALWAYS:
      return "늘 붙어요";
    case MatchReason.DETECTED:
      return match.evidence.length === 0 ? "찾았어요" : <>근거: <span className="data">{match.evidence.join(", ")}</span></>;
    case MatchReason.INHERITED:
      return match.via === null ? "상위 용어예요" : <><span className="data">{labelOf.get(match.via) ?? match.via}</span> 의 상위 용어</>;
  }
}

function GroupList({ groups, empty }: { groups: readonly string[]; empty: string }): JSX.Element {
  if (groups.length === 0) {
    return <span className={styles.muted}>{empty}</span>;
  }
  return (
    <ul className={styles.chips}>
      {groups.map((group: string) => <li key={group} className={styles.chip}><code className="data">{group}</code></li>)}
    </ul>
  );
}

function RecommendationSection(
  { recommendation, labelOf, currentGroups }: {
    recommendation: Recommendation;
    labelOf: ReadonlyMap<string, string>;
    currentGroups: readonly string[];
  },
): JSX.Element {
  // 설정은 작업 저장소의 .github/claude.yml 에 커밋하므로 작업 저장소에 쓸 수 있어야 한다
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const isSame: boolean = [...currentGroups].sort().join(",") === recommendation.groups.join(",");
  const canWrite: boolean = repositoryQuery.data?.permissions?.push === true;
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  let action: JSX.Element | null = null;
  if (!isSame && recommendation.groups.length > 0) {
    action = canWrite || repositoryQuery.isPending
      ? (
        <button
          type="button"
          data-variant="primary"
          disabled={save.isPending || !canWrite}
          onClick={(): void => setIsConfirming(true)}
        >
          {save.isPending ? "커밋하는 중…" : "추천 그룹으로 맞추기"}
        </button>
      )
      : <span className={styles.muted}>지금 토큰은 이 작업 저장소에 쓸 수 없어 설정을 바꿀 수 없어요.</span>;
  }
  return (
    <Section
      title="추천"
      description="이 작업 저장소의 파일과 의존성으로 용어를 찾고, 그 용어에 맞는 스킬이 든 그룹을 엔진이 싣게 추천해요."
      actions={action ?? undefined}
    >
      <h4 className={styles.subTitle}>이 저장소에서 찾은 용어</h4>
      {recommendation.projectTerms.length === 0
        ? <p className={styles.muted}>맞는 용어가 없어요.</p>
        : (
          <ul className={styles.terms}>
            {recommendation.projectTerms.map((match: TermMatch) => (
              <li key={match.termId} className={styles.term}>
                <span className={styles.termChip}>{labelOf.get(match.termId) ?? match.termId}</span>
                <span className={styles.reason}>{reasonOf(match, labelOf)}</span>
              </li>
            ))}
          </ul>
        )}
      <dl className={styles.groups}>
        <dt>추천 그룹</dt>
        <dd><GroupList groups={recommendation.groups} empty="추천할 그룹이 없어요." /></dd>
        <dt>지금 설정(CLAUDE_SKILLS_GROUPS)</dt>
        <dd><GroupList groups={currentGroups} empty="비어 있어 모든 그룹을 실어요." /></dd>
      </dl>
      <p className={styles.status} role="status">
        <StatusBadge tone={isSame ? StatusTone.OK : StatusTone.WAITING} label={isSame ? "추천과 같아요" : "추천과 달라요"} />
        <span>
          추천 스킬 <span className="data">{recommendation.skills.length}개</span> · 미분류 스킬{" "}
          <span className="data">{recommendation.unclassified.length}개</span>
        </span>
        {save.isSuccess ? <span>.github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요.</span> : null}
      </p>
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
      {isConfirming
        ? (
          <ConfirmDialog
            title="추천 그룹으로 바꿀까요?"
            confirmLabel="추천 그룹으로 바꾸기"
            isPending={save.isPending}
            onConfirm={(): void => save.mutate(
              { CLAUDE_SKILLS_GROUPS: recommendation.groups.join(",") },
              { onSettled: (): void => setIsConfirming(false) },
            )}
            onClose={(): void => setIsConfirming(false)}
          >
            <p>
              엔진이 싣는 스킬 그룹을{" "}
              <span className="data">{currentGroups.length === 0 ? "모든 그룹" : currentGroups.join(", ")}</span> 에서{" "}
              <span className="data">{recommendation.groups.join(", ")}</span> 로 바꿔요.
              .github/claude.yml 에 커밋하고, 다음 실행부터 적용돼요.
            </p>
          </ConfirmDialog>
        )
        : null}
    </Section>
  );
}

function OntologyBody({ connected, outlet }: { connected: ConnectedSkills; outlet: SkillsOutlet }): JSX.Element {
  const navigate: NavigateFunction = useNavigate();
  const ontologyQuery: UseQueryResult<Ontology, Error> = useGetOntology(outlet.source);
  const ontology: Ontology | undefined = ontologyQuery.data;
  const labelOf: Map<string, string> = new Map((ontology?.vocabulary?.terms ?? []).map((term: Term) => [term.id, term.label]));
  // 그래프(OntologyGraph)가 이 값을 배치 계산의 의존성으로 써서, 같은 분류면 같은 Set 을 넘긴다
  const projectTermIds: Set<string> = useMemo(
    () => new Set((ontology?.recommendation.projectTerms ?? []).map((match: TermMatch) => match.termId)),
    [ontology],
  );
  if (ontologyQuery.isPending) {
    return <QueryLoading />;
  }
  if (ontologyQuery.isLoadingError) {
    return <QueryErrorNotice error={ontologyQuery.error} />;
  }
  const { vocabulary, skills, problems, recommendation } = ontologyQuery.data;
  return (
    <>
      {problems.length === 0
        ? null
        : (
          <Section title="먼저 확인할 것" description="용어집과 스킬이 어긋난 곳이에요. 스킬 저장소의 PR 검사도 같은 규칙으로 막아요.">
            <ul className={styles.problems}>
              {/* 같은 문제가 여러 번 나와도 한 번만 보여 준다 */}
              {[...new Set(problems)].map((problem: string) => <li key={problem}>{problem}</li>)}
            </ul>
          </Section>
        )}
      {vocabulary === null
        ? (
          <EmptyState
            title="아직 용어집이 없어요."
            description={(
              <>
                vocabulary.yml 을 스킬 저장소에 더하면 분류와 추천이 보여요. 형식은{" "}
                <a href={`https://github.com/${connected.repo}#readme`} target="_blank" rel="noopener noreferrer">스킬 저장소 README(새 탭)</a>
                {" "}에 있어요.
              </>
            )}
          />
        )
        : (
          <>
            <RecommendationSection recommendation={recommendation} labelOf={labelOf} currentGroups={outlet.source.groups} />
            <Section
              title="분류 그래프"
              description="큰 점은 용어, 작은 점은 스킬이에요. 작은 점을 누르거나 아래 「표로 보기」에서 스킬 이름을 누르면 스킬 상세로 가요."
              card={false}
            >
              <OntologyGraph
                vocabulary={vocabulary}
                skills={skills}
                projectTermIds={projectTermIds}
                recommended={recommendation.skills}
                onOpenSkill={(skill: SkillNode): void => {
                  void navigate(skillPath(skill.group, skill.name));
                }}
              />
            </Section>
          </>
        )}
    </>
  );
}

export function SkillOntologyRoute(): JSX.Element {
  const outlet: SkillsOutlet = useOutletContext<SkillsOutlet>();
  return (
    <SkillsGate outlet={outlet}>
      {(connected: ConnectedSkills) => <OntologyBody connected={connected} outlet={outlet} />}
    </SkillsGate>
  );
}
