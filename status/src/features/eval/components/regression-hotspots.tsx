import type { JSX } from "react";

import type { CaseDiff } from "@/features/eval/types/case-diff";
import type { Hotspot } from "@/features/eval/types/hotspot";
import { topHotspotsOf } from "@/features/eval/utils/case-filter";
import { columnLabelOf } from "@/features/eval/utils/cell";
import styles from "./case-matrix.module.css";

/** 회귀가 많은 채점기와 평가 항목입니다. 회귀가 없으면 거르기 단추의 「회귀 0」이 이미 알리므로 그리지 않아요. */
export function RegressionHotspots({ diffs }: { readonly diffs: readonly CaseDiff[] }): JSX.Element {
  const spots: Hotspot[] = topHotspotsOf(diffs);
  if (spots.length === 0) {
    return <></>;
  }
  return (
    <p className={styles.hotspots}>
      <strong>회귀가 몰린 곳</strong>{" "}
      {spots.map((spot: Hotspot): string => `${columnLabelOf(spot.column)} ${spot.count}칸`).join(" · ")}
    </p>
  );
}
