import { StatusBadge } from "@/components/ui/status-badge";
import type { SpreadViewModel } from "@/features/impact/hooks/use-spread-view";
import styles from "./impact-section.module.css";

export function SpreadSummary({ view }: { view: SpreadViewModel }) {
  if (view.isAllDocs) {
    return (
      <p className={styles.summary}>
        <span>문서 파일이라 영향 범위를 따지지 않아요.</span>
      </p>
    );
  }
  if (view.isAllUnknown) {
    return (
      <p className={styles.summary}>
        <span>이 파일이 어디에 영향을 주는지 알 수 없어요.</span>
        <StatusBadge tone={view.badge.tone} label="알 수 없음" />
      </p>
    );
  }
  return (
    <p className={styles.summary}>
      <span>
        영향 받는 파일 <span className="data">{view.spread.total}</span>개
        {view.spread.total === 0 ? null : (
          <>
            {" "}
            · 그중 테스트 <span className="data">{view.spread.tests}</span>개 · 가장 먼 것{" "}
            <span className="data">{view.farthestHop}</span>단계
          </>
        )}
      </span>
      <StatusBadge tone={view.badge.tone} label={view.badge.label} />
    </p>
  );
}
