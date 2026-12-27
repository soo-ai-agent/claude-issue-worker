import { HopList } from "@/features/impact/components/hop-list";
import { HopTable } from "@/features/impact/components/hop-table";
import { Rings } from "@/features/impact/components/rings";
import { MAX_DOTS, type SpreadViewModel } from "@/features/impact/hooks/use-spread-view";
import sectionStyles from "./impact-section.module.css";
import styles from "./file-impact.module.css";

interface SpreadDetailProps {
  view: SpreadViewModel;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

export function SpreadDetail({ view, knownPaths, getHref }: SpreadDetailProps) {
  return (
    <>
      <Rings
        layout={view.layout}
        summary={view.summary}
        knownPaths={knownPaths}
        getHref={getHref}
      />
      <ul className={styles.legend} aria-label="범례">
        <li>
          <svg viewBox="-10 -10 20 20" aria-hidden="true">
            <rect className={styles.start} x={-7} y={-7} width={14} height={14} rx={3} />
          </svg>
          네모: 고치는 파일
        </li>
        <li>
          <svg viewBox="-10 -10 20 20" aria-hidden="true">
            <circle className={styles.file} cx={0} cy={0} r={6} />
          </svg>
          동그라미: 영향 받는 파일
        </li>
        {view.hasTestDot && (
          <li>
            <svg viewBox="-10 -10 20 20" aria-hidden="true">
              <path className={styles.test} d="M0,-7 L7,6 L-7,6 z" />
            </svg>
            세모: 영향 받는 테스트
          </li>
        )}
        <li>바깥 원일수록 여러 파일을 거쳐 닿아요.</li>
        <li className={styles.narrow}>그림은 옆으로 밀어 볼 수 있어요.</li>
      </ul>
      {view.layout.omittedCount > 0 && view.layout.firstOmittedHop !== null && (
        <p className={sectionStyles.notice}>
          점이 많아 가까운 것부터 <span className="data">{MAX_DOTS}</span>개만 그렸어요. 나머지{" "}
          <span className="data">{view.layout.omittedCount}</span>개는 그림에 없어요 (
          <span className="data">{view.layout.firstOmittedHop.hop}</span>단계
          {view.layout.firstOmittedHop.isPartial ? "의 일부" : ""}부터 빠져 있어요). 숫자와 아래 표,
          목록은 전체 기준이에요.
        </p>
      )}
      <HopTable hops={view.spread.hops} />
      <div className={sectionStyles.groups}>
        {view.hopGroups.map((group) => (
          <HopList
            key={group.hop.hop}
            hop={group.hop}
            files={group.files}
            knownPaths={knownPaths}
            getHref={getHref}
          />
        ))}
      </div>
    </>
  );
}
