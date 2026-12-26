import type { JSX } from "react";

import { getFolderColor, getFolderLabel } from "@/features/brain/utils/graph-view";
import styles from "./brain-graph.module.css";

export function BrainGraphLegend({folders, hasGhosts}: { folders: readonly string[]; hasGhosts: boolean }): JSX.Element {
  return (
    <ul className={styles.legend} aria-label="색 범례">
      {folders.map((folder: string): JSX.Element => (
        <li key={folder}>
          <span className={styles.swatch} data-color={getFolderColor(folders, folder)} />
          <span className={folder === "" ? undefined : "data"}>{getFolderLabel(folder)}</span>
        </li>
      ))}
      {hasGhosts
        ? (
          <li>
            <span className={styles.swatch} data-ghost="true" />
            아직 없는 노트
          </li>
        )
        : <></>}
    </ul>
  );
}
