import { useParams } from "react-router-dom";

import { SkillEdit } from "@/features/skills/components/skill-edit";

export function SkillEditRoute() {
  const params = useParams();
  const group = params.group ?? "";
  const name = params.name ?? "";

  return <SkillEdit key={`${group}/${name}`} group={group} name={name} />;
}
