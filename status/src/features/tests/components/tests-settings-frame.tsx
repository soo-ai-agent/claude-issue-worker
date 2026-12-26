import type { JSX, ReactNode } from "react";

import styles from "./tests.module.css";

export function TestsSettingsFrame({ children }: { readonly children: ReactNode }): JSX.Element {
  return <div className={`${styles.page} ${styles.narrow}`}>{children}</div>;
}
