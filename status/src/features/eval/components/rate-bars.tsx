import { RateBarRow } from "@/features/eval/components/rate-bar-row";
import styles from "./rate-bars.module.css";
import type { MetricUnit, RateRow } from "@/features/eval/types";

interface RateBarsProps {
  rows: RateRow[];
  getLabel: (name: string) => string;
  unit: MetricUnit;
  isCodeName?: boolean;
}

export function RateBars({ rows, getLabel, unit, isCodeName = false }: RateBarsProps) {
  return (
    <div>
      <ul className={styles.legend} aria-hidden="true">
        <li>
          <span className={styles.keyNow} />
          후보
        </li>
        <li>
          <span className={styles.keyBefore} />
          기준
        </li>
      </ul>
      <ul className={styles.rows}>
        {rows.map((row) => (
          <RateBarRow
            key={row.name}
            row={row}
            label={getLabel(row.name)}
            unit={unit}
            isCodeName={isCodeName}
          />
        ))}
      </ul>
    </div>
  );
}
