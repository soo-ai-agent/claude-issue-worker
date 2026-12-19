import type { UseMutationResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import type { SharedSkill, SkillChange } from "@/api/shared-skills";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { SkillPullLink } from "@/features/settings/components/skill-pull-link";
import { useChangeSharedSkill } from "@/features/settings/hooks/use-change-shared-skill";
import { rolesUsing, SkillAction } from "@/features/settings/utils/shared-skills";
import styles from "@styles/app/routes/settings/settings.module.css";

/** 스킬 폴더를 지우는 PR 을 올립니다. 늘 싣는 역할이 있으면 확인 창에서 알려 줍니다. */
export function SharedSkillDeleteButton(props: { repo: string; skill: SharedSkill; values: Readonly<Record<string, string>> }): JSX.Element {
  const save: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const roles: string[] = rolesUsing(props.values, props.skill.name);
  return (
    <>
      <button type="button" data-variant="danger" disabled={save.isPending || save.isSuccess} onClick={(): void => setIsDeleting(true)}>
        지우기
      </button>
      <SkillPullLink save={save} />
      {isDeleting
        ? (
          <ConfirmDialog
            title={`${props.skill.name} 스킬을 지울까요?`}
            confirmLabel="지우기 PR 올리기"
            isPending={save.isPending}
            onClose={(): void => setIsDeleting(false)}
            onConfirm={(): void => save.mutate(
              { repo: props.repo, action: SkillAction.DELETE, group: props.skill.group, name: props.skill.name, files: [] },
              { onSettled: (): void => setIsDeleting(false) },
            )}
          >
            <p>{props.skill.path} 폴더의 파일을 지우는 PR 을 올려요. 병합하고 버전을 올리기 전까지는 그대로 써요.</p>
            {roles.length === 0
              ? null
              : <p className={styles.warn}>{roles.join(", ")}에게 늘 싣는 스킬이에요. 역할별 스킬에서도 빼 주세요.</p>}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}
