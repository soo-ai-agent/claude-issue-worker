import { useQuery, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { skillChangesOptions } from "@/features/skills/api/shared-skills";
import { NO_VERSIONS, skillsVersionsOptions, type SkillsVersions } from "@/features/skills/api/skill-sources";
import { useChangeSettings } from "@/features/skills/hooks/use-change-settings";
import { getVersionKind, isPinnedToCommit, shortenRef } from "@/features/skills/utils/skill-source";
import styles from "./skills-card.module.css";
import { type SkillsRepository, VersionKind, type VersionTag } from "@/features/skills/types";
import { StatusTone, type ChangedFile } from "@/types/shared";

interface VersionTexts {
  button: string;
  confirmTitle: string;
  confirmLabel: string;
}

const PIN_TEXTS: VersionTexts = {
  button: "최신 커밋으로 고정하기",
  confirmTitle: "스킬을 최신 커밋으로 고정할까요?",
  confirmLabel: "고정하기",
};
const UPGRADE_TEXTS: VersionTexts = {
  button: "최신으로 올리기",
  confirmTitle: "스킬을 최신으로 올릴까요?",
  confirmLabel: "올리기",
};

interface SkillsVersionCardProps {
  repo: string;
  pinnedRef: string;
  skillsRepository: SkillsRepository;
}

export function SkillsVersionCard({ repo, pinnedRef, skillsRepository }: SkillsVersionCardProps): JSX.Element {
  const saving: UseMutationResult<void, Error, Record<string, string>> = useChangeSettings();
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useQuery(skillsVersionsOptions(repo));
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const { repository, headSha }: SkillsRepository = skillsRepository;
  const defaultBranch: string = repository.default_branch;
  const hasCommits: boolean = headSha !== "";
  const { branches, tags }: SkillsVersions = versionsQuery.data ?? NO_VERSIONS;
  const tagNames: string[] = tags.map((tag: VersionTag): string => tag.name);
  const kind: VersionKind = getVersionKind(pinnedRef, defaultBranch, branches, tagNames);
  const isFollowingDefault: boolean = kind === VersionKind.DEFAULT;
  const isFollowingBranch: boolean = kind === VersionKind.BRANCH;
  const isPinnedToLatest: boolean = !isFollowingDefault && isPinnedToCommit(pinnedRef, headSha, tags);
  const isKindUnknown: boolean = kind === VersionKind.CUSTOM && versionsQuery.data === undefined;
  const isUpgradeOff: boolean = isPinnedToLatest || isKindUnknown || !hasCommits || saving.isPending;
  const texts: VersionTexts = isFollowingDefault ? PIN_TEXTS : UPGRADE_TEXTS;

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  function saveLatestVersion(): void {
    saving.mutate({ CLAUDE_SKILLS_REF: headSha }, { onSettled: closeConfirm });
  }

  const confirmBody: JSX.Element = isFollowingDefault ? (
    <p>지금은 기본 브랜치를 따라가요. 최신 커밋으로 고정하면 스킬 저장소가 바뀌어도 이 버전을 계속 써요.</p>
  ) : (
    <ChangeList repo={repo} base={pinnedRef} head={headSha} />
  );

  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3>저장된 버전</h3>
        {!isKindUnknown ? <VersionBadge isFollowingBranch={isFollowingBranch} isLatest={isFollowingDefault || isPinnedToLatest} hasCommits={hasCommits} /> : <></>}
      </div>
      <dl className={styles.facts}>
        <dt>지금 버전</dt>
        <dd title={pinnedRef}>{getVersionText(pinnedRef, defaultBranch)}</dd>
        <dt>
          <span className="data">{defaultBranch}</span> 최신
        </dt>
        <dd>{hasCommits ? headSha.slice(0, 7) : "커밋 없음"}</dd>
      </dl>
      {isFollowingBranch ? (
        <p className={styles.description}>
          <span className="data">{pinnedRef}</span> 브랜치가 바뀌면 다음 실행부터 따라가요.
        </p>
      ) : (
        <div className={styles.row}>
          <Button data-variant={isFollowingDefault ? undefined : "primary"} disabled={isUpgradeOff} onClick={(): void => setIsConfirming(true)}>
            {texts.button}
          </Button>
          <span className={styles.description} role="status">
            {saving.isSuccess && ".github/claude.yml 에 커밋했어요."}
          </span>
        </div>
      )}
      {isKindUnknown && versionsQuery.isLoadingError ? <QueryErrorNotice error={versionsQuery.error} /> : <></>}
      {saving.isError ? <QueryErrorNotice error={saving.error} /> : <></>}
      {isConfirming ? (
        <ConfirmDialog title={texts.confirmTitle} confirmLabel={texts.confirmLabel} isPending={saving.isPending} onClose={closeConfirm} onConfirm={saveLatestVersion}>
          {confirmBody}
          <p>
            CLAUDE_SKILLS_REF 를 <span className="data">{headSha.slice(0, 7)}</span> 로 바꿔 커밋해요. 다음 실행부터 이 버전의 스킬을 써요.
          </p>
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </section>
  );
}

interface VersionBadgeProps {
  isFollowingBranch: boolean;
  isLatest: boolean;
  hasCommits: boolean;
}

function VersionBadge({ isFollowingBranch, isLatest, hasCommits }: VersionBadgeProps): JSX.Element {
  if (isFollowingBranch) {
    return <StatusBadge tone={StatusTone.OK} label="따라가는 중" />;
  }
  if (!hasCommits) {
    return <></>;
  }
  if (isLatest) {
    return <StatusBadge tone={StatusTone.OK} label="최신" />;
  }
  return <StatusBadge tone={StatusTone.WAITING} label="새 버전 있음" />;
}

function getVersionText(pinnedRef: string, defaultBranch: string): string {
  if (pinnedRef === "") {
    return `기본 브랜치(${defaultBranch})`;
  }
  return shortenRef(pinnedRef);
}

function ChangeList({ repo, base, head }: { repo: string; base: string; head: string }): JSX.Element {
  const changesQuery: UseQueryResult<ChangedFile[], Error> = useQuery(skillChangesOptions(repo, base, head));
  if (changesQuery.isPending) {
    return <p role="status">바뀐 파일을 읽는 중이에요.</p>;
  }
  if (changesQuery.isLoadingError) {
    return <QueryErrorNotice error={changesQuery.error} />;
  }
  if (changesQuery.data.length === 0) {
    return <p>skills/ 아래에서 바뀐 파일이 없어요.</p>;
  }
  return (
    <ul className={styles.dataCode}>
      {changesQuery.data.map(
        (file: ChangedFile): JSX.Element => (
          <li key={file.filename}>
            {file.status} {file.filename}
          </li>
        ),
      )}
    </ul>
  );
}
