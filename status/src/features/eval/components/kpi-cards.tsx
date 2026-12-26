import type { JSX } from "react";

import { KpiCard } from "@/features/eval/components/kpi-card";
import type { Kpi } from "@/features/eval/types/kpi";
import styles from "./kpi-cards.module.css";

export function KpiCards({ kpis, margin }: { readonly kpis: readonly Kpi[]; readonly margin: number }): JSX.Element {
  const marginText: string = `±${Math.round(margin * 100)}`;
  return (
    <div>
      <ul className={styles.cards}>
        {kpis.map((kpi: Kpi): JSX.Element => <KpiCard key={kpi.key} kpi={kpi} marginText={marginText} />)}
      </ul>
      <p className={styles.legend}>
        <strong>▲▼</strong> 는 기준과의 차이예요. {marginText}%p 안이면 <strong>흔들림</strong>, 넘으면 <strong>신호</strong>로 봐요.
      </p>
    </div>
  );
}
