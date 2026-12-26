import type { JSX } from "react";

import { StatusBadge } from "@/components/ui/status-badge";
import { HopList } from "@/features/impact/components/hop-list";
import { HopTable } from "@/features/impact/components/hop-table";
import { PathItem } from "@/features/impact/components/path-item";
import { Rings } from "@/features/impact/components/rings";
import { type HopGroup, MAX_DOTS, type SpreadViewModel, useSpreadView } from "@/features/impact/hooks/use-spread-view";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import sectionStyles from "./impact-section.module.css";
import styles from "./file-impact.module.css";

interface SpreadViewProps {
  readonly graph: ImportGraph;
  readonly borrowedPr: number | null;
  readonly codeRef: string;
  readonly paths: readonly string[];
  readonly isDirty: boolean;
  readonly knownPaths: ReadonlySet<string>;
  readonly hrefOf: (path: string) => string;
}

export function SpreadView({graph, borrowedPr, codeRef, paths, isDirty, knownPaths, hrefOf}: SpreadViewProps): JSX.Element {
  const view: SpreadViewModel = useSpreadView(graph, paths, graph.sha !== codeRef || isDirty || borrowedPr !== null);
  return (
    <div className={`${sectionStyles.stack} ${styles.body}`}>
      {paths.length > 1
        ? (
          <details className={sectionStyles.fold}>
            <summary>가운데에 둔 파일 <span className="data">{paths.length}</span>개</summary>
            <ul className={sectionStyles.paths}>
              {paths.map((path: string): JSX.Element => <li key={path}><PathItem path={path} knownPaths={knownPaths} hrefOf={hrefOf} /></li>)}
            </ul>
          </details>
        )
        : <></>}
      <p className={sectionStyles.summary}>
        {view.isAllDocs
          ? <span>문서 파일이라 영향 범위를 따지지 않아요.</span>
          : view.isAllUnknown
          ? <span>이 파일이 어디에 영향을 주는지 알 수 없어요.</span>
          : (
            <span>
              영향 받는 파일 <span className="data">{view.spread.total}</span>개
              {view.spread.total === 0 ? <></> : <> · 그중 테스트 <span className="data">{view.spread.tests}</span>개 · 가장 먼 것 <span className="data">{view.farthestHop}</span>단계</>}
            </span>
          )}
        {view.isAllDocs ? <></> : <StatusBadge tone={view.badge.tone} label={view.isAllUnknown ? "알 수 없음" : view.badge.label} />}
      </p>
      {borrowedPr !== null
        ? (
          <p className={sectionStyles.notice}>
            PR <span className="data">#{borrowedPr}</span> 을 검사할 때 만든 표라 지금 코드와 다를 수 있어요.
          </p>
        )
        : graph.sha === codeRef
        ? <></>
        : (
          <p className={sectionStyles.notice}>
            커밋 <code className="data">{graph.sha.slice(0, 7)}</code> 때 만든 표라 지금 코드와 다를 수 있어요. 테스터가 다시 돌면 새로 만들어요.
          </p>
        )}
      {isDirty
        ? <p className={sectionStyles.notice}>내가 고치는 중인 내용은 이 표에 없어요.</p>
        : <></>}
      {view.spread.coverage === ImpactCoverage.PARTIAL
        ? (
          <div className={sectionStyles.notice}>
            <p>{view.isAllUnknown ? "알 수 없는 까닭이에요." : "여기에 빠진 파일이 있을 수 있어요."}</p>
            <ul className={sectionStyles.reasons}>{view.spread.reasons.map((reason: string): JSX.Element => <li key={reason}>{reason}</li>)}</ul>
          </div>
        )
        : <></>}
      {view.isAllUnknown
        ? <></>
        : view.spread.total === 0
          ? (
            <p className={sectionStyles.none}>
              이 파일을 가져다 쓰는 파일은 없어요. 설정 파일처럼 다른 길로 쓰이는 파일이면 영향이 더 넓을 수 있어요.
            </p>
          )
          : (
            <>
              <Rings layout={view.layout} summary={view.summary} knownPaths={knownPaths} hrefOf={hrefOf} />
              <ul className={styles.legend} aria-label="범례">
                <li><svg viewBox="-10 -10 20 20" aria-hidden="true"><rect className={styles.start} x={-7} y={-7} width={14} height={14} rx={3} /></svg>네모: 고치는 파일</li>
                <li><svg viewBox="-10 -10 20 20" aria-hidden="true"><circle className={styles.file} cx={0} cy={0} r={6} /></svg>동그라미: 영향 받는 파일</li>
                {view.hasTestDot
                  ? <li><svg viewBox="-10 -10 20 20" aria-hidden="true"><path className={styles.test} d="M0,-7 L7,6 L-7,6 z" /></svg>세모: 영향 받는 테스트</li>
                  : <></>}
                <li>바깥 원일수록 여러 파일을 거쳐 닿아요.</li>
                <li className={styles.narrow}>그림은 옆으로 밀어 볼 수 있어요.</li>
              </ul>
              {view.layout.omittedCount > 0 && view.layout.firstOmittedHop !== null
                ? (
                  <p className={sectionStyles.notice}>
                    점이 많아 가까운 것부터 <span className="data">{MAX_DOTS}</span>개만 그렸어요. 나머지 <span className="data">{view.layout.omittedCount}</span>개는 그림에 없어요
                    (<span className="data">{view.layout.firstOmittedHop.hop}</span>단계{view.layout.firstOmittedHop.isPartial ? "의 일부" : ""}부터 빠져 있어요).
                    숫자와 아래 표, 목록은 전체 기준이에요.
                  </p>
                )
                : <></>}
              <HopTable hops={view.spread.hops} />
              <div className={sectionStyles.groups}>
                {view.hopGroups.map((group: HopGroup): JSX.Element => (
                  <HopList key={group.hop.hop} hop={group.hop} files={group.files} knownPaths={knownPaths} hrefOf={hrefOf} />
                ))}
              </div>
            </>
          )}
      <p className={styles.footnote}>
        코드가 가져다 쓰는 길만 따라가요. 설정 파일이나 다른 언어로 이어진 곳은 빠져 있어요.
      </p>
    </div>
  );
}
