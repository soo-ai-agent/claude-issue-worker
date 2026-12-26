import type { JSX } from "react";

import type { ProjectTerm } from "@/features/skills/hooks/use-ontology-recommendation";
import { MatchReason } from "@/features/skills/types/match-reason";
import styles from "./ontology-view.module.css";

// 근거 파일·의존성과 거쳐 온 용어는 데이터라 데이터 색으로 감싼다
function reasonOf(term: ProjectTerm): JSX.Element | string {
  switch (term.match.reason) {
    case MatchReason.ALWAYS:
      return "늘 붙어요";
    case MatchReason.DETECTED:
      return term.match.evidence.length === 0 ? "찾았어요" : <>근거: <span className="data">{term.match.evidence.join(", ")}</span></>;
    case MatchReason.INHERITED:
      return term.viaLabel === null ? "상위 용어예요" : <><span className="data">{term.viaLabel}</span> 의 상위 용어</>;
  }
}

/** 이 저장소에서 찾은 용어 하나와, 왜 맞는지입니다. */
export function ProjectTermItem({ term }: { term: ProjectTerm }): JSX.Element {
  return (
    <li className={styles.term}>
      <span className={styles.termChip}>{term.label}</span>
      <span className={styles.reason}>{reasonOf(term)}</span>
    </li>
  );
}
