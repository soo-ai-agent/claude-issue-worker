import { Button } from "@/components/ui/button";
import { FixSkillDialog } from "@/features/eval/components/fix-skill-dialog";
import { useFixSkillDialogButton } from "@/features/eval/hooks/use-fix-skill-dialog-button";

export function FixSkillDialogButton({ skill }: { skill: string }) {
  const fix = useFixSkillDialogButton(skill);
  return (
    <>
      <Button data-variant="primary" onClick={fix.open}>
        실패 로그로 Skill 고치기
      </Button>
      {fix.isOpen ? (
        <FixSkillDialog
          skill={skill}
          isBlocked={fix.isBlocked}
          failure={fix.failure}
          unlabeledIssueNumber={fix.unlabeledIssueNumber}
          onConfirm={fix.confirm}
          onClose={fix.close}
        />
      ) : null}
    </>
  );
}
