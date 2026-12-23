import type { UseQueryResult } from "@tanstack/react-query";
import { type JSX, type ReactNode, useMemo } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { COVERAGE_BADGE, HopTable } from "@/features/impact/components/impact-section";
import { useGetImportGraph } from "@/features/impact/hooks/use-get-import-graph";
import { ImpactCoverage, type ImpactHop } from "@/features/impact/types/impact";
import type { ImportGraph, RingDot, RingLayout, RingLine, Spread, SpreadFile } from "@/features/impact/types/import-graph";
import { layoutRings, spreadFrom } from "@/features/impact/utils/import-graph";
import sectionStyles from "@styles/features/impact/components/impact-section.module.css";
import styles from "@styles/features/impact/components/file-impact.module.css";

// 그래프에 그리는 점과, 한 단계의 목록에 싣는 파일의 한도. 넘으면 화면이 멈추지 않게 자르고, 잘랐다고 알린다
const MAX_DOTS: number = 200;
const MAX_LIST: number = 200;
// 점이 이보다 적으면 점 옆에 파일 이름을 적는다. 많으면 글자가 겹친다
const MAX_LABELS: number = 14;
const DOT: number = 6;

interface FileImpactProps {
  // 표를 읽을 PR 번호. 이슈의 PR 이거나, 기본 브랜치를 볼 때는 빌려 보는 PR. 없으면 null(표가 아직 없다)
  readonly pr: number | null;
  // 다른 PR 을 검사할 때 만든 표를 빌려 보는 중인지(기본 브랜치에는 제 PR 이 없다). 지금 코드의 표가 아니라고 알리고 「빠진 것 없음」이라고 하지 않는다
  readonly isBorrowed?: boolean;
  // 화면이 보여 주는 커밋. 표를 만든 커밋과 다르면 알린다
  readonly codeRef: string;
  // 가운데에 둘 파일(고치거나 보고 있는 파일)들
  readonly paths: readonly string[];
  // 그 가운데 아직 올리지 않은 수정이 있는 파일이 있는지
  readonly isDirty: boolean;
  // 이 커밋의 파일 목록. 표에서 온 경로는 여기에 있을 때만 링크로 그린다
  readonly knownPaths: ReadonlySet<string>;
  // 파일을 여는 주소
  readonly hrefOf: (path: string) => string;
  // 표가 없을 때 보여 줄 다음 할 일(테스트 돌리기 버튼). 없으면 글만 보인다
  readonly emptyAction?: ReactNode;
}

const baseName = (path: string): string => path.slice(path.lastIndexOf("/") + 1);

// 출발 파일은 네모, 테스트는 세모, 그 밖의 파일은 동그라미. 모양으로도 가른다
function Shape({ dot }: { dot: RingDot }): JSX.Element {
  if (dot.hop === 0) {
    return <rect className={styles.start} x={dot.x - DOT - 2} y={dot.y - DOT - 2} width={2 * DOT + 4} height={2 * DOT + 4} rx={3} />;
  }
  if (dot.test) {
    return <path className={styles.test} d={`M${dot.x},${dot.y - DOT - 1} L${dot.x + DOT + 1},${dot.y + DOT} L${dot.x - DOT - 1},${dot.y + DOT} z`} />;
  }
  return <circle className={styles.file} cx={dot.x} cy={dot.y} r={DOT} />;
}

interface RingsProps {
  readonly layout: RingLayout;
  readonly summary: string;
  readonly knownPaths: ReadonlySet<string>;
  readonly hrefOf: (path: string) => string;
}

// 그림은 낭독기에 한 문장(summary)으로만 읽힌다. 같은 내용은 아래 표와 목록이 글로 준다. 점은 마우스로 눌러 열 수 있고, 키보드로는 목록의 링크로 간다
function Rings({ layout, summary, knownPaths, hrefOf }: RingsProps): JSX.Element {
  const size: number = 2 * layout.half;
  const hasLabels: boolean = layout.dots.length <= MAX_LABELS;
  return (
    // 좁은 화면에서 그림을 폭에 맞춰 통째로 줄이면 글자와 점이 읽을 수도 누를 수도 없게 작아진다. 4분의 3 아래로는 줄이지 않고 칸 안에서 옆으로 민다.
    // 밀리는 칸은 키보드로도 밀 수 있게 포커스를 받는다
    <div className={styles.scroll} tabIndex={0} role="group" aria-label="영향 범위 그림. 화면이 좁으면 옆으로 밀어서 볼 수 있어요">
      <svg
        className={styles.graph}
        viewBox={`${-layout.half} ${-layout.half} ${size} ${size}`}
        role="img"
        aria-label={summary}
        style={{ maxWidth: Math.max(320, size), minWidth: Math.min(size, Math.max(320, size * 0.75)) }}
      >
        {layout.rings.map((ring: { hop: number; radius: number }) => (
          <g key={ring.hop}>
            <circle className={styles.ring} cx={0} cy={0} r={ring.radius} />
            <text className={styles.ringLabel} x={0} y={-ring.radius - 12}>{ring.hop}단계</text>
          </g>
        ))}
        {layout.lines.map((line: RingLine) => (
          <line key={`${line.from}\n${line.to}`} className={styles.line} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
        ))}
        {layout.dots.map((dot: RingDot) => {
          const title: string = `${dot.path} — ${dot.hop === 0 ? "고치는 파일" : `${dot.hop}단계`}${dot.test ? ", 테스트" : ""}`;
          const mark: JSX.Element = (
            <>
              <title>{title}</title>
              <circle className={styles.hit} cx={dot.x} cy={dot.y} r={DOT + 6} />
              <Shape dot={dot} />
              {hasLabels || dot.hop === 0
                ? <text className={styles.label} data-start={dot.hop === 0 ? "" : undefined} x={dot.x} y={dot.y + DOT + 16}>{baseName(dot.path)}</text>
                : null}
            </>
          );
          // 표에서 온 경로는 파일 목록에 있을 때만 링크다
          return knownPaths.has(dot.path)
            ? <a key={dot.path} className={styles.dot} href={`#${hrefOf(dot.path)}`} tabIndex={-1}>{mark}</a>
            : <g key={dot.path} className={styles.dot}>{mark}</g>;
        })}
      </svg>
    </div>
  );
}

function PathItem({ path, knownPaths, hrefOf }: { path: string; knownPaths: ReadonlySet<string>; hrefOf: (path: string) => string }): JSX.Element {
  return knownPaths.has(path) ? <Link to={hrefOf(path)}><code>{path}</code></Link> : <code>{path}</code>;
}

interface HopListProps {
  readonly hop: ImpactHop;
  readonly files: readonly SpreadFile[];
  readonly knownPaths: ReadonlySet<string>;
  readonly hrefOf: (path: string) => string;
}

function HopList({ hop, files, knownPaths, hrefOf }: HopListProps): JSX.Element {
  const shown: readonly SpreadFile[] = files.slice(0, MAX_LIST);
  return (
    <details className={sectionStyles.fold} open={hop.hop === 1 && files.length <= 30}>
      <summary>
        <span className="data">{hop.hop}</span>단계 · 파일 <span className="data">{hop.files}</span>개
        {hop.tests > 0 ? <> · 그중 테스트 <span className="data">{hop.tests}</span>개</> : null}
      </summary>
      <ul className={sectionStyles.paths}>
        {shown.map((file: SpreadFile) => (
          <li key={file.path}>
            <PathItem path={file.path} knownPaths={knownPaths} hrefOf={hrefOf} />
            {file.test ? <span className={sectionStyles.test}>테스트</span> : null}
          </li>
        ))}
      </ul>
      {files.length > shown.length
        ? <p className={sectionStyles.rest}>파일이 많아 처음 <span className="data">{shown.length}</span>개만 실었어요. 나머지 <span className="data">{files.length - shown.length}</span>개는 싣지 않았어요.</p>
        : null}
    </details>
  );
}

interface SpreadViewProps extends Omit<FileImpactProps, "pr" | "emptyAction"> {
  readonly graph: ImportGraph;
  // 빌려 보는 표를 만든 PR
  readonly borrowedPr: number | null;
}

function SpreadView({ graph, borrowedPr, codeRef, paths, isDirty, knownPaths, hrefOf }: SpreadViewProps): JSX.Element {
  const spread: Spread = useMemo(() => spreadFrom(graph, paths), [graph, paths]);
  const layout: RingLayout = useMemo(() => layoutRings(spread, MAX_DOTS), [spread]);
  const isAllUnknown: boolean = spread.starts.length === 0;
  // 가운데에 둔 파일이 모두 문서면 엔진처럼 영향 범위를 따지지 않는다
  const isAllDocs: boolean = isAllUnknown && spread.docs.length === spread.unknown.length;
  // 표가 옛 커밋 것이거나 내가 import 를 고치는 중일 수 있으면 「빠진 것 없음」이라고 단정하지 않는다
  const isStale: boolean = graph.sha !== codeRef || isDirty || borrowedPr !== null;
  const badge = COVERAGE_BADGE[isStale ? ImpactCoverage.PARTIAL : spread.coverage];
  const farthest: number = spread.hops.at(-1)?.hop ?? 0;
  const summary: string = `영향 범위 그래프. 고치는 파일 ${paths.length}개를 가져다 쓰는 파일 ${spread.total}개, 그중 테스트 ${spread.tests}개, 가장 먼 것은 ${farthest}단계.${isStale ? " 지금 코드와 다를 수 있어요." : ""}`;
  return (
    <div className={`${sectionStyles.stack} ${styles.body}`}>
      {paths.length > 1
        ? (
          <details className={sectionStyles.fold}>
            <summary>가운데에 둔 파일(내가 고친 파일) <span className="data">{paths.length}</span>개</summary>
            <ul className={sectionStyles.paths}>
              {paths.map((path: string) => <li key={path}><PathItem path={path} knownPaths={knownPaths} hrefOf={hrefOf} /></li>)}
            </ul>
          </details>
        )
        : null}
      <p className={sectionStyles.summary}>
        {isAllDocs
          ? <span>문서 파일(.md, .txt)이라 영향 범위를 따지지 않아요. 코드가 import 로 가져다 쓰지 않는 파일이에요.</span>
          : isAllUnknown
          ? <span>이 파일이 어디에 영향을 주는지 알 수 없어요.</span>
          : (
            <span>
              영향 받는 파일 <span className="data">{spread.total}</span>개
              {spread.total === 0 ? null : <> · 그중 테스트 <span className="data">{spread.tests}</span>개 · 가장 먼 것 <span className="data">{farthest}</span>단계</>}
            </span>
          )}
        {isAllDocs ? null : <StatusBadge tone={badge.tone} label={isAllUnknown ? "알 수 없음" : badge.label} />}
      </p>
      {borrowedPr !== null
        ? (
          <p className={sectionStyles.notice}>
            이 표는 PR <span className="data">#{borrowedPr}</span> 을 검사할 때 만든 것이라 지금 코드와 다를 수 있어요.
            기본 코드만을 위한 표는 따로 없어서, 가장 나중에 열린 PR 의 표를 빌려 보여 줘요.
          </p>
        )
        : graph.sha === codeRef
        ? null
        : (
          <p className={sectionStyles.notice}>
            이 표는 커밋 <code className="data">{graph.sha.slice(0, 7)}</code> 때 만든 거예요. 지금 보는 코드와 달라서, 그 뒤로 import 가 바뀌었으면 실제와 다를 수 있어요.
            테스터가 다시 돌면 새로 만들어요.
          </p>
        )}
      {isDirty
        ? <p className={sectionStyles.notice}>내가 고치는 중인 내용은 이 표에 들어 있지 않아요. import 줄을 고쳤다면 실제 영향은 다를 수 있어요.</p>
        : null}
      {spread.coverage === ImpactCoverage.PARTIAL
        ? (
          <div className={sectionStyles.notice}>
            <p>{isAllUnknown ? "알 수 없는 까닭이에요." : "여기에 빠진 파일이 있을 수 있어요."}</p>
            <ul className={sectionStyles.reasons}>{spread.reasons.map((reason: string) => <li key={reason}>{reason}</li>)}</ul>
          </div>
        )
        : null}
      {isAllUnknown
        ? null
        : spread.total === 0
          ? (
            <p className={sectionStyles.none}>
              이 파일을 import 로 가져다 쓰는 파일은 없어요.
              다만 설정 파일이나 앱이 시작하는 파일처럼 import 없이 쓰이는 파일이면 영향이 더 넓을 수 있어요.
            </p>
          )
          : (
            <>
              <Rings layout={layout} summary={summary} knownPaths={knownPaths} hrefOf={hrefOf} />
              <ul className={styles.legend} aria-label="범례">
                <li><svg viewBox="-10 -10 20 20" aria-hidden="true"><rect className={styles.start} x={-7} y={-7} width={14} height={14} rx={3} /></svg>네모: 고치는 파일</li>
                <li><svg viewBox="-10 -10 20 20" aria-hidden="true"><circle className={styles.file} cx={0} cy={0} r={6} /></svg>동그라미: 영향 받는 파일</li>
                {/* 그림에 없는 모양은 범례에도 두지 않는다(한도에 걸려 테스트가 하나도 안 그려졌을 때) */}
                {layout.dots.some((dot: RingDot) => dot.test)
                  ? <li><svg viewBox="-10 -10 20 20" aria-hidden="true"><path className={styles.test} d="M0,-7 L7,6 L-7,6 z" /></svg>세모: 영향 받는 테스트</li>
                  : null}
                <li>바깥 원일수록 여러 파일을 거쳐 닿아요. 선은 어느 파일을 거쳐 닿는지 하나씩만 그렸어요.</li>
                <li className={styles.narrow}>그림이 화면보다 넓으면 옆으로 밀어서 볼 수 있어요.</li>
              </ul>
              {layout.omitted > 0 && layout.omittedFrom !== null
                ? (
                  <p className={sectionStyles.notice}>
                    점이 많아 가까운 것부터 <span className="data">{MAX_DOTS}</span>개만 그렸어요. 나머지 <span className="data">{layout.omitted}</span>개는 그림에 없어요
                    (<span className="data">{layout.omittedFrom.hop}</span>단계{layout.omittedFrom.isPartial ? "의 일부" : ""}부터 빠져 있어요).
                    숫자와 아래 표, 목록은 전체 기준이에요.
                  </p>
                )
                : null}
              <HopTable hops={spread.hops} />
              <div className={sectionStyles.groups}>
                {spread.hops.map((hop: ImpactHop) => (
                  <HopList key={hop.hop} hop={hop} files={spread.files.filter((file: SpreadFile) => file.hop === hop.hop)} knownPaths={knownPaths} hrefOf={hrefOf} />
                ))}
              </div>
            </>
          )}
      <p className={styles.footnote}>
        import 로 이어진 파일만 따라간 거예요. 글자로 적은 경로, 설정 파일, 다른 언어로 이어진 곳은 여기에 없어요. 테스트 표시는 파일 이름으로 고른 거예요.
      </p>
    </div>
  );
}

/**
 * 「이 파일을 고치면 어디까지 번질까」를 보여 줍니다. 고른 파일을 가운데 두고, 그 파일을 import 로 가져다 쓰는 파일을 단계마다 바깥 원에 그려요.
 * 같은 내용을 표(단계별 파일 수, 테스트 수)와 눌러서 열 수 있는 파일 목록으로도 줘요.
 *
 * 표는 테스터가 PR 을 테스트할 때 저장소 전체를 훑어 만들어 올려요(기록 브랜치의 graph.json). 브라우저에서 계산하지 않아요.
 * 기본 브랜치를 볼 때는 제 PR 이 없어, 다른 PR 의 표를 빌려 보고 그렇다고 알려요(isBorrowed).
 */
export function FileImpact({ pr, isBorrowed = false, emptyAction, ...view }: FileImpactProps): JSX.Element {
  const graphQuery: UseQueryResult<ImportGraph | null, Error> = useGetImportGraph(pr);
  if (pr === null) {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="아직 영향 범위 표가 없어요."
          description={isBorrowed
            ? "이 표는 테스터가 PR 을 테스트할 때 만들어요. 이 저장소에는 아직 테스터가 결과를 올린 PR 이 없어요."
            : "이 표는 테스터가 PR 을 테스트할 때 만들어요. 이 이슈에는 아직 PR 이 없어요. Claude 가 작업을 마쳐 PR 이 열리고 테스터가 돌면 여기에 보여요."}
        />
      </div>
    );
  }
  if (graphQuery.isPending) {
    return <div className={styles.body}><QueryLoading /></div>;
  }
  if (graphQuery.isLoadingError) {
    return <div className={styles.body}><QueryErrorNotice error={graphQuery.error} /></div>;
  }
  if (graphQuery.data === null) {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="아직 영향 범위 표가 없어요."
          description={isBorrowed
            ? <>가장 나중에 열린 PR <span className="data">#{pr}</span> 에 표가 없어요. 테스터가 PR 을 테스트할 때 만들어 올려요. JS/TS 코드가 없는 저장소이면 생기지 않아요.</>
            : "테스터가 이 PR 을 다음에 테스트할 때 만들어 올려요. JS/TS 코드가 없는 저장소이거나 테스터를 쓰지 않으면 생기지 않아요."}
          action={emptyAction}
        />
      </div>
    );
  }
  if (graphQuery.data.tooLarge) {
    return (
      <div className={styles.body}>
        <EmptyState
          compact
          title="저장소가 커서 영향 범위 표를 싣지 못했어요."
          description={<>JS/TS 파일이 <span className="data">{graphQuery.data.scanned}</span>개예요.{isBorrowed ? null : " 이 PR 에서 바뀐 파일의 영향 범위는 「PR」 탭에서 볼 수 있어요."}</>}
        />
      </div>
    );
  }
  return <SpreadView graph={graphQuery.data} borrowedPr={isBorrowed ? pr : null} {...view} />;
}
