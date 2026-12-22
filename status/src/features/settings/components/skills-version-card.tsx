import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import type { SkillFileChange, SkillsRepository } from "@/api/shared-skills";
import type { SkillsVersions } from "@/api/skill-sources";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { useChangeSettings } from "@/features/settings/hooks/use-change-settings";
import { useGetSkillChanges } from "@/features/settings/hooks/use-get-skill-changes";
import { useGetSkillsVersions } from "@/features/skills/hooks/use-get-skills-versions";
import { VersionKind, versionKindOf } from "@/features/skills/utils/skill-source";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/app/routes/settings/settings.module.css";

function ChangeList({ repo, base, head }: { repo: string; base: string; head: string }): JSX.Element {
  const changesQuery: UseQueryResult<readonly SkillFileChange[], Error> = useGetSkillChanges(repo, base, head);
  if (base === "") {
    return <p>지금은 기본 브랜치를 따라가요. 최신 커밋으로 고정하면 스킬 저장소가 바뀌어도 이 버전을 계속 써요.</p>;
  }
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
    <ul className={`${styles.code} data`}>
      {changesQuery.data.map((file: SkillFileChange) => <li key={file.filename}>{file.status} {file.filename}</li>)}
    </ul>
  );
}

/** 설정 파일에 저장된 버전과 기본 브랜치의 최신 커밋을 보여 주고, 최신으로 올립니다. */
export function SkillsVersionCard(props: { repo: string; pinnedRef: string; skillsRepository: SkillsRepository }): JSX.Element {
  const { repository, headSha } = props.skillsRepository;
  const save: UseMutationResult<void, Error, Readonly<Record<string, string>>> = useChangeSettings();
  const [isUpgrading, setIsUpgrading] = useState<boolean>(false);
  // 연결 카드의 버전 고르기와 같은 키라 한 번만 읽는다
  const versionsQuery: UseQueryResult<SkillsVersions, Error> = useGetSkillsVersions(props.repo);
  const kind: VersionKind = versionKindOf(
    props.pinnedRef, repository.default_branch, versionsQuery.data?.branches ?? [], versionsQuery.data?.tags ?? [],
  );
  // 버전을 비웠거나 기본 브랜치 이름을 적었으면 엔진이 실행마다 최신을 받는다. 이때 버튼은 올리기가 아니라 고정하기다
  const followsBranch: boolean = kind === VersionKind.DEFAULT;
  // 다른 브랜치도 엔진이 실행마다 그 브랜치의 최신을 받는다. 아래 버튼은 기본 브랜치의 커밋으로 덮어쓰므로 내밀지 않는다
  const followsOther: boolean = kind === VersionKind.BRANCH;
  const isLatest: boolean = followsBranch || props.pinnedRef === headSha;
  let badge: JSX.Element | null = null;
  if (followsOther) {
    badge = <StatusBadge tone={StatusTone.OK} label="따라가는 중" />;
  } else if (headSha !== "") {
    badge = <StatusBadge tone={isLatest ? StatusTone.OK : StatusTone.WAITING} label={isLatest ? "최신" : "새 버전 있음"} />;
  }
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3>저장된 버전</h3>
        {badge}
      </div>
      <p className={styles.description}>
        설정 파일에 저장된 저장소 <span className="data">{props.repo}</span> 기준이에요. 위에서 고르는 중인 값은 저장한 뒤에 여기 나타나요.
      </p>
      <dl className={styles.facts}>
        <dt>지금 버전</dt>
        <dd>{props.pinnedRef === "" ? `기본 브랜치(${repository.default_branch})` : props.pinnedRef}</dd>
        <dt><span className="data">{repository.default_branch}</span> 최신</dt>
        <dd>{headSha === "" ? "커밋 없음" : headSha.slice(0, 7)}</dd>
      </dl>
      {followsOther
        ? (
          <p className={styles.description}>
            <span className="data">{props.pinnedRef}</span> 줄기(브랜치)를 따라가는 중이에요. 스킬 저장소의 이 줄기가 바뀌면 다음 실행부터 따라가요.
            다른 버전으로 바꾸려면 위 「연결」에서 골라 주세요.
          </p>
        )
        : (
          <div className={styles.row}>
            <button
              type="button"
              data-variant={followsBranch ? undefined : "primary"}
              // 목록을 읽는 중에는 적힌 이름이 따라가는 줄기인지 아직 몰라 누르지 못하게 둔다
              disabled={(isLatest && !followsBranch) || headSha === "" || save.isPending || (kind === VersionKind.CUSTOM && versionsQuery.isPending)}
              onClick={(): void => setIsUpgrading(true)}
            >
              {followsBranch ? "최신 커밋으로 고정하기" : "최신으로 올리기"}
            </button>
            <span className={styles.description} role="status">
              {/* 지금 버전과 최신 여부는 위 값과 배지가 보여 주니 저장 결과만 알린다 */}
              {save.isSuccess ? ".github/claude.yml 에 커밋했어요." : null}
            </span>
          </div>
        )}
      {save.isError ? <QueryErrorNotice error={save.error} /> : null}
      {isUpgrading
        ? (
          <ConfirmDialog
            title={followsBranch ? "스킬을 최신 커밋으로 고정할까요?" : "스킬을 최신으로 올릴까요?"}
            confirmLabel={followsBranch ? "고정하기" : "올리기"}
            isPending={save.isPending}
            onClose={(): void => setIsUpgrading(false)}
            onConfirm={(): void => save.mutate({ CLAUDE_SKILLS_REF: headSha }, { onSettled: (): void => setIsUpgrading(false) })}
          >
            <ChangeList repo={props.repo} base={followsBranch ? "" : props.pinnedRef} head={headSha} />
            <p>CLAUDE_SKILLS_REF 를 <span className="data">{headSha.slice(0, 7)}</span> 로 바꿔 커밋해요. 다음 실행부터 이 버전의 스킬을 써요.</p>
          </ConfirmDialog>
        )
        : null}
    </section>
  );
}
