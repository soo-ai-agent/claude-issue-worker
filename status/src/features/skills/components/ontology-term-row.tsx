import { Link } from "react-router-dom";

import tableStyles from "@/components/ui/data-table.module.css";
import { getSkillPath } from "@/config/paths";
import type { OntologyTermRow as TermRow } from "@/features/skills/utils/ontology-drawing";
import styles from "./ontology-graph.module.css";

export function OntologyTermRow({ row }: { row: TermRow }) {
  return (
    <tr>
      <td>
        {row.term.label} <code className={tableStyles.meta}>{row.term.id}</code>
      </td>
      <td>{row.parentLabels.length === 0 ? "-" : row.parentLabels.join(", ")}</td>
      <td>{row.skills.length}</td>
      <td className={tableStyles.wrap}>
        {row.skills.length === 0 ? (
          "-"
        ) : (
          <ul className={styles.skillLinks}>
            {row.skills.map((skill) => (
              <li key={`${skill.group}/${skill.name}`}>
                <Link to={getSkillPath(skill.group, skill.name)}>{skill.name}</Link>
              </li>
            ))}
          </ul>
        )}
      </td>
      <td>{row.isInProject ? "맞음" : "-"}</td>
    </tr>
  );
}
