import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { SkillEdit } from "@/features/skills/components/skill-edit";

export function SkillEditRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  const group: string = params.group ?? "";
  const name: string = params.name ?? "";

  return <SkillEdit key={`${group}/${name}`} group={group} name={name} />;
}
