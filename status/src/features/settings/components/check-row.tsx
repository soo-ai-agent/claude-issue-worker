import type { JSX, ReactNode } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { StatusTone } from "@/types/status-tone";
import styles from "./settings.module.css";

interface CheckRowProps {
  readonly name: string;
  readonly path?: string;
  readonly detail?: ReactNode;
  readonly isOptional?: boolean;
  readonly tone: StatusTone;
  readonly label: string;
}

export function CheckRow({ name, path, detail, isOptional = false, tone, label }: CheckRowProps): JSX.Element {
  return (
    <li>
      <span className={styles.checkName}>
        <strong>{name}</strong>
        {isOptional ? <span className={styles.optional}>선택</span> : null}
        {path === undefined || tone === StatusTone.OK ? null : <span className={styles.code}>{path}</span>}
        {detail === undefined || tone === StatusTone.OK ? null : <span className={styles.checkDetail}>{detail}</span>}
      </span>
      <StatusBadge tone={tone} label={label} />
    </li>
  );
}
