import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useMemo, type JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { ontologyInputsOptions } from "@/features/skills/api/ontology";
import { OntologyGraph } from "@/features/skills/components/ontology-graph";
import { OntologyRecommendation } from "@/features/skills/components/ontology-recommendation";
import styles from "@/features/skills/components/ontology-view.module.css";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { useConnectedSkills, type ConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { buildOntologyFromText, type Ontology } from "@/features/skills/utils/ontology";
import type { SharedSkill, OntologyInputs, ProjectSignals, SkillsUnavailableView } from "@/features/skills/types";

export function SkillOntologyRoute(): JSX.Element {
  const connected: SkillsUnavailableView | ConnectedSkills = useConnectedSkills();
  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  return <OntologyLoader repo={connected.repo} readRef={connected.readRef} sharedSkills={connected.skills} />;
}

interface OntologyLoaderProps {
  repo: string;
  readRef: string;
  sharedSkills: SharedSkill[];
}

function OntologyLoader({ repo, readRef, sharedSkills }: OntologyLoaderProps): JSX.Element {
  const inputsQuery: UseQueryResult<OntologyInputs, Error> = useQuery(ontologyInputsOptions(repo, readRef));
  if (inputsQuery.isPending) {
    return <QueryLoading />;
  }
  if (inputsQuery.isLoadingError) {
    return <QueryErrorNotice error={inputsQuery.error} />;
  }
  const { vocabularyFile, signals }: OntologyInputs = inputsQuery.data;
  if (vocabularyFile === null) {
    return <NoVocabulary repo={repo} />;
  }
  return <OntologyView vocabularyText={vocabularyFile.text} signals={signals} sharedSkills={sharedSkills} />;
}

interface OntologyViewProps {
  vocabularyText: string;
  signals: ProjectSignals;
  sharedSkills: SharedSkill[];
}

function OntologyView({ vocabularyText, signals, sharedSkills }: OntologyViewProps): JSX.Element {
  const { groups }: SkillsConnection = useSkillsConnection();
  const { vocabulary, skills, problems, recommendation }: Ontology = useMemo((): Ontology => buildOntologyFromText(vocabularyText, sharedSkills, signals), [vocabularyText, sharedSkills, signals]);
  return (
    <>
      {problems.length > 0 ? (
        <Section title="먼저 확인할 것" description="용어집과 스킬이 어긋난 곳이에요.">
          <ul className={styles.problems}>
            {problems.map(
              (problem: string): JSX.Element => (
                <li key={problem}>{problem}</li>
              ),
            )}
          </ul>
        </Section>
      ) : (
        <></>
      )}
      <OntologyRecommendation vocabulary={vocabulary} recommendation={recommendation} currentGroups={groups} />
      <Section title="분류 그래프" description="작은 점을 누르면 그 스킬을 열어요." card={false}>
        <OntologyGraph vocabulary={vocabulary} skills={skills} recommendation={recommendation} />
      </Section>
    </>
  );
}

function NoVocabulary({ repo }: { repo: string }): JSX.Element {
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
