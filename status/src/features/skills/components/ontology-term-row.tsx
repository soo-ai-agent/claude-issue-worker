import type { JSX } from "react";
import { Link } from "react-router-dom";

import tableStyles from "@/components/ui/data-table.module.css";
import { skillPath } from "@/config/paths";
import type { SkillNode } from "@/features/skills/types/skill-node";
import type { OntologyTermRow as TermRow } from "@/features/skills/utils/ontology-drawing";
import styles from "./ontology-graph.module.css";

/** 분류 표의 용어 한 줄입니다. */
export function OntologyTermRow({ row }: { row: TermRow }): JSX.Element {
  return (
    <tr>
      <td>{row.term.label} <code className={tableStyles.meta}>{row.term.id}</code></td>
      <td>{row.parentLabels.length === 0 ? "-" : row.parentLabels.join(", ")}</td>
      <td>{row.skills.length}</td>
      <td className={tableStyles.wrap}>
        {row.skills.length === 0
          ? "-"
          : (
            <ul className={styles.skillLinks}>
              {row.skills.map((skill: SkillNode): JSX.Element => (
                <li key={`${skill.group}/${skill.name}`}><Link to={skillPath(skill.group, skill.name)}>{skill.name}</Link></li>
              ))}
            </ul>
          )}
      </td>
      <td>{row.isInProject ? "맞음" : "-"}</td>
    </tr>
  );
}
