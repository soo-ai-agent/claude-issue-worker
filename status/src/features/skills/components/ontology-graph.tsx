import { useMemo, useState, type ChangeEvent, type JSX } from "react";
import { Link, useNavigate, type NavigateFunction } from "react-router";

import tableStyles from "@/components/ui/data-table.module.css";
import { getSkillPath } from "@/config/paths";
import { OntologyPicture } from "@/features/skills/components/ontology-picture";
import { makeOntologyDrawing, makeOntologyTermRows, type OntologyTermRow, type OntologyDrawing } from "@/features/skills/utils/ontology-drawing";
import { buildOntologyGraph, EdgeKind, type OntologyGraphData } from "@/features/skills/utils/ontology-graph";
import { makeOntologyLayout } from "@/features/skills/utils/ontology-layout";
import styles from "./ontology-graph.module.css";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { RecommendedSkill } from "@/features/skills/types/recommended-skill";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { TermMatch } from "@/features/skills/types/term-match";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import baseStyles from "@/components/ui/base.module.css";

const MAX_NODES: number = 300;

interface OntologyGraphProps {
  vocabulary: Vocabulary;
  skills: SkillNode[];
  recommendation: Recommendation;
}

export function OntologyGraph({ vocabulary, skills, recommendation }: OntologyGraphProps): JSX.Element {
  const navigate: NavigateFunction = useNavigate();
  const [isTermsOnly, setIsTermsOnly] = useState<boolean>(false);
  const projectTermIds: Set<string> = useMemo((): Set<string> => new Set(recommendation.projectTerms.map((match: TermMatch): string => match.termId)), [recommendation]);
  const drawing: OntologyDrawing = useMemo((): OntologyDrawing => {
    const recommended: RecommendedSkill[] = recommendation.skills;
    const graph: OntologyGraphData = buildOntologyGraph(vocabulary, skills, projectTermIds, recommended, isTermsOnly);
    return makeOntologyDrawing(graph, makeOntologyLayout(graph));
  }, [vocabulary, skills, projectTermIds, recommendation, isTermsOnly]);

  const skillCount: number = isTermsOnly ? 0 : skills.length;
  const nodeCount: number = vocabulary.terms.length + skillCount;
  const summary: string =
    `분류 그래프 — 용어 ${vocabulary.terms.length}개 중 이 저장소에 맞는 용어 ${projectTermIds.size}개, ` + `스킬 ${skills.length}개 중 추천 스킬 ${recommendation.skills.length}개`;

  function openSkill(skill: SkillNode): void {
    void navigate(getSkillPath(skill.group, skill.name));
  }

  return (
    <div className={styles.wrap}>
      {nodeCount > MAX_NODES ? (
        <p className={styles.tooLarge}>
          점이 <span className={baseStyles.data}>{nodeCount}개</span>로 많아 그래프를 그리지 않아요.
          {isTermsOnly ? " 아래 표로 보세요." : " 용어만 보기를 켜거나 아래 표로 보세요."}
        </p>
      ) : (
        <OntologyPicture drawing={drawing} summary={summary} onOpenSkill={openSkill} />
      )}
      <div className={styles.footer}>
        <Legend />
        {skills.length > 0 ? (
          <label className={styles.toggle}>
            <input type="checkbox" checked={isTermsOnly} onChange={(event: ChangeEvent<HTMLInputElement, HTMLInputElement>): void => setIsTermsOnly(event.target.checked)} />
            용어만 보기
          </label>
        ) : (
          <></>
        )}
      </div>
      <details className={styles.details}>
        <summary>표로 보기</summary>
        <TermTable rows={makeOntologyTermRows(vocabulary, skills, projectTermIds)} />
      </details>
    </div>
  );
}

function Legend(): JSX.Element {
  return (
    <ul className={styles.legend} aria-label="범례">
      <li>
        <span className={styles.swatch} data-kind="term" data-matched="true" />이 저장소의 용어
      </li>
      <li>
        <span className={styles.swatch} data-kind="term" />
        다른 용어
      </li>
      <li>
        <span className={styles.swatch} data-kind="skill" data-matched="true" />
        추천 스킬
      </li>
      <li>
        <span className={styles.swatch} data-kind="skill" />
        다른 스킬
      </li>
      <li>
        <span className={styles.line} data-kind={EdgeKind.IS_A} />
        상위 용어
      </li>
      <li>
        <span className={styles.line} data-kind={EdgeKind.APPLIES_TO} />
        스킬이 적은 용어
      </li>
      <li>
        <span className={styles.line} data-kind={EdgeKind.GROUP} />
        그룹 이름으로 대신함
      </li>
    </ul>
  );
}

function TermTable({ rows }: { rows: OntologyTermRow[] }): JSX.Element {
  return (
    <div className={tableStyles.scroll}>
      <table className={tableStyles.table}>
        <thead>
          <tr>
            <th scope="col">용어</th>
            <th scope="col">상위 용어</th>
            <th scope="col">스킬 수</th>
            <th scope="col">스킬</th>
            <th scope="col">이 저장소</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(
            (row: OntologyTermRow): JSX.Element => (
              <tr key={row.term.id}>
                <td>
                  {row.term.label} <code className={tableStyles.meta}>{row.term.id}</code>
                </td>
                <td>{row.parentLabels.length === 0 ? "-" : row.parentLabels.join(", ")}</td>
                <td>{row.skills.length}</td>
                <td className={tableStyles.wrap}>{row.skills.length === 0 ? "-" : <SkillLinks skills={row.skills} />}</td>
                <td>{row.isInProject ? "맞음" : "-"}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

function SkillLinks({ skills }: { skills: SkillNode[] }): JSX.Element {
  return (
    <ul className={styles.skillLinks}>
      {skills.map(
        (skill: SkillNode): JSX.Element => (
          <li key={`${skill.group}/${skill.name}`}>
            <Link to={getSkillPath(skill.group, skill.name)}>{skill.name}</Link>
          </li>
        ),
      )}
    </ul>
  );
}
