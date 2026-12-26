import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ProjectTermItem } from "@/features/skills/components/project-term-item";
import { SkillGroupChips } from "@/features/skills/components/skill-group-chips";
import { type OntologyRecommendationView, type ProjectTerm, useOntologyRecommendation } from "@/features/skills/hooks/use-ontology-recommendation";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import { StatusTone } from "@/types/status-tone";
import styles from "./ontology-view.module.css";

function makeApplyAction(view: OntologyRecommendationView, openConfirm: () => void): JSX.Element | undefined {
  if (view.buttonState === "hidden") {
    return undefined;
  }
  if (view.buttonState === "readonly") {
    return <span className={styles.muted}>읽기 전용 토큰이라 설정을 바꿀 수 없어요.</span>;
  }
  return (
    <Button data-variant="primary" disabled={view.isSaving || view.buttonState === "waiting"} onClick={openConfirm}>
      {view.isSaving ? "커밋하는 중…" : "추천 그룹으로 맞추기"}
    </Button>
  );
}

interface OntologyRecommendationProps {
  readonly vocabulary: Vocabulary;
  readonly recommendation: Recommendation;
  readonly currentGroups: readonly string[];
}

export function OntologyRecommendation({ vocabulary, recommendation, currentGroups }: OntologyRecommendationProps): JSX.Element {
  const view: OntologyRecommendationView = useOntologyRecommendation(vocabulary, recommendation, currentGroups);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  return (
    <Section
      title="추천"
      description="이 저장소의 파일과 의존성을 보고 맞는 스킬 그룹을 추천해요."
      actions={makeApplyAction(view, (): void => setIsConfirming(true))}
    >
      <h4 className={styles.subTitle}>이 저장소에서 찾은 용어</h4>
      {view.projectTerms.length === 0
        ? <p className={styles.muted}>맞는 용어가 없어요.</p>
        : (
          <ul className={styles.terms}>
            {view.projectTerms.map((term: ProjectTerm): JSX.Element => <ProjectTermItem key={term.match.termId} term={term} />)}
          </ul>
        )}
      <dl className={styles.groups}>
        <dt>추천 그룹</dt>
        <dd><SkillGroupChips groups={recommendation.groups} empty="추천할 그룹이 없어요." /></dd>
        <dt>지금 설정</dt>
        <dd><SkillGroupChips groups={currentGroups} empty="비어 있어 모든 그룹을 실어요." /></dd>
      </dl>
      <p className={styles.status} role="status">
        {view.isSame
          ? <StatusBadge tone={StatusTone.OK} label="추천과 같아요" />
          : <StatusBadge tone={StatusTone.WAITING} label="추천과 달라요" />}
        <span>
          추천 스킬 <span className="data">{recommendation.skills.length}개</span> · 미분류 스킬{" "}
          <span className="data">{recommendation.unclassified.length}개</span>
        </span>
        {view.isSaved ? <span>.github/claude.yml 에 커밋했어요. 다음 실행부터 적용돼요.</span> : null}
      </p>
      {view.saveError === null ? null : <QueryErrorNotice error={view.saveError} />}
      {isConfirming
        ? (
          <ConfirmDialog
            title="추천 그룹으로 바꿀까요?"
            confirmLabel="추천 그룹으로 바꾸기"
            isPending={view.isSaving}
            onConfirm={(): void => view.apply(closeConfirm)}
            onClose={closeConfirm}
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
