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

interface UpgradeTexts {
  readonly button: string;
  readonly confirmTitle: string;
  readonly confirmLabel: string;
}

const PIN_TEXTS: UpgradeTexts = { button: "최신 커밋으로 고정하기", confirmTitle: "스킬을 최신 커밋으로 고정할까요?", confirmLabel: "고정하기" };
const UPGRADE_TEXTS: UpgradeTexts = { button: "최신으로 올리기", confirmTitle: "스킬을 최신으로 올릴까요?", confirmLabel: "올리기" };

function makeStatusBadge(view: SkillsVersionCardView, headSha: string): JSX.Element | null {
  if (view.followsOther) {
    return <StatusBadge tone={StatusTone.OK} label="따라가는 중" />;
  }
  if (headSha === "") {
    return null;
  }
  if (view.isLatest) {
    return <StatusBadge tone={StatusTone.OK} label="최신" />;
  }
  return <StatusBadge tone={StatusTone.WAITING} label="새 버전 있음" />;
}

function getVersionText(kind: VersionKind, pinnedRef: string, defaultBranch: string): string {
  if (pinnedRef === "") {
    return `기본 브랜치(${defaultBranch})`;
  }
  return kind === VersionKind.COMMIT ? pinnedRef.slice(0, 7) : pinnedRef;
}

interface SkillsVersionCardProps {
  readonly repo: string;
  readonly pinnedRef: string;
  readonly skillsRepository: SkillsRepository;
}

export function SkillsVersionCard({ repo, pinnedRef, skillsRepository }: SkillsVersionCardProps): JSX.Element {
  const view: SkillsVersionCardView = useSkillsVersionCard(repo, pinnedRef, skillsRepository);
  const [isUpgrading, setIsUpgrading] = useState<boolean>(false);
  const { repository, headSha } = skillsRepository;
  const texts: UpgradeTexts = view.followsDefault ? PIN_TEXTS : UPGRADE_TEXTS;

  function closeConfirm(): void {
    setIsUpgrading(false);
  }

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3>저장된 버전</h3>
        {makeStatusBadge(view, headSha)}
      </div>
      <dl className={styles.facts}>
        <dt>지금 버전</dt>
        <dd title={pinnedRef}>{getVersionText(view.kind, pinnedRef, repository.default_branch)}</dd>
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
              {texts.button}
            </Button>
            <span className={styles.description} role="status">
              {view.isSaved ? ".github/claude.yml 에 커밋했어요." : null}
            </span>
          </div>
        )}
      {view.saveError === null ? null : <QueryErrorNotice error={view.saveError} />}
      {isUpgrading
        ? (
          <ConfirmDialog
            title={texts.confirmTitle}
            confirmLabel={texts.confirmLabel}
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
