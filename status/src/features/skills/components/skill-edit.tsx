import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { skillPath, TOKEN_PATH } from "@/config/paths";
import { SharedSkillEditor } from "@/features/skills/components/shared-skill-editor";
import { SkillNotFound } from "@/features/skills/components/skill-not-found";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { type SkillEditView, useSkillEdit } from "@/features/skills/hooks/use-skill-edit";

/** 고칠 스킬이 있고 쓸 수 있을 때만 고치는 칸을 그립니다. 아니면 까닭을 알립니다. */
export function SkillEdit({ group, name }: { group: string; name: string }): JSX.Element {
  const edit: SkillEditView = useSkillEdit(group, name);
  if (edit.status === "missing") {
    return <SkillNotFound />;
  }
  if (edit.status === "readonly") {
    return (
      <EmptyState
        title="지금 토큰으로는 스킬을 고칠 수 없어요."
        description="스킬 저장소에 쓰기 권한이 있는 토큰으로 바꾸면 고칠 수 있어요."
        action={<Link className="button" to={TOKEN_PATH}>토큰 바꾸기</Link>}
      />
    );
  }
  if (edit.status !== "success") {
    return <SkillsUnavailable view={edit} />;
  }
  return (
    <SharedSkillEditor
      repo={edit.repo}
      defaultBranch={edit.defaultBranch}
      skill={edit.skill}
      backTo={skillPath(edit.skill.group, edit.skill.name)}
    />
  );
}
