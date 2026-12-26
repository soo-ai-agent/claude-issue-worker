import type { JSX } from "react";

import { OldTableNotice } from "@/features/impact/components/old-table-notice";
import { PathItem } from "@/features/impact/components/path-item";
import { SpreadDetail } from "@/features/impact/components/spread-detail";
import { SpreadSummary } from "@/features/impact/components/spread-summary";
import { type SpreadViewModel, useSpreadView } from "@/features/impact/hooks/use-spread-view";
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
  readonly getHref: (path: string) => string;
}

export function SpreadView({graph, borrowedPr, codeRef, paths, isDirty, knownPaths, getHref}: SpreadViewProps): JSX.Element {
  const view: SpreadViewModel = useSpreadView(graph, paths, graph.sha !== codeRef || isDirty || borrowedPr !== null);
  return (
    <div className={`${sectionStyles.stack} ${styles.body}`}>
      {paths.length > 1
        ? (
          <details className={sectionStyles.fold}>
            <summary>가운데에 둔 파일 <span className="data">{paths.length}</span>개</summary>
            <ul className={sectionStyles.paths}>
              {paths.map((path: string): JSX.Element => <li key={path}><PathItem path={path} knownPaths={knownPaths} getHref={getHref} /></li>)}
            </ul>
          </details>
        )
        : <></>}
      <SpreadSummary view={view} />
      <OldTableNotice tableSha={graph.sha} codeRef={codeRef} borrowedPr={borrowedPr} />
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
      {!view.isAllUnknown && view.spread.total === 0
        ? (
          <p className={sectionStyles.none}>
            이 파일을 가져다 쓰는 파일은 없어요. 설정 파일처럼 다른 길로 쓰이는 파일이면 영향이 더 넓을 수 있어요.
          </p>
        )
        : <></>}
      {view.spread.total > 0 ? <SpreadDetail view={view} knownPaths={knownPaths} getHref={getHref} /> : <></>}
      <p className={styles.footnote}>
        코드가 가져다 쓰는 길만 따라가요. 설정 파일이나 다른 언어로 이어진 곳은 빠져 있어요.
      </p>
    </div>
  );
}
