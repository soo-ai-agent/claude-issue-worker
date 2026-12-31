import type { JSX } from "react";
import { StatusBadge } from "@/components/ui/status-badge";
import { PathItem } from "@/features/impact/components/path-item";
import { SpreadDetail } from "@/features/impact/components/spread-detail";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImportGraph } from "@/features/impact/types/import-graph";
import type { Spread } from "@/features/impact/types/spread";
import { COVERAGE_BADGE } from "@/features/impact/utils/coverage-badge";
import { makeSpread } from "@/features/impact/utils/spread";
import styles from "./file-impact.module.css";
import sectionStyles from "./impact-section.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface SpreadViewProps {
  graph: ImportGraph;
  borrowedPr: number | null;
  codeRef: string;
  paths: string[];
  hasDraft: boolean;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

export function SpreadView({ graph, borrowedPr, codeRef, paths, hasDraft, knownPaths, getHref }: SpreadViewProps): JSX.Element {
  const spread: Spread = makeSpread(graph, paths);
  const isAllUnknown: boolean = spread.starts.length === 0;
  const isOldTable: boolean = graph.sha !== codeRef || hasDraft || borrowedPr !== null;
  return (
    <div className={`${sectionStyles.stack} ${styles.body}`}>
      {paths.length > 1 ? (
        <details className={sectionStyles.fold}>
          <summary>
            가운데에 둔 파일 <span className={baseStyles.data}>{paths.length}</span>개
          </summary>
          <ul className={sectionStyles.paths}>
            {paths.map(
              (path: string): JSX.Element => (
                <li key={path}>
                  <PathItem path={path} knownPaths={knownPaths} getHref={getHref} />
                </li>
              ),
            )}
          </ul>
        </details>
      ) : (
        <></>
      )}
      <SpreadSummary spread={spread} isAllUnknown={isAllUnknown} isOldTable={isOldTable} />
      <OldTableNotice tableSha={graph.sha} codeRef={codeRef} borrowedPr={borrowedPr} />
      {hasDraft ? <p className={sectionStyles.notice}>내가 고치는 중인 내용은 이 표에 없어요.</p> : <></>}
      {spread.coverage === ImpactCoverage.PARTIAL ? (
        <div className={sectionStyles.notice}>
          <p>{isAllUnknown ? "알 수 없는 까닭이에요." : "여기에 빠진 파일이 있을 수 있어요."}</p>
          <ul className={sectionStyles.reasons}>
            {spread.reasons.map(
              (reason: string): JSX.Element => (
                <li key={reason}>{reason}</li>
              ),
            )}
          </ul>
        </div>
      ) : (
        <></>
      )}
      {!isAllUnknown && spread.total === 0 ? <p className={sectionStyles.none}>이 파일을 가져다 쓰는 파일은 없어요. 설정 파일처럼 다른 길로 쓰이는 파일이면 영향이 더 넓을 수 있어요.</p> : <></>}
      {spread.total > 0 ? <SpreadDetail spread={spread} pathCount={paths.length} isOldTable={isOldTable} knownPaths={knownPaths} getHref={getHref} /> : <></>}
      <p className={styles.footnote}>코드가 가져다 쓰는 길만 따라가요. 설정 파일이나 다른 언어로 이어진 곳은 빠져 있어요.</p>
    </div>
  );
}

interface SpreadSummaryProps {
  spread: Spread;
  isAllUnknown: boolean;
  isOldTable: boolean;
}

function SpreadSummary({ spread, isAllUnknown, isOldTable }: SpreadSummaryProps): JSX.Element {
  const badge = COVERAGE_BADGE[isOldTable ? ImpactCoverage.PARTIAL : spread.coverage];
  if (isAllUnknown && spread.docs.length === spread.unknown.length) {
    return (
      <p className={sectionStyles.summary}>
        <span>문서 파일이라 영향 범위를 따지지 않아요.</span>
      </p>
    );
  }
  if (isAllUnknown) {
    return (
      <p className={sectionStyles.summary}>
        <span>이 파일이 어디에 영향을 주는지 알 수 없어요.</span>
        <StatusBadge tone={badge.tone} label="알 수 없음" />
      </p>
    );
  }
  return (
    <p className={sectionStyles.summary}>
      <span>
        영향 받는 파일 <span className={baseStyles.data}>{spread.total}</span>개
        {spread.total > 0 ? (
          <>
            {" "}
            · 그중 테스트 <span className={baseStyles.data}>{spread.tests}</span>개 · 가장 먼 것 <span className={baseStyles.data}>{spread.hops.length}</span>단계
          </>
        ) : (
          <></>
        )}
      </span>
      <StatusBadge tone={badge.tone} label={badge.label} />
    </p>
  );
}

interface OldTableNoticeProps {
  tableSha: string;
  codeRef: string;
  borrowedPr: number | null;
}

function OldTableNotice({ tableSha, codeRef, borrowedPr }: OldTableNoticeProps): JSX.Element {
  if (borrowedPr !== null) {
    return (
      <p className={sectionStyles.notice}>
        PR <span className={baseStyles.data}>#{borrowedPr}</span> 을 검사할 때 만든 표라 지금 코드와 다를 수 있어요.
      </p>
    );
  }
  if (tableSha !== codeRef) {
    return (
      <p className={sectionStyles.notice}>
        커밋 <code className={baseStyles.data}>{tableSha.slice(0, 7)}</code> 때 만든 표라 지금 코드와 다를 수 있어요. 테스터가 다시 돌면 새로 만들어요.
      </p>
    );
  }
  return <></>;
}
