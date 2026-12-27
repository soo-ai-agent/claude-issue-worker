import type { ProjectTerm } from "@/features/skills/hooks/use-ontology-recommendation";
import { MatchReason } from "@/features/skills/types/match-reason";
import styles from "./ontology-view.module.css";

function makeReasonText(term: ProjectTerm) {
  switch (term.match.reason) {
    case MatchReason.ALWAYS:
      return "늘 붙어요";
    case MatchReason.DETECTED:
      return term.match.evidence.length === 0 ? (
        "찾았어요"
      ) : (
        <>
          근거: <span className="data">{term.match.evidence.join(", ")}</span>
        </>
      );
    case MatchReason.INHERITED:
      return term.viaLabel === null ? (
        "상위 용어예요"
      ) : (
        <>
          <span className="data">{term.viaLabel}</span> 의 상위 용어
        </>
      );
  }
}

export function ProjectTermItem({ term }: { term: ProjectTerm }) {
  return (
    <li className={styles.term}>
      <span className={styles.termChip}>{term.label}</span>
      <span className={styles.reason}>{makeReasonText(term)}</span>
    </li>
  );
}
