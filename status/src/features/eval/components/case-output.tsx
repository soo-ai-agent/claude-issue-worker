import type { JSX } from "react";

import { MarkdownView } from "@/components/ui/markdown";
import styles from "./case-drawer.module.css";

/** 스킬이 낸 답입니다. 마크다운(표, 목록, 코드)이라 그려서 보여요. 길면 상자 안에서 내려 봐요. */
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
