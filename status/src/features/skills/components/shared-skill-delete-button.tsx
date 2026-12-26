import { type JSX, useState } from "react";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import { type SharedSkillDeleteButtonView, useSharedSkillDeleteButton } from "@/features/skills/hooks/use-shared-skill-delete-button";
import styles from "./skills-card.module.css";

/** 스킬 폴더를 지우는 PR 을 올립니다. 늘 싣는 역할이 있으면 확인 창에서 알려 줍니다. */
export function SharedSkillDeleteButton({ repo, skill, values }: { repo: string; skill: SharedSkill; values: Readonly<Record<string, string>> }): JSX.Element {
  const deletion: SharedSkillDeleteButtonView = useSharedSkillDeleteButton(repo, skill, values);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  function closeConfirm(): void {
    setIsDeleting(false);
  }

  return (
    <>
      <Button
        data-variant="danger"
        disabled={deletion.state.status === "pending" || deletion.state.status === "success"}
        onClick={(): void => setIsDeleting(true)}
      >
        지우기
      </Button>
      <SkillPullLink state={deletion.state} />
      {isDeleting
        ? (
          <ConfirmDialog
            title={`${skill.name} 스킬을 지울까요?`}
            confirmLabel="지우기 PR 올리기"
            isPending={deletion.state.status === "pending"}
            onClose={closeConfirm}
            onConfirm={(): void => deletion.remove(closeConfirm)}
          >
            <p>{skill.path} 폴더의 파일을 지우는 PR 을 올려요. 병합하고 버전을 올리기 전까지는 그대로 써요.</p>
            {deletion.roles.length === 0
              ? null
              : <p className={styles.warn}>{deletion.roles.join(", ")}에게 늘 싣는 스킬이에요. 역할별 스킬에서도 빼 주세요.</p>}
          </ConfirmDialog>
        )
        : null}
    </>
  );
}
