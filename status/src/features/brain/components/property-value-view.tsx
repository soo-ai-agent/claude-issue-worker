import type { JSX } from "react";

import type { PropertyValue } from "@/features/brain/types/property-value";
import styles from "./note-view.module.css";

/** 노트 속성의 값 하나를 그립니다. 목록이면 칩으로, 태그면 # 을 붙여요. */
export function PropertyValueView({name, value}: { name: string; value: PropertyValue }): JSX.Element {
  if (typeof value === "string") {
    return <>{value}</>;
  }
  const isTags: boolean = name === "tags" || name === "tag";
  return (
    <ul className={styles.chips}>
      {value.map((item: string): JSX.Element => (
        <li key={item} className={styles.chip} data-tag={isTags ? "true" : undefined}>{isTags ? `#${item}` : item}</li>
      ))}
    </ul>
  );
}
