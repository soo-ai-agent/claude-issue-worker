// 「스킬 › 분류」 화면. 용어집으로 스킬을 분류해, 이 저장소에 맞는 스킬 그룹을 추천하고 그래프로 보인다
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { ontologyInputsOptions } from "@/features/skills/api/ontology";
import { OntologyGraph } from "@/features/skills/components/ontology-graph";
import { OntologyRecommendation } from "@/features/skills/components/ontology-recommendation";
import styles from "@/features/skills/components/ontology-view.module.css";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { buildOntologyFromInputs } from "@/features/skills/utils/ontology";
import type { SharedSkill } from "@/features/skills/types";

export function SkillOntologyRoute() {
  const connected = useConnectedSkills();
  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  return (
    <Ontology repo={connected.repo} readRef={connected.readRef} sharedSkills={connected.skills} />
  );
}

interface OntologyProps {
  repo: string;
  readRef: string;
  sharedSkills: SharedSkill[];
}

function Ontology({ repo, readRef, sharedSkills }: OntologyProps) {
  const { groups } = useSkillsConnection();
  const inputsQuery = useQuery(ontologyInputsOptions(repo, readRef));
  const inputs = inputsQuery.data;
  // 분류는 오래 걸려서 재료가 바뀔 때만 다시 한다
  const ontology = useMemo(
    () => (inputs === undefined ? undefined : buildOntologyFromInputs(inputs, sharedSkills)),
    [inputs, sharedSkills],
  );

  if (inputsQuery.isLoadingError) {
    return <QueryErrorNotice error={inputsQuery.error} />;
  }
  if (ontology === undefined) {
    return <QueryLoading />;
  }
  const { vocabulary, skills, problems, recommendation } = ontology;
  return (
    <>
      {problems.length > 0 && (
        <Section title="먼저 확인할 것" description="용어집과 스킬이 어긋난 곳이에요.">
          <ul className={styles.problems}>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Section>
      )}
      {vocabulary === null ? (
        <NoVocabulary repo={repo} />
      ) : (
        <>
          <OntologyRecommendation
            vocabulary={vocabulary}
            recommendation={recommendation}
            currentGroups={groups}
          />
          <Section
            title="분류 그래프"
            description="작은 점을 누르면 그 스킬을 열어요."
            card={false}
          >
            <OntologyGraph
              vocabulary={vocabulary}
              skills={skills}
              recommendation={recommendation}
            />
          </Section>
        </>
      )}
    </>
  );
}

function NoVocabulary({ repo }: { repo: string }) {
  return (
    <EmptyState
      title="아직 용어집이 없어요."
      description={
        <>
          vocabulary.yml 을 스킬 저장소에 더하면 분류와 추천이 보여요. 형식은{" "}
          <a href={`https://github.com/${repo}#readme`} target="_blank" rel="noopener noreferrer">
            스킬 저장소 README(새 탭)
          </a>{" "}
          에 있어요.
        </>
      }
    />
  );
}
