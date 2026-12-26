import type { JSX, ReactNode } from "react";

import styles from "./files.module.css";

export function EditorMissing(_props: { readonly children?: ReactNode }): JSX.Element {
  return <p className={styles.missingNote} role="alert">편집 칸을 불러오지 못했어요. 화면을 새로 고쳐 주세요.</p>;
}
