import type { Repository } from "@/types/github/repository";
import { type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { hasSameNames } from "@/features/skills/utils/shared-skills";
import styles from "./ontology-view.module.css";
import { MatchReason } from "@/features/skills/types/match-reason";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { Term } from "@/features/skills/types/term";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";
import { useGetRepository } from "@/hooks/use-get-repository";

interface OntologyRecommendationProps {
  vocabulary: Vocabulary;
  recommendation: Recommendation;
  currentGroups: string[];
}

export function OntologyRecommendation({ vocabulary, recommendation, currentGroups }: OntologyRecommendationProps): JSX.Element {
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  const save: UseMutationResult<void, Error, Record<string, string>> = useChangeSettings();
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const { projectTerms, groups }: Recommendation = recommendation;
  const isSame: boolean = hasSameNames(currentGroups, groups);
  const hasChange: boolean = !isSame && groups.length > 0;
  const canWrite: boolean = repositoryQuery.data?.permissions?.push === true;

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  function applyGroups(): void {
    save.mutate({ CLAUDE_SKILLS_GROUPS: groups.join(",") }, { onSettled: closeConfirm });
  }

  const applyAction: JSX.Element = <ApplyAction isChecking={repositoryQuery.isPending} canWrite={canWrite} isSaving={save.isPending} onClick={(): void => setIsConfirming(true)} />;

  return (
    <Section title="추천" description="이 저장소의 파일과 의존성을 보고 맞는 스킬 그룹을 추천해요." actions={hasChange ? applyAction : undefined}>
      <h4 className={styles.subTitle}>이 저장소에서 찾은 용어</h4>
      {projectTerms.length === 0 ? (
        <p className={styles.muted}>맞는 용어가 없어요.</p>
      ) : (
        <ul className={styles.terms}>
          {projectTerms.map(
            (match: TermMatch): JSX.Element => (
              <li key={match.termId} className={styles.term}>
                <span className={styles.termChip}>{getLabel(vocabulary.terms, match.termId)}</span>
                <span className={styles.reason}>
                  <MatchReasonText match={match} terms={vocabulary.terms} />
                </span>
              </li>
            ),
          )}
        </ul>
      )}
      <dl className={styles.groups}>
        <dt>추천 그룹</dt>
        <dd>
          <GroupChips groups={groups} empty="추천할 그룹이 없어요." />
        </dd>
        <dt>지금 설정</dt>
        <dd>
          <GroupChips groups={currentGroups} empty="비어 있어 모든 그룹을 실어요." />
        </dd>
      </dl>
      <p className={styles.status} role="status">
        {isSame ? <StatusBadge tone={StatusTone.OK} label="추천과 같아요" /> : <StatusBadge tone={StatusTone.WAITING} label="추천과 달라요" />}
        <span>
          추천 스킬 <span className={baseStyles.data}>{recommendation.skills.length}개</span> · 미분류 스킬 <span className={baseStyles.data}>{recommendation.unclassified.length}개</span>
        </span>
        {save.isSuccess ? <span>.github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요.</span> : <></>}
      </p>
      {save.isError ? <QueryErrorNotice error={save.error} /> : <></>}
      {isConfirming ? (
        <ConfirmDialog title="추천 그룹으로 바꿀까요?" confirmLabel="추천 그룹으로 바꾸기" isPending={save.isPending} onConfirm={applyGroups} onClose={closeConfirm}>
          <p>
            엔진이 싣는 스킬 그룹을 <span className={baseStyles.data}>{currentGroups.length === 0 ? "모든 그룹" : currentGroups.join(", ")}</span> 에서{" "}
            <span className={baseStyles.data}>{groups.join(", ")}</span> 로 바꿔요. .github/claude.yml 에 커밋하고, 다음 실행부터 적용돼요.
          </p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </Section>
  );
}

interface ApplyActionProps {
  isChecking: boolean;
  canWrite: boolean;
  isSaving: boolean;
  onClick: () => void;
}

function ApplyAction({ isChecking, canWrite, isSaving, onClick }: ApplyActionProps): JSX.Element {
  if (!isChecking && !canWrite) {
    return <span className={styles.muted}>읽기 전용 토큰이라 설정을 바꿀 수 없어요.</span>;
  }
  return (
    <Button data-variant="primary" disabled={isSaving || isChecking} onClick={onClick}>
      {isSaving ? "커밋하는 중…" : "추천 그룹으로 맞추기"}
    </Button>
  );
}

function MatchReasonText({ match, terms }: { match: TermMatch; terms: Term[] }): JSX.Element | "늘 붙어요" {
  if (match.reason === MatchReason.ALWAYS) {
    return "늘 붙어요";
  }
  if (match.reason === MatchReason.DETECTED) {
    return (
      <>
        근거: <span className={baseStyles.data}>{match.evidence.join(", ")}</span>
      </>
    );
  }
  return (
    <>
      <span className={baseStyles.data}>{getLabel(terms, match.viaTermId)}</span> 의 상위 용어
    </>
  );
}

function getLabel(terms: readonly Term[], termId: string): string {
  const term: Term | undefined = terms.find((item: Term): boolean => item.id === termId);
  return term === undefined ? termId : term.label;
}

function GroupChips({ groups, empty }: { groups: string[]; empty: string }): JSX.Element {
  if (groups.length === 0) {
    return <span className={styles.muted}>{empty}</span>;
  }
  return (
    <ul className={styles.chips}>
      {groups.map(
        (group: string): JSX.Element => (
          <li key={group} className={styles.chip}>
            <code className={baseStyles.data}>{group}</code>
          </li>
        ),
      )}
    </ul>
  );
}
