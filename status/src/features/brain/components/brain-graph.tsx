import {
  type JSX, type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useMemo, useRef, useState,
} from "react";

import { BRAIN_FOLDER } from "@/config/engine";
import type { BrainGraph, GraphEdge, GraphNode, Point } from "@/features/brain/types/brain";
import { fitToBox, type LabelBox, layoutGraph, pickFreeLabels, textWidthOf } from "@/features/brain/utils/graph-layout";
import styles from "@styles/features/brain/components/brain-graph.module.css";

const VIEW_WIDTH: number = 800;
const VIEW_HEIGHT: number = 520;
const PADDING: number = 40;
// CSS 의 data-color 규칙 수와 같다
const COLOR_COUNT: number = 8;
const LABEL_COUNT: number = 15;
// 이름표 글자 크기 [보통, 허브]. CSS 의 .label 과 같다. 좁은 화면(600px 아래)은 그래프가 줄어 글자를 키운다
const LABEL_SIZES: readonly [number, number] = [12, 13];
const NARROW_LABEL_SIZES: readonly [number, number] = [26, 28];
const MIN_SCALE: number = 0.4;
const MAX_SCALE: number = 6;

interface View {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

const START_VIEW: View = { scale: 1, x: 0, y: 0 };

interface BrainGraphViewProps {
  readonly graph: BrainGraph;
  readonly onOpen: (path: string) => void;
}

function radiusOf(node: GraphNode): number {
  return 4 + Math.sqrt(node.degree) * 2.5;
}

function folderLabel(folder: string): string {
  // 노드 이름과 헷갈리지 않게 폴더는 끝에 / 를 붙인다
  return folder === "" ? `${BRAIN_FOLDER}/ 바로 아래` : `${folder}/`;
}

// 휠은 마우스가 있을 때만 쓸 수 있으므로 터치 화면에서는 휠 안내를 뺀다
function hasWheel(): boolean {
  return typeof window.matchMedia !== "function" || window.matchMedia("(pointer: fine)").matches;
}

// ponytail: 창 너비는 그릴 때만 본다. 창을 줄이면 다음에 다시 그릴 때(노드에 올릴 때) 맞춰진다
function labelSizes(): readonly [number, number] {
  return typeof window.matchMedia === "function" && window.matchMedia("(max-width: 600px)").matches ? NARROW_LABEL_SIZES : LABEL_SIZES;
}

/** 노트를 색 점으로, [[링크]] 를 선으로 그립니다. 노드에 올리면 그 노드와 이웃만 밝게 남깁니다. */
export function BrainGraphView({ graph, onOpen }: BrainGraphViewProps): JSX.Element {
  const svgRef: RefObject<SVGSVGElement | null> = useRef<SVGSVGElement>(null);
  const dragRef: RefObject<{ x: number; y: number } | null> = useRef<{ x: number; y: number } | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<View>(START_VIEW);

  const points: Map<string, Point> = useMemo(
    () => fitToBox(layoutGraph(graph.nodes.map((node: GraphNode) => node.id), graph.edges), VIEW_WIDTH, VIEW_HEIGHT, PADDING),
    [graph],
  );
  const neighbours: Map<string, Set<string>> = useMemo(() => {
    const map: Map<string, Set<string>> = new Map(graph.nodes.map((node: GraphNode) => [node.id, new Set([node.id])]));
    for (const edge of graph.edges) {
      map.get(edge.source)?.add(edge.target);
      map.get(edge.target)?.add(edge.source);
    }
    return map;
  }, [graph]);
  const folders: string[] = useMemo(
    () => [...new Set(graph.nodes.filter((node: GraphNode) => !node.isGhost).map((node: GraphNode) => node.folder))].sort(),
    [graph],
  );
  // 링크가 가장 많은 노트를 허브로 본다
  const hubId: string | null = useMemo(() => {
    let hub: GraphNode | null = null;
    for (const node of graph.nodes) {
      if (!node.isGhost && node.degree > 0 && (hub === null || node.degree > hub.degree)) {
        hub = node;
      }
    }
    return hub?.id ?? null;
  }, [graph]);
  const [size, hubSize]: readonly [number, number] = labelSizes();
  // 노드가 많으면 링크가 많은 노드 몇 개에만 이름을 단다. 그 가운데 링크가 더 많은 이름표와 겹치는 것은 뺀다.
  // 나머지는 올리거나 고르면 보인다
  const labelled: Set<string> = useMemo(() => pickFreeLabels(
    [...graph.nodes]
      .sort((left: GraphNode, right: GraphNode) => right.degree - left.degree)
      .slice(0, LABEL_COUNT)
      .flatMap((node: GraphNode): LabelBox[] => {
        const point: Point | undefined = points.get(node.id);
        if (point === undefined) {
          return [];
        }
        const fontSize: number = node.id === hubId ? hubSize : size;
        // 글자 밑줄이 점 아래 12 에 놓인다. 위로 글자 크기만큼, 아래로 그 0.3배만큼을 글 자리로 본다
        return [{ id: node.id, x: point.x, y: point.y + radiusOf(node) + 12 - fontSize, width: textWidthOf(node.name, fontSize), height: fontSize * 1.3 }];
      }),
  ), [graph, points, hubId, size, hubSize]);
  const hasGhosts: boolean = graph.nodes.some((node: GraphNode) => node.isGhost);

  // React 의 onWheel 은 passive 라 화면이 함께 스크롤되므로 직접 단다
  useEffect(() => {
    const svg: SVGSVGElement | null = svgRef.current;
    if (svg === null) {
      return undefined;
    }
    function zoom(event: WheelEvent): void {
      const matrix: DOMMatrix | null = svg?.getScreenCTM()?.inverse() ?? null;
      if (matrix === null) {
        return;
      }
      event.preventDefault();
      const pointer: DOMPoint = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix);
      setView((old: View): View => {
        const scale: number = Math.min(MAX_SCALE, Math.max(MIN_SCALE, old.scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15)));
        // 포인터 밑의 점이 그대로 있게 옮긴다
        return {
          scale: scale,
          x: pointer.x - ((pointer.x - old.x) * scale) / old.scale,
          y: pointer.y - ((pointer.y - old.y) * scale) / old.scale,
        };
      });
    }
    svg.addEventListener("wheel", zoom, { passive: false });
    return (): void => svg.removeEventListener("wheel", zoom);
  }, []);

  function startPan(event: PointerEvent<SVGRectElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY };
  }

  function pan(event: PointerEvent<SVGRectElement>): void {
    const svg: SVGSVGElement | null = svgRef.current;
    if (dragRef.current === null || svg === null) {
      return;
    }
    // 화면 픽셀을 viewBox 단위로 바꾼다. 가로세로 비율을 지켜 맞추므로 더 많이 줄어든 쪽을 따른다
    const unit: number = Math.max(VIEW_WIDTH / svg.clientWidth, VIEW_HEIGHT / svg.clientHeight);
    const moveX: number = (event.clientX - dragRef.current.x) * unit;
    const moveY: number = (event.clientY - dragRef.current.y) * unit;
    dragRef.current = { x: event.clientX, y: event.clientY };
    setView((old: View): View => ({ ...old, x: old.x + moveX, y: old.y + moveY }));
  }

  function endPan(): void {
    dragRef.current = null;
  }

  const active: Set<string> | null = activeId === null ? null : neighbours.get(activeId) ?? null;

  function isDimmed(id: string): boolean {
    return active !== null && !active.has(id);
  }

  function colorOf(node: GraphNode): string {
    return node.folder === "" ? "root" : String(folders.indexOf(node.folder) % COLOR_COUNT);
  }

  return (
    <div className={styles.wrap}>
      <svg
        ref={svgRef}
        className={styles.graph}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="group"
        aria-label={`노트 그래프 — 노트 ${graph.nodes.length}개, 링크 ${graph.edges.length}개`}
      >
        <rect
          className={styles.background}
          width={VIEW_WIDTH}
          height={VIEW_HEIGHT}
          onPointerDown={startPan}
          onPointerMove={pan}
          onPointerUp={endPan}
          onPointerCancel={endPan}
        />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
          {graph.edges.map((edge: GraphEdge) => {
            const source: Point | undefined = points.get(edge.source);
            const target: Point | undefined = points.get(edge.target);
            if (source === undefined || target === undefined) {
              return null;
            }
            const isActive: boolean = activeId !== null && (edge.source === activeId || edge.target === activeId);
            return (
              <line
                key={`${edge.source}\n${edge.target}`}
                className={styles.edge}
                data-active={isActive ? "true" : undefined}
                data-dimmed={activeId !== null && !isActive ? "true" : undefined}
                x1={source.x}
                y1={source.y}
                x2={target.x}
                y2={target.y}
              />
            );
          })}
          {graph.nodes.map((node: GraphNode) => {
            const point: Point | undefined = points.get(node.id);
            if (point === undefined) {
              return null;
            }
            const radius: number = radiusOf(node);
            const showsLabel: boolean = active !== null ? active.has(node.id) : labelled.has(node.id);
            return (
              <g
                key={node.id}
                className={styles.node}
                data-dimmed={isDimmed(node.id) ? "true" : undefined}
                data-hub={node.id === hubId ? "true" : undefined}
                tabIndex={node.isGhost ? undefined : 0}
                role={node.isGhost ? undefined : "link"}
                aria-label={node.isGhost ? undefined : `${node.name} 노트 열기, 링크 ${node.degree}개`}
                onMouseEnter={(): void => setActiveId(node.id)}
                onMouseLeave={(): void => setActiveId(null)}
                onFocus={(): void => setActiveId(node.id)}
                onBlur={(): void => setActiveId(null)}
                onClick={node.isGhost ? undefined : (): void => onOpen(node.id)}
                onKeyDown={node.isGhost
                  ? undefined
                  : (event: KeyboardEvent<SVGGElement>): void => {
                    if (event.key === "Enter") {
                      onOpen(node.id);
                    }
                  }}
              >
                <title>{node.isGhost ? `${node.name} (아직 없는 노트)` : `${node.name} · ${node.id}`}</title>
                <circle className={styles.hit} cx={point.x} cy={point.y} r={Math.max(radius, 18)} />
                <circle
                  className={styles.dot}
                  data-color={node.isGhost ? undefined : colorOf(node)}
                  data-ghost={node.isGhost ? "true" : undefined}
                  cx={point.x}
                  cy={point.y}
                  r={radius}
                />
                {showsLabel
                  ? <text className={styles.label} x={point.x} y={point.y + radius + 12}>{node.name}</text>
                  : null}
              </g>
            );
          })}
        </g>
      </svg>
      <div className={styles.footer}>
        <ul className={styles.legend} aria-label="색 범례">
          {folders.map((folder: string) => (
            <li key={folder}>
              <span className={styles.swatch} data-color={folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT)} />
              {/* 맨 위 폴더는 이름이 없어 「brain/ 바로 아래」 문구로 적으니 데이터 색을 입히지 않는다 */}
              <span className={folder === "" ? undefined : "data"}>{folderLabel(folder)}</span>
            </li>
          ))}
          {hasGhosts
            ? (
              <li>
                <span className={styles.swatch} data-ghost="true" />
                아직 없는 노트
              </li>
            )
            : null}
        </ul>
        {view === START_VIEW
          ? <span className={styles.hint}>{hasWheel() ? "휠로 확대, 빈 곳을 끌어 옮겨요" : "빈 곳을 끌어 옮겨요"}</span>
          : <button type="button" onClick={(): void => setView(START_VIEW)}>처음 크기로</button>}
      </div>
    </div>
  );
}
