// diff(바뀐 줄을 + 와 - 로 적은 글)를 읽는다. 마크다운 안의 diff 에는 줄마다 색을 입힐 표시를 단다

// 마크다운 라이브러리가 만드는 HTML 조각
interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

// 새 파일의 몇 번째 줄부터인지 알리는 줄. 예: @@ -1,4 +7,6 @@ 이면 7
const HUNK_START = /^@@ -\d+(?:,\d+)? \+(\d+)/;

type DiffLineKind = "add" | "del" | "hunk" | undefined;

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
  return undefined;
}

// 새 파일에서 더해진 줄의 번호
export function readAddedLines(patch: string | undefined): Set<number> {
  const addedLines = new Set<number>();
  let lineNumber = 0;
  for (const text of (patch ?? "").split("\n")) {
    const kind = getDiffLineKind(text);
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
  const childTexts = (node.children ?? []).map(getNodeText);
  return childTexts.join("");
}

// ```diff 로 연 코드 칸인지
function isDiffCode(node: HastNode): boolean {
  const names = node.properties?.className;
  return node.tagName === "code" && Array.isArray(names) && names.includes("language-diff");
}

function makeLineNode(line: string): HastNode {
  return {
    type: "element",
    tagName: "span",
    properties: { "data-diff": getDiffLineKind(line) ?? "ctx" },
    children: [{ type: "text", value: `${line}\n` }],
  };
}

function splitDiffLines(node: HastNode) {
  for (const child of node.children ?? []) {
    if (node.tagName === "pre" && isDiffCode(child)) {
      const code = getNodeText(child).replace(/\n$/, "");
      child.children = code.split("\n").map(makeLineNode);
    } else {
      splitDiffLines(child);
    }
  }
}

// rehype(마크다운 라이브러리)이 정한 모양이라 함수를 돌려준다
export function rehypeDiffLines(): (tree: HastNode) => void {
  return splitDiffLines;
}
