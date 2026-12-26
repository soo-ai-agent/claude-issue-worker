import type { ChangeEvent, JSX } from "react";

import tableStyles from "@/components/ui/data-table.module.css";
import { OntologyPicture } from "@/features/skills/components/ontology-picture";
import { OntologyTermRow } from "@/features/skills/components/ontology-term-row";
import { type OntologyGraphView, useOntologyGraph } from "@/features/skills/hooks/use-ontology-graph";
import type { Recommendation } from "@/features/skills/types/recommendation";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { Vocabulary } from "@/features/skills/types/vocabulary";
import type { OntologyTermRow as TermRow } from "@/features/skills/utils/ontology-drawing";
import { EdgeKind } from "@/features/skills/utils/ontology-graph";
import styles from "./ontology-graph.module.css";

interface OntologyGraphProps {
  readonly vocabulary: Vocabulary;
  readonly skills: readonly SkillNode[];
  readonly recommendation: Recommendation;
}

/** 용어를 큰 점, 스킬을 작은 점으로 그리고 is-a 와 applies-to 를 선으로 잇습니다. 이 저장소의 용어와 추천 스킬만 밝게 둡니다. */
export function OntologyGraph({ vocabulary, skills, recommendation }: OntologyGraphProps): JSX.Element {
  const view: OntologyGraphView = useOntologyGraph(vocabulary, skills, recommendation);
  return (
    <div className={styles.wrap}>
      {view.isTooLarge
        ? (
          <p className={styles.tooLarge}>
            점이 <span className="data">{view.nodeCount}개</span>로 많아 그래프를 그리지 않아요.
            {view.termsOnly ? " 아래 표로 보세요." : " 용어만 보기를 켜거나 아래 표로 보세요."}
          </p>
        )
        : <OntologyPicture drawing={view.drawing} summary={view.summary} onOpenSkill={view.openSkill} />}
      <div className={styles.footer}>
        <ul className={styles.legend} aria-label="범례">
          <li><span className={styles.swatch} data-kind="term" data-matched="true" />이 저장소의 용어</li>
          <li><span className={styles.swatch} data-kind="term" />다른 용어</li>
          <li><span className={styles.swatch} data-kind="skill" data-matched="true" />추천 스킬</li>
          <li><span className={styles.swatch} data-kind="skill" />다른 스킬</li>
          <li><span className={styles.line} data-kind={EdgeKind.IS_A} />상위 용어</li>
          <li><span className={styles.line} data-kind={EdgeKind.APPLIES_TO} />스킬이 적은 용어</li>
          <li><span className={styles.line} data-kind={EdgeKind.GROUP} />그룹 이름으로 대신함</li>
        </ul>
        {skills.length === 0
          ? null
          : (
            <label className={styles.toggle}>
              <input type="checkbox" checked={view.termsOnly} onChange={(event: ChangeEvent<HTMLInputElement>): void => view.changeTermsOnly(event.target.checked)} />
              용어만 보기
            </label>
          )}
      </div>
      <details className={styles.details}>
        <summary>표로 보기</summary>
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
              {view.rows.map((row: TermRow): JSX.Element => <OntologyTermRow key={row.term.id} row={row} />)}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
