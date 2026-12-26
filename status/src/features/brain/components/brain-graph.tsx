import { Fragment, type JSX, type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { type BrainGraphLayout, useBrainGraph, VIEW_HEIGHT, VIEW_WIDTH } from "@/features/brain/hooks/use-brain-graph";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { colorOfFolder, folderLabel, radiusOf } from "@/features/brain/utils/graph-view";
import type { GraphEdge } from "@/types/graph-edge";
import type { Point } from "@/types/point";
import styles from "./brain-graph.module.css";

const MIN_SCALE: number = 0.4;
const MAX_SCALE: number = 6;

interface View {
  readonly scale: number;
  readonly x: number;
  readonly y: number;
}

const START_VIEW: View = { scale: 1, x: 0, y: 0 };

interface DragStart {
  readonly x: number;
  readonly y: number;
}

/** 노트를 색 점으로, [[링크]] 를 선으로 그립니다. 노드에 올리면 그 노드와 이웃만 밝게 남깁니다. */
export function BrainGraphView({graph, onOpen}: { graph: BrainGraph; onOpen: (path: string) => void }): JSX.Element {
  const svgRef: RefObject<SVGSVGElement | null> = useRef<SVGSVGElement>(null);
  const dragRef: RefObject<DragStart | null> = useRef<DragStart | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [view, setView] = useState<View>(START_VIEW);
  const layout: BrainGraphLayout = useBrainGraph(graph);

  // React 의 onWheel 은 passive 라 화면이 함께 스크롤되므로, ref 로 잡은 svg 에 휠 이벤트를 직접 단다(브라우저 이벤트 구독. 정리 함수에서 뗀다)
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

  const active: ReadonlySet<string> | null = activeId === null ? null : layout.neighbours.get(activeId) ?? null;

  function isDimmed(id: string): boolean {
    return active !== null && !active.has(id);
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
          {graph.edges.map((edge: GraphEdge): JSX.Element => {
            const source: Point | undefined = layout.points.get(edge.source);
            const target: Point | undefined = layout.points.get(edge.target);
            if (source === undefined || target === undefined) {
              return <Fragment key={`${edge.source}\n${edge.target}`} />;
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
          {graph.nodes.map((node: GraphNode): JSX.Element => {
            const point: Point | undefined = layout.points.get(node.id);
            if (point === undefined) {
              return <Fragment key={node.id} />;
            }
            const radius: number = radiusOf(node);
            const showsLabel: boolean = active !== null ? active.has(node.id) : layout.labelled.has(node.id);
            return (
              <g
                key={node.id}
                className={styles.node}
                data-dimmed={isDimmed(node.id) ? "true" : undefined}
                data-hub={node.id === layout.hubId ? "true" : undefined}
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
                  data-color={node.isGhost ? undefined : colorOfFolder(layout.folders, node.folder)}
                  data-ghost={node.isGhost ? "true" : undefined}
                  cx={point.x}
                  cy={point.y}
                  r={radius}
                />
                {showsLabel
                  ? <text className={styles.label} x={point.x} y={point.y + radius + 12}>{node.name}</text>
                  : <></>}
              </g>
            );
          })}
        </g>
      </svg>
      <div className={styles.footer}>
        <ul className={styles.legend} aria-label="색 범례">
          {layout.folders.map((folder: string): JSX.Element => (
            <li key={folder}>
              <span className={styles.swatch} data-color={colorOfFolder(layout.folders, folder)} />
              {/* 맨 위 폴더는 이름이 없어 「brain/ 바로 아래」 문구로 적으니 데이터 색을 입히지 않는다 */}
              <span className={folder === "" ? undefined : "data"}>{folderLabel(folder)}</span>
            </li>
          ))}
          {layout.hasGhosts
            ? (
              <li>
                <span className={styles.swatch} data-ghost="true" />
                아직 없는 노트
              </li>
            )
            : <></>}
        </ul>
        {view === START_VIEW
          ? <span className={styles.hint}>{layout.hasWheel ? "휠로 확대, 빈 곳을 끌어 옮겨요" : "빈 곳을 끌어 옮겨요"}</span>
          : <Button onClick={(): void => setView(START_VIEW)}>처음 크기로</Button>}
      </div>
    </div>
  );
}
