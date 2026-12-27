import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { OntologyGraph } from "@/features/skills/components/ontology-graph";
import { OntologyRecommendation } from "@/features/skills/components/ontology-recommendation";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { useOntologyView } from "@/features/skills/hooks/use-ontology-view";
import styles from "./ontology-view.module.css";

export function OntologyView() {
  const view = useOntologyView();
  if (view.status !== "success") {
    return <SkillsUnavailable view={view} />;
  }
  const { vocabulary, skills, problems, recommendation } = view.ontology;
  return (
    <>
      {problems.length === 0 ? null : (
        <Section title="먼저 확인할 것" description="용어집과 스킬이 어긋난 곳이에요.">
          <ul className={styles.problems}>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </Section>
      )}
      {vocabulary === null ? (
        <EmptyState
          title="아직 용어집이 없어요."
          description={
            <>
              vocabulary.yml 을 스킬 저장소에 더하면 분류와 추천이 보여요. 형식은{" "}
              <a
                href={`https://github.com/${view.repo}#readme`}
                target="_blank"
                rel="noopener noreferrer"
              >
                스킬 저장소 README(새 탭)
              </a>{" "}
              에 있어요.
            </>
          }
        />
      ) : (
        <>
          <OntologyRecommendation
            vocabulary={vocabulary}
            recommendation={recommendation}
            currentGroups={view.currentGroups}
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
