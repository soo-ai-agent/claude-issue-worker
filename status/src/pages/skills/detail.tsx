import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { SkillDetail } from "@/features/skills/components/skill-detail";

export function SkillDetailRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  // 주소에 그룹이나 이름이 없으면 빈 글자로 넘긴다. 빈 글자는 어느 스킬과도 맞지 않아 「없는 스킬」로 보인다
  const group: string = params.group ?? "";
  const name: string = params.name ?? "";

  // 다른 스킬로 옮겨 가면 key 로 지우기 결과(PR 주소, 오류)를 버린다
  return <SkillDetail key={`${group}/${name}`} group={group} name={name} />;
}
