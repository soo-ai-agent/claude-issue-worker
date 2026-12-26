import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SkillsGroupPicker } from "@/features/skills/components/skills-group-picker";
import { VersionPicker } from "@/features/skills/components/version-picker";
import { type SkillsRepositoryCheckView, useSkillsRepositoryCheck } from "@/features/skills/hooks/use-skills-repository-check";
import styles from "./skills-card.module.css";

// 브라우저 토큰으로 읽혀도 엔진은 작업 저장소의 GITHUB_TOKEN 으로 받아, 비공개 저장소는 따로 토큰이 있어야 한다
const PRIVATE_NOTICE: string = "비공개 저장소예요. 작업 저장소의 Actions Secret 에 이 저장소를 읽을 수 있는 토큰을 "
  + "CLAUDE_SKILLS_TOKEN 으로 넣어야 엔진이 스킬을 받아요. 없으면 다음 실행부터 일꾼, 테스터, 리뷰어가 멈춰요.";

interface SkillsRepositoryCheckProps {
  readonly repo: string;
  readonly gitRef: string;
  // 설정 파일에 적힌 버전. 다른 저장소를 골랐으면 빈 글자
  readonly savedRef: string;
  readonly onRefChange: (ref: string) => void;
  readonly groups: readonly string[];
  readonly onGroupsChange: (groups: string[]) => void;
  readonly onCreated: () => void;
}

/** 고른 스킬 저장소를 확인한 결과입니다. 없으면 새로 만드는 버튼을, 있으면 버전과 그룹 고르기를 보여 줍니다. */
export function SkillsRepositoryCheck({ repo, gitRef, savedRef, onRefChange, groups, onGroupsChange, onCreated }: SkillsRepositoryCheckProps): JSX.Element {
  const check: SkillsRepositoryCheckView = useSkillsRepositoryCheck(repo);
  const [isConfirming, setIsConfirming] = useState<boolean>(false);

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  if (check.status === "pending") {
    return <></>;
  }
  if (check.status === "error") {
    return <QueryErrorNotice error={check.error} />;
  }
  if (check.status === "missing") {
    return (
      <>
        <div className={styles.row}>
          <Button disabled={check.isCreating} onClick={(): void => setIsConfirming(true)}>이 이름으로 새 스킬 저장소 만들기</Button>
        </div>
        {check.createError === null ? null : <QueryErrorNotice error={check.createError} />}
        {isConfirming
          ? (
            <ConfirmDialog
              title={`${repo} 를 만들까요?`}
              confirmLabel="만들기"
              isPending={check.isCreating}
              onClose={closeConfirm}
              onConfirm={(): void => check.create(onCreated, closeConfirm)}
            >
              <p>
                비공개 저장소를 만들고, 기본 브랜치에 구조를 설명하는 README.md 와 예시 스킬
                skills/common/example 을 올려요. 만든 뒤 이 저장소를 설정에 저장해요.
                토큰에 Administration 쓰기 권한이 있어야 해요.
              </p>
              <p className={styles.warn}>{PRIVATE_NOTICE}</p>
            </ConfirmDialog>
          )
          : null}
      </>
    );
  }
  return (
    <>
      {check.canWrite ? null : <p>읽기 전용 토큰이라 스킬을 고칠 수는 없어요.</p>}
      {check.isPrivate ? <p className={styles.warning}>{PRIVATE_NOTICE}</p> : null}
      {check.hasCommits
        ? (
          <>
            <VersionPicker repo={repo} defaultBranch={check.defaultBranch} saved={savedRef} value={gitRef} onChange={onRefChange} />
            <SkillsGroupPicker repo={repo} gitRef={gitRef === "" ? check.defaultBranch : gitRef} selected={groups} onChange={onGroupsChange} />
          </>
        )
        : null}
    </>
  );
}
