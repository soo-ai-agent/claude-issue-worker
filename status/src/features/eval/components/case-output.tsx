import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import styles from "./case-drawer.module.css";

export function CaseOutput({ label, text }: { readonly label: string; readonly text: string }): JSX.Element {
  return (
    <div className={styles.output}>
      <h4>{label}</h4>
      {text === ""
        ? <p className={styles.muted}>남은 답이 없어요. 예전 결과에는 실패한 회차의 답만 남았어요.</p>
        : <div className={styles.answer} tabIndex={0} role="region" aria-label={label}><MarkdownView text={text} compact /></div>}
    </div>
  );
}
