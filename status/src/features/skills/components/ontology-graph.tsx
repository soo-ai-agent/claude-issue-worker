// 「분류」 화면의 그래프. 용어와 스킬이 어떻게 이어졌는지 그림과 표로 보인다
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import tableStyles from "@/components/ui/data-table.module.css";
import { getSkillPath } from "@/config/paths";
import { OntologyPicture } from "@/features/skills/components/ontology-picture";
import {
  makeOntologyDrawing,
  makeOntologyTermRows,
  type OntologyTermRow,
} from "@/features/skills/utils/ontology-drawing";
import { buildOntologyGraph, EdgeKind } from "@/features/skills/utils/ontology-graph";
import { layoutOntology } from "@/features/skills/utils/ontology-layout";
import styles from "./ontology-graph.module.css";
import type { Recommendation, SkillNode, Vocabulary } from "@/features/skills/types";

// 점이 이보다 많으면 그림 없이 표만 보인다
const MAX_NODES = 300;

interface OntologyGraphProps {
  vocabulary: Vocabulary;
  skills: SkillNode[];
  recommendation: Recommendation;
}

export function OntologyGraph({ vocabulary, skills, recommendation }: OntologyGraphProps) {
  const navigate = useNavigate();
  const [termsOnly, setTermsOnly] = useState(false);
  const projectTermIds = useMemo(
    () => new Set(recommendation.projectTerms.map((match) => match.termId)),
    [recommendation],
  );
  // 자리 계산은 오래 걸려서 재료가 바뀔 때만 다시 한다
  const drawing = useMemo(() => {
    const recommended = recommendation.skills;
    const graph = buildOntologyGraph(vocabulary, skills, projectTermIds, recommended, termsOnly);
    return makeOntologyDrawing(graph, layoutOntology(graph));
  }, [vocabulary, skills, projectTermIds, recommendation, termsOnly]);

  const nodeCount = termsOnly ? vocabulary.terms.length : vocabulary.terms.length + skills.length;
  const summary =
    `분류 그래프 — 용어 ${vocabulary.terms.length}개 중 이 저장소에 맞는 용어 ${projectTermIds.size}개, ` +
    `스킬 ${skills.length}개 중 추천 스킬 ${recommendation.skills.length}개`;

  function openSkill(skill: SkillNode) {
    void navigate(getSkillPath(skill.group, skill.name));
  }

  return (
    <div className={styles.wrap}>
      {nodeCount > MAX_NODES ? (
        <p className={styles.tooLarge}>
          점이 <span className="data">{nodeCount}개</span>로 많아 그래프를 그리지 않아요.
          {termsOnly ? " 아래 표로 보세요." : " 용어만 보기를 켜거나 아래 표로 보세요."}
        </p>
      ) : (
        <OntologyPicture drawing={drawing} summary={summary} onOpenSkill={openSkill} />
      )}
      <div className={styles.footer}>
        <Legend />
        {skills.length > 0 && (
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={termsOnly}
              onChange={(event) => setTermsOnly(event.target.checked)}
            />
            용어만 보기
          </label>
        )}
      </div>
      <details className={styles.details}>
        <summary>표로 보기</summary>
        <TermTable rows={makeOntologyTermRows(vocabulary, skills, projectTermIds)} />
      </details>
    </div>
  );
}

function Legend() {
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

function TermTable({ rows }: { rows: OntologyTermRow[] }) {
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
          {rows.map((row) => (
            <tr key={row.term.id}>
              <td>
                {row.term.label} <code className={tableStyles.meta}>{row.term.id}</code>
              </td>
              <td>{row.parentLabels.length === 0 ? "-" : row.parentLabels.join(", ")}</td>
              <td>{row.skills.length}</td>
              <td className={tableStyles.wrap}>
                {row.skills.length === 0 ? "-" : <SkillLinks skills={row.skills} />}
              </td>
              <td>{row.isInProject ? "맞음" : "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SkillLinks({ skills }: { skills: SkillNode[] }) {
  return (
    <ul className={styles.skillLinks}>
      {skills.map((skill) => (
        <li key={`${skill.group}/${skill.name}`}>
          <Link to={getSkillPath(skill.group, skill.name)}>{skill.name}</Link>
        </li>
      ))}
    </ul>
  );
}
