import type { JSX } from "react";

import { Actor } from "@/features/dashboard/types/actor";
import styles from "./timeline-list.module.css";

export function ActorLegend(): JSX.Element {
  return (
    <ul className={styles.legend} aria-label="점 색의 뜻">
      {Object.values(Actor).map((actor: Actor): JSX.Element => (
        <li key={actor} className={styles.legendItem}>
          <span className={styles.legendDot} data-actor={actor} aria-hidden="true" />
          {actor}
        </li>
      ))}
    </ul>
  );
}
