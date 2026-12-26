import type { JSX, ReactNode } from "react";

import styles from "./tests.module.css";

/** E2E 테스트 설정 탭의 좁은 틀입니다. 화면이 테스터 상태, 설정 폼, 안내를 이 안에 배치해요. */
export function TestsSettingsFrame({ children }: { readonly children: ReactNode }): JSX.Element {
  return <div className={`${styles.page} ${styles.narrow}`}>{children}</div>;
}
