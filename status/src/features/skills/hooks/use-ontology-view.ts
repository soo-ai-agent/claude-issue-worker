import type { UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";

import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useGetOntologyInputs } from "@/features/skills/hooks/use-get-ontology-inputs";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { ConnectedSkillsView } from "@/features/skills/types/connected-skills-view";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { Ontology } from "@/features/skills/types/ontology";
import type { OntologyInputs } from "@/features/skills/types/ontology-inputs";
import type { SkillsConnection } from "@/features/skills/types/skills-connection";
import { ontologyOf } from "@/features/skills/utils/ontology";

export type OntologyViewState =
  | SkillsUnavailableView
  | {
    readonly status: "success";
    readonly repo: string;
    readonly ontology: Ontology;
    // 설정 파일에 지금 적힌 스킬 그룹. 비어 있으면 모든 그룹을 싣는다
    readonly currentGroups: readonly string[];
  };

/** 공유 스킬 저장소의 용어집과 스킬, 작업 저장소의 근거로 분류와 추천을 만듭니다. */
export function useOntologyView(): OntologyViewState {
  const connection: SkillsConnection = useSkillsConnection();
  const skills: ConnectedSkillsView = useConnectedSkills();
  // 저장소 이름이 빈 글자면 조회가 나가지 않는다
  const inputsQuery: UseQueryResult<OntologyInputs, Error> = useGetOntologyInputs(
    skills.status === "success" ? skills.connected.repo : "",
    skills.status === "success" ? skills.connected.readRef : "",
  );
  const inputs: OntologyInputs | undefined = inputsQuery.data;
  const sharedSkills: readonly SharedSkill[] | null = skills.status === "success" ? skills.connected.skills : null;
  // 그래프(use-ontology-graph)의 배치 계산이 이 값을 의존성으로 쓴다. 재료나 스킬이 바뀔 때만 새로 만든다
  const ontology: Ontology | null = useMemo(
    (): Ontology | null => (inputs === undefined || sharedSkills === null ? null : ontologyOf(inputs, sharedSkills)),
    [inputs, sharedSkills],
  );

  if (skills.status !== "success") {
    return skills;
  }
  // 한 번도 받지 못하고 실패했다
  if (inputsQuery.isLoadingError) {
    return { status: "error", error: inputsQuery.error };
  }
  // 아직 받는 중이다
  if (ontology === null) {
    return { status: "pending" };
  }
  return { status: "success", repo: skills.connected.repo, ontology: ontology, currentGroups: connection.source.groups };
}
