import { BRAIN_FOLDER } from "@/config/engine";
import type { BrainGraph } from "@/features/brain/types/brain-graph";
import type { GraphNode } from "@/features/brain/types/graph-node";
import { type LabelBox, pickFreeLabels, textWidthOf } from "@/features/brain/utils/graph-layout";
import type { Point } from "@/types/point";

// CSS 의 data-color 규칙 수와 같다
const COLOR_COUNT: number = 8;
const LABEL_COUNT: number = 15;

/** 노드 점의 반지름입니다. 링크가 많을수록 커요. */
export function radiusOf(node: GraphNode): number {
  return 4 + Math.sqrt(node.degree) * 2.5;
}

/** 범례에 적는 폴더 이름입니다. 노드 이름과 헷갈리지 않게 폴더는 끝에 / 를 붙여요. */
export function folderLabel(folder: string): string {
  return folder === "" ? `${BRAIN_FOLDER}/ 바로 아래` : `${folder}/`;
}

/** 폴더의 색 번호입니다(CSS 의 data-color). 맨 위 폴더는 root 예요. */
export function colorOfFolder(folders: readonly string[], folder: string): string {
  return folder === "" ? "root" : String(folders.indexOf(folder) % COLOR_COUNT);
}

/** 노드마다 자기와 이웃(선으로 이어진 노드)의 id 입니다. */
export function neighboursOf(graph: BrainGraph): Map<string, Set<string>> {
  const map: Map<string, Set<string>> = new Map(graph.nodes.map((node: GraphNode): [string, Set<string>] => [node.id, new Set([node.id])]));
  for (const edge of graph.edges) {
    map.get(edge.source)?.add(edge.target);
    map.get(edge.target)?.add(edge.source);
  }
  return map;
}

/** 노트가 든 폴더 이름입니다. 겹치지 않게, 이름 순서로 돌려줘요. */
export function foldersOf(graph: BrainGraph): string[] {
  return [...new Set(graph.nodes.filter((node: GraphNode): boolean => !node.isGhost).map((node: GraphNode): string => node.folder))].sort();
}

/** 링크가 가장 많은 노트(허브)의 id 입니다. 링크가 하나도 없으면 null 이에요. */
export function hubIdOf(graph: BrainGraph): string | null {
  let hub: GraphNode | null = null;
  for (const node of graph.nodes) {
    if (!node.isGhost && node.degree > 0 && (hub === null || node.degree > hub.degree)) {
      hub = node;
    }
  }
  return hub?.id ?? null;
}

/**
 * 이름표를 달 노드의 id 입니다. 노드가 많으면 링크가 많은 노드 몇 개에만 이름을 달고,
 * 그 가운데 링크가 더 많은 이름표와 겹치는 것은 뺍니다. 나머지는 올리거나 고르면 보여요.
 *
 * @param size - 보통 이름표의 글자 크기.
 * @param hubSize - 허브 이름표의 글자 크기.
 */
export function labelledOf(graph: BrainGraph, points: ReadonlyMap<string, Point>, hubId: string | null, size: number, hubSize: number): Set<string> {
  return pickFreeLabels(
    [...graph.nodes]
      .sort((left: GraphNode, right: GraphNode): number => right.degree - left.degree)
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
  );
}
