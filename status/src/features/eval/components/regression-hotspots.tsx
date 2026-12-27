import type { CaseDiff } from "@/features/eval/types/case-diff";
import { getTopHotspots } from "@/features/eval/utils/case-filter";
import { getColumnLabel } from "@/features/eval/utils/cell";
import styles from "./case-matrix.module.css";

export function RegressionHotspots({ diffs }: { readonly diffs: readonly CaseDiff[] }) {
  const spots = getTopHotspots(diffs);
  if (spots.length === 0) {
    return <></>;
  }
  return (
    <p className={styles.hotspots}>
      <strong>회귀가 몰린 곳</strong>{" "}
      {spots.map((spot) => `${getColumnLabel(spot.column)} ${spot.count}칸`).join(" · ")}
    </p>
  );
}
