import type { PropertyValue } from "@/features/brain/types/property-value";
import styles from "./note-view.module.css";

export function PropertyValueView({ name, value }: { name: string; value: PropertyValue }) {
  if (typeof value === "string") {
    return <>{value}</>;
  }
  const isTags = name === "tags" || name === "tag";
  return (
    <ul className={styles.chips}>
      {value.map((item) => (
        <li key={item} className={styles.chip} data-tag={isTags ? "true" : undefined}>
          {isTags ? `#${item}` : item}
        </li>
      ))}
    </ul>
  );
}
