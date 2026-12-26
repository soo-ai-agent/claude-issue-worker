import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { SkillDetail } from "@/features/skills/components/skill-detail";

export function SkillDetailRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  const group: string = params.group ?? "";
  const name: string = params.name ?? "";

  return <SkillDetail key={`${group}/${name}`} group={group} name={name} />;
}
