// 마크다운의 ```diff 묶음을 줄마다 span 으로 나눠, 더한 줄과 뺀 줄을 색으로 가를 수 있게 한다.
// 색만으로 전하지 않는다: 줄 머리의 +, - 글자는 그대로 남는다.
interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

export type DiffLineKind = "add" | "del" | "hunk" | undefined;

export function diffLineKind(line: string): DiffLineKind {
  if (line.startsWith("@@")) {
    return "hunk";
  }
  if (line.startsWith("+")) {
    return "add";
  }
  return line.startsWith("-") ? "del" : undefined;
}

/** GitHub 이 준 patch(바뀐 줄 묶음)에서 더한 줄의 번호(바뀐 뒤 파일 기준)만 모읍니다. */
export function addedLinesOfPatch(patch: string | undefined): Set<number> {
  const lines: Set<number> = new Set();
  let next: number = 0;
  for (const text of (patch ?? "").split("\n")) {
    const kind: DiffLineKind = diffLineKind(text);
    if (kind === "hunk") {
      next = Number(/^@@ -\d+(?:,\d+)? \+(\d+)/.exec(text)?.[1] ?? 0);
      continue;
    }
    // "\ No newline at end of file" 은 파일의 줄이 아니다
    if (kind === "del" || text.startsWith("\\")) {
      continue;
    }
    if (kind === "add") {
      lines.add(next);
    }
    next += 1;
  }
  return lines;
}

function textOf(node: HastNode): string {
  return node.type === "text" ? node.value ?? "" : (node.children ?? []).map(textOf).join("");
}

function isDiffCode(node: HastNode): boolean {
  const names: unknown = node.properties?.className;
  return node.tagName === "code" && Array.isArray(names) && names.includes("language-diff");
}

function mark(node: HastNode): void {
  for (const child of node.children ?? []) {
    // 묶음(pre 바로 아래)만 나눈다. 글 속 인라인 code 는 그대로 둔다
    if (node.tagName !== "pre" || !isDiffCode(child)) {
      mark(child);
      continue;
    }
    child.children = textOf(child).replace(/\n$/, "").split("\n").map((line: string): HastNode => ({
      type: "element",
      tagName: "span",
      // 모든 줄에 달아, 줄마다 한 칸(block)으로 쌓이게 한다
      properties: { "data-diff": diffLineKind(line) ?? "ctx" },
      children: [{ type: "text", value: `${line}\n` }],
    }));
  }
}

/** rehype 플러그인입니다. HTML 을 걸러 낸 뒤에 달아야 data-diff 가 지워지지 않아요. */
export function rehypeDiffLines(): (tree: HastNode) => void {
  return mark;
}
