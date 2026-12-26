import type { JSX, ReactNode } from "react";

import styles from "./files.module.css";

// ponytail: 글을 읽기만 하는 대신 칸도 그리지 않는다. 새로 고치면 풀린다. 고치던 글은 이 기기에 저장돼 있다
/** 편집 칸의 코드를 받지 못했을 때 그 자리에 그리는 안내입니다. 편집 칸과 같은 props 를 받지만 쓰지 않아요. */
export function EditorMissing(_props: { readonly children?: ReactNode }): JSX.Element {
  return <p className={styles.missingNote} role="alert">편집 칸을 불러오지 못했어요. 화면을 새로 고쳐 주세요.</p>;
}
