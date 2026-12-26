export enum LogKind {
  SAY = "say",
  TOOL = "tool",
  RESULT = "result",
  END = "end",
}

/** Claude Code 터미널의 한 덩어리입니다. ⏺ 줄(말, 도구 호출), ⎿ 줄(도구 결과), 끝 줄 중 하나입니다. */
export interface LogEntry {
  readonly kind: LogKind;
  readonly title: string;
  readonly body: string;
  readonly isError: boolean;
  // Edit 처럼 body 가 diff 면 true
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

// 터미널은 Edit 를 Update 로 보여 준다
const TOOL_LABELS: Record<string, string> = { Edit: "Update", MultiEdit: "Update" };
const ARGUMENT_NAMES: readonly string[] = ["command", "file_path", "path", "pattern", "url", "description", "query"];
// 결과 대신 호출 아래의 diff 를 보여 주는 도구
const DIFF_TOOLS: readonly string[] = ["Edit", "MultiEdit", "Write"];

function textOf(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item: { text?: string }): string => item.text ?? "").join("\n");
  }
  return value === undefined ? "" : JSON.stringify(value, null, 2);
}

function linesWith(prefix: string, text: unknown): string[] {
  return String(text ?? "").split("\n").map((line: string): string => prefix + line);
}

function argumentOf(input: Record<string, unknown>): string {
  const name: string | undefined = ARGUMENT_NAMES.find((found: string): boolean => typeof input[found] === "string");
  return name === undefined ? "" : String(input[name]);
}

function diffOf(name: string, input: Record<string, unknown>): string {
  if (name === "Write") {
    return linesWith("+ ", input.content).join("\n");
  }
  const edits: readonly Record<string, unknown>[] = name === "MultiEdit"
    ? (input.edits as Record<string, unknown>[] | undefined) ?? []
    : [input];
  return edits.flatMap((edit: Record<string, unknown>): string[] => [
    ...linesWith("- ", edit.old_string),
    ...linesWith("+ ", edit.new_string),
  ]).join("\n");
}

function toolEntry(part: LogPart): LogEntry {
  const name: string = part.name ?? "";
  const input: Record<string, unknown> = part.input ?? {};
  const argument: string = argumentOf(input);
  const isDiff: boolean = DIFF_TOOLS.includes(name);
  return {
    kind: LogKind.TOOL,
    title: argument === "" ? (TOOL_LABELS[name] ?? name) : `${TOOL_LABELS[name] ?? name}(${argument})`,
    body: isDiff ? diffOf(name, input) : "",
    isError: false,
    isDiff: isDiff,
  };
}

function resultEntries(part: LogPart, toolName: string): LogEntry[] {
  const isError: boolean = part.is_error === true;
  const text: string = textOf(part.content);
  if (!isError && DIFF_TOOLS.includes(toolName)) {
    return [];
  }
  // 터미널처럼 읽은 파일 내용 대신 줄 수만 보여 준다
  const body: string = !isError && toolName === "Read" ? `Read ${text.split("\n").length} lines` : text;
  return [{ kind: LogKind.RESULT, title: "", body: body, isError: isError, isDiff: false }];
}

function endEntry(event: LogEvent): LogEntry {
  const failed: boolean = event.is_error === true || (event.subtype !== undefined && event.subtype !== "success");
  const turns: string = event.num_turns === undefined ? "" : ` (턴 ${event.num_turns})`;
  return {
    kind: LogKind.END,
    title: failed ? `실패 ${event.subtype ?? ""}`.trim() : `완료${turns}`,
    body: "",
    isError: failed,
    isDiff: false,
  };
}

/**
 * 엔진이 올린 stream-json 을 Claude Code 터미널 순서와 모양으로 바꿉니다. 읽지 못하는 줄은 건너뜁니다.
 * 도구 결과는 tool_use_id 로 찾은 호출 바로 아래에 둡니다. 도구 여럿을 한꺼번에 부르면 결과가 호출 뒤에 몰려 와요.
 */
export function logEntries(text: string): LogEntry[] {
  const toolNames: Map<string, string> = new Map();
  const toolEntries: Map<string, LogEntry> = new Map();
  const entries: LogEntry[] = [];
  for (const line of text.split("\n")) {
    let event: LogEvent;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === "result") {
      entries.push(endEntry(event));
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
        const entry: LogEntry = toolEntry(part);
        toolNames.set(part.id ?? "", part.name ?? "");
        toolEntries.set(part.id ?? "", entry);
        entries.push(entry);
      } else if (event.type === "user" && part.type === "tool_result") {
        const tool: LogEntry | undefined = toolEntries.get(part.tool_use_id ?? "");
        // 호출을 못 찾은 결과는 온 자리에 그대로 둬요
        const at: number = tool === undefined ? entries.length : entries.lastIndexOf(tool) + 1;
        entries.splice(at, 0, ...resultEntries(part, toolNames.get(part.tool_use_id ?? "") ?? ""));
      }
    }
  }
  return entries;
}
