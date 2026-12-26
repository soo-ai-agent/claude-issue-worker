export enum LogKind {
  SAY = "say",
  TOOL = "tool",
  RESULT = "result",
  END = "end",
}

export interface LogEntry {
  readonly kind: LogKind;
  readonly title: string;
  readonly body: string;
  readonly isError: boolean;
  readonly isDiff: boolean;
}

interface LogPart {
  readonly type: string;
  readonly id?: string;
  readonly tool_use_id?: string;
  readonly text?: string;
  readonly name?: string;
  readonly input?: Record<string, unknown>;
  readonly content?: unknown;
  readonly is_error?: boolean;
}

interface LogEvent {
  readonly type: string;
  readonly subtype?: string;
  readonly is_error?: boolean;
  readonly num_turns?: number;
  readonly message?: { readonly content?: readonly LogPart[] | string };
}

const TOOL_LABELS: Record<string, string> = { Edit: "Update", MultiEdit: "Update" };
const ARGUMENT_NAMES: readonly string[] = ["command", "file_path", "path", "pattern", "url", "description", "query"];
const DIFF_TOOLS: readonly string[] = ["Edit", "MultiEdit", "Write"];

function getContentText(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item: { text?: string }): string => item.text ?? "").join("\n");
  }
  return value === undefined ? "" : JSON.stringify(value, null, 2);
}

function addLinePrefix(prefix: string, text: unknown): string[] {
  return String(text ?? "").split("\n").map((line: string): string => prefix + line);
}

function getToolArgument(input: Record<string, unknown>): string {
  const name: string | undefined = ARGUMENT_NAMES.find((found: string): boolean => typeof input[found] === "string");
  return name === undefined ? "" : String(input[name]);
}

function makeDiff(name: string, input: Record<string, unknown>): string {
  if (name === "Write") {
    return addLinePrefix("+ ", input.content).join("\n");
  }
  const edits: readonly Record<string, unknown>[] = name === "MultiEdit"
    ? (input.edits as Record<string, unknown>[] | undefined) ?? []
    : [input];
  return edits.flatMap((edit: Record<string, unknown>): string[] => [
    ...addLinePrefix("- ", edit.old_string),
    ...addLinePrefix("+ ", edit.new_string),
  ]).join("\n");
}

function makeToolEntry(part: LogPart): LogEntry {
  const name: string = part.name ?? "";
  const input: Record<string, unknown> = part.input ?? {};
  const argument: string = getToolArgument(input);
  const isDiff: boolean = DIFF_TOOLS.includes(name);
  return {
    kind: LogKind.TOOL,
    title: argument === "" ? (TOOL_LABELS[name] ?? name) : `${TOOL_LABELS[name] ?? name}(${argument})`,
    body: isDiff ? makeDiff(name, input) : "",
    isError: false,
    isDiff: isDiff,
  };
}

function makeResultEntries(part: LogPart, toolName: string): LogEntry[] {
  const isError: boolean = part.is_error === true;
  const text: string = getContentText(part.content);
  if (!isError && DIFF_TOOLS.includes(toolName)) {
    return [];
  }
  const body: string = !isError && toolName === "Read" ? `Read ${text.split("\n").length} lines` : text;
  return [{ kind: LogKind.RESULT, title: "", body: body, isError: isError, isDiff: false }];
}

function makeEndEntry(event: LogEvent): LogEntry {
  const isFailed: boolean = event.is_error === true || (event.subtype !== undefined && event.subtype !== "success");
  const turnText: string = event.num_turns === undefined ? "" : ` (턴 ${event.num_turns})`;
  return {
    kind: LogKind.END,
    title: isFailed ? `실패 ${event.subtype ?? ""}`.trim() : `완료${turnText}`,
    body: "",
    isError: isFailed,
    isDiff: false,
  };
}

function readLogEvents(text: string): LogEvent[] {
  return text.split("\n").flatMap((line: string): LogEvent[] => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
}

interface ToolCall {
  readonly name: string;
  readonly entry: LogEntry;
}

export function readLogEntries(text: string): LogEntry[] {
  const toolCalls: Map<string, ToolCall> = new Map();
  const entries: LogEntry[] = [];
  for (const event of readLogEvents(text)) {
    if (event.type === "result") {
      entries.push(makeEndEntry(event));
      continue;
    }
    const content: readonly LogPart[] | string | undefined = event.message?.content;
    if (!Array.isArray(content)) {
      continue;
    }
    for (const part of content as readonly LogPart[]) {
      if (event.type === "assistant" && part.type === "text" && (part.text ?? "").trim() !== "") {
        entries.push({ kind: LogKind.SAY, title: part.text ?? "", body: "", isError: false, isDiff: false });
      } else if (event.type === "assistant" && part.type === "tool_use") {
        const entry: LogEntry = makeToolEntry(part);
        toolCalls.set(part.id ?? "", { name: part.name ?? "", entry: entry });
        entries.push(entry);
      } else if (event.type === "user" && part.type === "tool_result") {
        const call: ToolCall | null = toolCalls.get(part.tool_use_id ?? "") ?? null;
        // 도구를 한꺼번에 부르면 결과가 뒤에 몰려 와서 저마다 자기 호출 바로 아래에 넣는다
        const insertIndex: number = call === null ? entries.length : entries.lastIndexOf(call.entry) + 1;
        entries.splice(insertIndex, 0, ...makeResultEntries(part, call?.name ?? ""));
      }
    }
  }
  return entries;
}
