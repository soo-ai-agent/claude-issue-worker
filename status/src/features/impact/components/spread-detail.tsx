import type { JSX } from "react";
import { HopTable } from "@/features/impact/components/hop-table";
import { PathItem } from "@/features/impact/components/path-item";
import { Rings } from "@/features/impact/components/rings";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { RingDot } from "@/features/impact/types/ring-dot";
import type { RingLayout } from "@/features/impact/types/ring-layout";
import type { Spread } from "@/features/impact/types/spread";
import type { SpreadFile } from "@/features/impact/types/spread-file";
import { makeRingLayout } from "@/features/impact/utils/ring-layout";
import styles from "./file-impact.module.css";
import sectionStyles from "./impact-section.module.css";
import baseStyles from "@/components/ui/base.module.css";

const MAX_DOTS: number = 200;
const OPEN_FILE_LIMIT: number = 30;
const MAX_LISTED_FILES: number = 200;

interface SpreadDetailProps {
  spread: Spread;
  pathCount: number;
  isOldTable: boolean;
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

export function SpreadDetail({ spread, pathCount, isOldTable, knownPaths, getHref }: SpreadDetailProps): JSX.Element {
  const layout: RingLayout = makeRingLayout(spread, MAX_DOTS);
  const { firstOmittedHop }: RingLayout = layout;
  const oldTableNote: "" | " 지금 코드와 다를 수 있어요." = isOldTable ? " 지금 코드와 다를 수 있어요." : "";
  return (
    <>
      <Rings
        layout={layout}
        label={`영향 범위 그래프. 고치는 파일 ${pathCount}개를 가져다 쓰는 파일 ${spread.total}개, 그중 테스트 ${spread.tests}개, 가장 먼 것은 ${spread.hops.length}단계.${oldTableNote}`}
        knownPaths={knownPaths}
        getHref={getHref}
      />
      <Legend hasTestDot={layout.dots.some((dot: RingDot): boolean => dot.test)} />
      {firstOmittedHop !== null ? (
        <p className={sectionStyles.notice}>
          점이 많아 가까운 것부터 <span className={baseStyles.data}>{MAX_DOTS}</span>개만 그렸어요. 나머지 <span className={baseStyles.data}>{layout.omittedCount}</span>개는 그림에 없어요 (
          <span className={baseStyles.data}>{firstOmittedHop.hop}</span>단계
          {firstOmittedHop.isPartial ? "의 일부" : ""}부터 빠져 있어요). 숫자와 아래 표, 목록은 전체 기준이에요.
        </p>
      ) : (
        <></>
      )}
      <HopTable hops={spread.hops} />
      <div className={sectionStyles.groups}>
        {spread.hops.map(
          (hop: ImpactHop): JSX.Element => (
            <HopFiles key={hop.hop} hop={hop} files={spread.files.filter((file: SpreadFile): boolean => file.hop === hop.hop)} knownPaths={knownPaths} getHref={getHref} />
          ),
        )}
      </div>
    </>
  );
}

function Legend({ hasTestDot }: { hasTestDot: boolean }): JSX.Element {
  return (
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
      {hasTestDot ? (
        <li>
          <svg viewBox="-10 -10 20 20" aria-hidden="true">
            <path className={styles.test} d="M0,-7 L7,6 L-7,6 z" />
          </svg>
          세모: 영향 받는 테스트
        </li>
      ) : (
        <></>
      )}
      <li>바깥 원일수록 여러 파일을 거쳐 닿아요.</li>
      <li className={styles.narrow}>그림은 옆으로 밀어 볼 수 있어요.</li>
    </ul>
  );
}

interface HopFilesProps {
  hop: ImpactHop;
  files: SpreadFile[];
  knownPaths: Set<string>;
  getHref: (path: string) => string;
}

function HopFiles({ hop, files, knownPaths, getHref }: HopFilesProps): JSX.Element {
  const listedFiles: SpreadFile[] = files.slice(0, MAX_LISTED_FILES);
  const hiddenCount: number = files.length - listedFiles.length;
  return (
    <details className={sectionStyles.fold} open={hop.hop === 1 && files.length <= OPEN_FILE_LIMIT}>
      <summary>
        <span className={baseStyles.data}>{hop.hop}</span>단계 · 파일 <span className={baseStyles.data}>{hop.files}</span>개
        {hop.tests > 0 ? (
          <>
            {" "}
            · 그중 테스트 <span className={baseStyles.data}>{hop.tests}</span>개
          </>
        ) : (
          <></>
        )}
      </summary>
      <ul className={sectionStyles.paths}>
        {listedFiles.map(
          (file: SpreadFile): JSX.Element => (
            <li key={file.path}>
              <PathItem path={file.path} knownPaths={knownPaths} getHref={getHref} />
              {file.test ? <span className={sectionStyles.test}>테스트</span> : <></>}
            </li>
          ),
        )}
      </ul>
      {hiddenCount > 0 ? (
        <p className={sectionStyles.rest}>
          파일이 많아 처음 <span className={baseStyles.data}>{listedFiles.length}</span>개만 실었어요. 나머지 <span className={baseStyles.data}>{hiddenCount}</span>개는 싣지 않았어요.
        </p>
      ) : (
        <></>
      )}
    </details>
  );
}
