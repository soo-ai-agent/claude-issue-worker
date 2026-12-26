import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import type { SkillsRepository } from "@/features/skills/types/skills-repository";
import { SkillChangeList } from "@/features/skills/components/skill-change-list";
import { type SkillsVersionCardView, useSkillsVersionCard } from "@/features/skills/hooks/use-skills-version-card";
import { VersionKind } from "@/features/skills/types/version-kind";
import { StatusTone } from "@/types/status-tone";
import styles from "./skills-card.module.css";

function badgeOf(view: SkillsVersionCardView, headSha: string): JSX.Element | null {
  if (view.followsOther) {
    return <StatusBadge tone={StatusTone.OK} label="따라가는 중" />;
  }
  if (headSha === "") {
    return null;
  }
  return <StatusBadge tone={view.isLatest ? StatusTone.OK : StatusTone.WAITING} label={view.isLatest ? "최신" : "새 버전 있음"} />;
}

function versionText(kind: VersionKind, pinnedRef: string, defaultBranch: string): string {
  if (pinnedRef === "") {
    return `기본 브랜치(${defaultBranch})`;
  }
  return kind === VersionKind.COMMIT ? pinnedRef.slice(0, 7) : pinnedRef;
}

interface SkillsVersionCardProps {
  readonly repo: string;
  // 설정 파일에 적힌 버전. 비어 있으면 기본 브랜치
  readonly pinnedRef: string;
  readonly skillsRepository: SkillsRepository;
}

/** 설정 파일에 저장된 버전과 기본 브랜치의 최신 커밋을 보여 주고, 최신으로 올립니다. */
export function SkillsVersionCard({ repo, pinnedRef, skillsRepository }: SkillsVersionCardProps): JSX.Element {
  const view: SkillsVersionCardView = useSkillsVersionCard(repo, pinnedRef, skillsRepository);
  const [isUpgrading, setIsUpgrading] = useState<boolean>(false);
  const { repository, headSha } = skillsRepository;

  function closeConfirm(): void {
    setIsUpgrading(false);
  }

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3>저장된 버전</h3>
        {badgeOf(view, headSha)}
      </div>
      <dl className={styles.facts}>
        <dt>지금 버전</dt>
        <dd title={pinnedRef}>{versionText(view.kind, pinnedRef, repository.default_branch)}</dd>
        <dt><span className="data">{repository.default_branch}</span> 최신</dt>
        <dd>{headSha === "" ? "커밋 없음" : headSha.slice(0, 7)}</dd>
      </dl>
      {view.followsOther
        ? (
          <p className={styles.description}>
            <span className="data">{pinnedRef}</span> 브랜치가 바뀌면 다음 실행부터 따라가요.
          </p>
        )
        : (
          <div className={styles.row}>
            <Button data-variant={view.followsDefault ? undefined : "primary"} disabled={!view.canUpgrade} onClick={(): void => setIsUpgrading(true)}>
              {view.followsDefault ? "최신 커밋으로 고정하기" : "최신으로 올리기"}
            </Button>
            <span className={styles.description} role="status">
              {/* 지금 버전과 최신 여부는 위 값과 배지가 보여 주니 저장 결과만 알린다 */}
              {view.isSaved ? ".github/claude.yml 에 커밋했어요." : null}
            </span>
          </div>
        )}
      {view.saveError === null ? null : <QueryErrorNotice error={view.saveError} />}
      {isUpgrading
        ? (
          <ConfirmDialog
            title={view.followsDefault ? "스킬을 최신 커밋으로 고정할까요?" : "스킬을 최신으로 올릴까요?"}
            confirmLabel={view.followsDefault ? "고정하기" : "올리기"}
            isPending={view.isSaving}
            onClose={closeConfirm}
            onConfirm={(): void => view.upgrade(closeConfirm)}
          >
            <SkillChangeList repo={repo} base={view.followsDefault ? "" : pinnedRef} head={headSha} />
            <p>CLAUDE_SKILLS_REF 를 <span className="data">{headSha.slice(0, 7)}</span> 로 바꿔 커밋해요. 다음 실행부터 이 버전의 스킬을 써요.</p>
          </ConfirmDialog>
        )
        : null}
    </section>
  );
}
