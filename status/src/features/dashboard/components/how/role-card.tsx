import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import type { Handoff, Role } from "@/config/engine";
import { CodeText } from "@/features/dashboard/components/how/code-text";
import { RoleHandoff } from "@/features/dashboard/components/how/role-handoff";
import styles from "./how.module.css";

export function RoleCard({ role }: { readonly role: Role }): JSX.Element {
  return (
    <Section title={role.name} id={role.key}>
      <p className={styles.trigger}><CodeText text={role.trigger} /></p>
      <details className={styles.detail}>
        <summary>하는 일 자세히</summary>
        <div className={styles.rows}>
          <h4 className={styles.rowTitle}>워크플로</h4>
          <p className={styles.rowBody}><code>{role.workflow}</code></p>
          <h4 className={styles.rowTitle}>하는 일</h4>
          <ol className={styles.rowBody}>
            {role.steps.map((step: string): JSX.Element => <li key={step}><CodeText text={step} /></li>)}
          </ol>
          <h4 className={styles.rowTitle}>넘겨줌</h4>
          {role.handoffs.length === 0
            ? <p className={styles.rowBody}>다른 역할에 넘기지 않아요.</p>
            : (
              <ul className={styles.handoffList}>
                {role.handoffs.map((handoff: Handoff): JSX.Element => <RoleHandoff key={handoff.when} handoff={handoff} />)}
              </ul>
            )}
        </div>
      </details>
    </Section>
  );
}
