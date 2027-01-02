export interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: { className?: string[]; "data-diff"?: DiffLineKind };
  children?: HastNode[];
}

// 예: @@ -1,4 +7,6 @@ 이면 7
const HUNK_START: RegExp = /^@@ -\d+(?:,\d+)? \+(\d+)/;

export type DiffLineKind = "add" | "del" | "hunk" | "ctx";

export function getDiffLineKind(line: string): DiffLineKind {
  if (line.startsWith("@@")) {
    return "hunk";
  }
  if (line.startsWith("+")) {
    return "add";
  }
  if (line.startsWith("-")) {
    return "del";
  }
  return "ctx";
}

export function readAddedLines(patch: string): Set<number> {
  const addedLines: Set<number> = new Set<number>();
  let lineNumber: number = 0;
  for (const text of patch.split("\n")) {
    const kind: DiffLineKind = getDiffLineKind(text);
    if (kind === "hunk") {
      lineNumber = Number(HUNK_START.exec(text)?.[1] ?? 0);
      continue;
    }
    // "\ No newline at end of file" 은 파일의 줄이 아니다
    if (kind === "del" || text.startsWith("\\")) {
      continue;
    }
    if (kind === "add") {
      addedLines.add(lineNumber);
    }
    lineNumber += 1;
  }
  return addedLines;
}

function getNodeText(node: HastNode): string {
  if (node.type === "text") {
    return node.value ?? "";
  }
  const childTexts: string[] = (node.children ?? []).map(getNodeText);
  return childTexts.join("");
}

function isDiffCode(node: HastNode): boolean {
  const names: string[] = node.properties?.className ?? [];
  return node.tagName === "code" && names.includes("language-diff");
}

function makeLineNode(line: string): HastNode {
  return {
    type: "element",
    tagName: "span",
    properties: { "data-diff": getDiffLineKind(line) },
    children: [{ type: "text", value: `${line}\n` }],
  };
}

function splitDiffLines(node: HastNode): void {
  for (const child of node.children ?? []) {
    if (node.tagName === "pre" && isDiffCode(child)) {
      const code: string = getNodeText(child).replace(/\n$/, "");
      child.children = code.split("\n").map(makeLineNode);
    } else {
      splitDiffLines(child);
    }
  }
}

export function rehypeDiffLines(): (tree: HastNode) => void {
  return splitDiffLines;
}
