import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import type { EngineLabel, Handoff } from "@/config/engine";
import { CodeText } from "@/features/dashboard/components/how/code-text";
import { TONE_BY_LABEL } from "@/features/dashboard/utils/label-tone";
import { roleName } from "@/features/dashboard/utils/role-name";
import styles from "./how.module.css";

/** 역할이 일을 넘기는 조건 하나입니다. 언제 -> 붙는 라벨 -> 다음 역할 순서예요. */
export function RoleHandoff({ handoff }: { readonly handoff: Handoff }): JSX.Element {
  return (
    <li className={styles.handoff}>
      <CodeText text={handoff.when} />
      <span aria-hidden="true">→</span>
      <span className="sr-only">붙는 라벨:</span>
      {handoff.labels.length === 0
        ? <span className={styles.none}>라벨 없음</span>
        : handoff.labels.map((label: EngineLabel): JSX.Element => <StatusBadge key={label} tone={TONE_BY_LABEL[label]} label={label} />)}
      <span aria-hidden="true">→</span>
      <span className="sr-only">다음:</span>
      <strong>{roleName(handoff.next)}</strong>
    </li>
  );
}
