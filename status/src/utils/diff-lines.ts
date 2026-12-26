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
    if (node.tagName !== "pre" || !isDiffCode(child)) {
      mark(child);
      continue;
    }
    child.children = textOf(child).replace(/\n$/, "").split("\n").map((line: string): HastNode => ({
      type: "element",
      tagName: "span",
      properties: { "data-diff": diffLineKind(line) ?? "ctx" },
      children: [{ type: "text", value: `${line}\n` }],
    }));
  }
}

export function rehypeDiffLines(): (tree: HastNode) => void {
  return mark;
}
