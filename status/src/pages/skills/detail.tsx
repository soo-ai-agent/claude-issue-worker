import { useParams } from "react-router-dom";

import { SkillDetail } from "@/features/skills/components/skill-detail";

export function SkillDetailRoute() {
  const params = useParams();
  const group = params.group ?? "";
  const name = params.name ?? "";

  return <SkillDetail key={`${group}/${name}`} group={group} name={name} />;
}
