import { useMemo } from "react";

import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { fitToBox, layoutGraph } from "@/features/brain/utils/graph-layout";
import { foldersOf, hubIdOf, labelledOf, neighboursOf } from "@/features/brain/utils/graph-view";
import type { Point } from "@/types/point";

export const VIEW_WIDTH: number = 800;
export const VIEW_HEIGHT: number = 520;
const PADDING: number = 40;
// 이름표 글자 크기 [보통, 허브]. CSS 의 .label 과 같다. 좁은 화면(600px 아래)은 그래프가 줄어 글자를 키운다
const LABEL_SIZES: readonly [number, number] = [12, 13];
const NARROW_LABEL_SIZES: readonly [number, number] = [26, 28];

/** 그래프를 그릴 값입니다. 자리와 이웃은 그래프가 바뀔 때만 다시 계산해요. */
export interface BrainGraphLayout {
  // 노드 id 마다 그릴 자리
  readonly points: ReadonlyMap<string, Point>;
  // 노드 id 마다 자기와 이웃의 id
  readonly neighbours: ReadonlyMap<string, ReadonlySet<string>>;
  readonly folders: readonly string[];
  readonly hubId: string | null;
  // 이름표를 다는 노드의 id
  readonly labelled: ReadonlySet<string>;
  readonly hasGhosts: boolean;
  // 휠로 확대할 수 있는 기기인지
  readonly hasWheel: boolean;
}

// 아래 둘은 화면에 그려진 요소가 아니라 브라우저의 기기 정보(matchMedia)를 읽는다. 그릴 때 한 번 읽기만 하고 구독하지 않는다

// 휠은 마우스가 있을 때만 쓸 수 있으므로 터치 화면에서는 휠 안내를 뺀다
function readHasWheel(): boolean {
  return typeof window.matchMedia !== "function" || window.matchMedia("(pointer: fine)").matches;
}

// ponytail: 창 너비는 그릴 때만 본다. 창을 줄이면 다음에 다시 그릴 때(노드에 올릴 때) 맞춰진다
function readLabelSizes(): readonly [number, number] {
  return typeof window.matchMedia === "function" && window.matchMedia("(max-width: 600px)").matches ? NARROW_LABEL_SIZES : LABEL_SIZES;
}

export function useBrainGraph(graph: BrainGraph): BrainGraphLayout {
  // 힘 방향 배치는 노드 쌍을 모두 300번 본다. 노드에 올릴 때마다(다시 그릴 때마다) 되풀이하지 않게 그래프가 바뀔 때만 한다
  const points: Map<string, Point> = useMemo(
    (): Map<string, Point> => fitToBox(layoutGraph(graph.nodes.map((node: GraphNode): string => node.id), graph.edges), VIEW_WIDTH, VIEW_HEIGHT, PADDING),
    [graph],
  );
  const neighbours: Map<string, Set<string>> = useMemo((): Map<string, Set<string>> => neighboursOf(graph), [graph]);
  const folders: string[] = useMemo((): string[] => foldersOf(graph), [graph]);
  const hubId: string | null = useMemo((): string | null => hubIdOf(graph), [graph]);
  const [size, hubSize]: readonly [number, number] = readLabelSizes();
  const labelled: Set<string> = useMemo((): Set<string> => labelledOf(graph, points, hubId, size, hubSize), [graph, points, hubId, size, hubSize]);
  return {
    points: points,
    neighbours: neighbours,
    folders: folders,
    hubId: hubId,
    labelled: labelled,
    hasGhosts: graph.nodes.some((node: GraphNode): boolean => node.isGhost),
    hasWheel: readHasWheel(),
  };
}
