import type { JSX } from "react";

import { Button } from "@/components/ui/button";
import { FixSkillDialog } from "@/features/eval/components/fix-skill-dialog";
import { type FixSkillDialogButtonView, useFixSkillDialogButton } from "@/features/eval/hooks/use-fix-skill-dialog-button";

/** 「실패 로그로 Skill 고치기」 버튼입니다. */
export function FixSkillDialogButton({ skill }: { readonly skill: string }): JSX.Element {
  const fix: FixSkillDialogButtonView = useFixSkillDialogButton(skill);
  return (
    <>
      <Button data-variant="primary" onClick={fix.open}>실패 로그로 Skill 고치기</Button>
      {fix.isOpen
        ? <FixSkillDialog skill={skill} isBlocked={fix.isBlocked} failure={fix.failure} unlabeledIssueNumber={fix.unlabeledIssueNumber} onConfirm={fix.confirm} onClose={fix.close} />
        : null}
    </>
  );
}
