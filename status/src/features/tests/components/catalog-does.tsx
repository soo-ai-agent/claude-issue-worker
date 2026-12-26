import type { JSX } from "react";

import styles from "./test-catalog.module.css";

/** 「하는 일」의 단계와, 그 설명이 적힌 보고. 보고는 그 PR 의 코드로 쓴 것이라 출처를 같이 보인다 */
export function CatalogDoes({ steps, pr }: { readonly steps: readonly string[]; readonly pr: number | null }): JSX.Element {
  return (
    <div className={styles.does}>
      <span className={styles.label}>하는 일</span>
      {/* 단계에는 id 가 없고 같은 글이 두 번 올 수 있어 순서를 키로 쓴다. 단계는 끼거나 빠지지 않는다 */}
      <ol>{steps.map((step: string, index: number): JSX.Element => <li key={index}>{step}</li>)}</ol>
      {pr === null ? <></> : <span className={styles.source}>PR <span className="data-muted">#{pr}</span> 보고에서</span>}
    </div>
  );
}
